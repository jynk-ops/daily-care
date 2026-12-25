// 五個頁籤的畫面。判斷都在 core.js，動作在 actions.js，存檔在 store.js。
import * as C from './core.js'
import * as A from './actions.js'
import * as S from './store.js'
import * as M from './media.js'
import * as G from './ai.js'
import { h, spaced, svg, icon, catIcon, card, tint, head, note, para, tag, flow, btn, link, pair, info, chip, more, segment, toggle, field, select, level, stepper, yesNo, say, confirmBox, modal, askPassword, sheet, lineChart, barChart } from './ui.js'

const app = document.getElementById('app')
const onPhone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches
let db, snap, routine, sources = []
let form = null
const view = { tab: 0, stack: [], skin: 0, metric: 'dryness', window: 30, angle: 'front', a: null, b: null, photos: 6, days: 30, talk: 0, draft: '', open: new Set() }
const today = () => C.localDay()

// ---------- 存檔 ----------
let queue = Promise.resolve()
/** 先改畫面，再依序存檔。存檔失敗就回到最後存好的內容。 */
function change(fn, files) {
  const draft = structuredClone(db)
  let out
  try { out = fn(draft) } catch (e) { say(e.message); return false }
  db = draft
  // 照片還在存的時候，先用手上的內容顯示。
  for (const [k, v] of Object.entries(files?.put ?? {})) urls.set(k, URL.createObjectURL(new Blob([v], { type: 'image/jpeg' })))
  refresh()
  saving++
  showSaved()
  queue = queue.then(() => files ? S.saveWithPhotos(draft, files.put, files.remove) : S.saveState(draft)).catch(async () => {
    db = await S.loadState().catch(() => db)
    refresh()
    say('剛才的內容沒有存成功。\n請看手機的儲存空間夠不夠，再試一次。')
    return false
  }).then(ok => { saving--; if (ok !== false) savedAt = new Date(); showSaved() })
  return out ?? true
}
/** 讓使用者看得到有沒有存好。 */
let saving = 0, savedAt = null
const savedText = () => (saving ? '正在儲存' : savedAt ? `已自動儲存，${String(savedAt.getHours()).padStart(2, '0')}:${String(savedAt.getMinutes()).padStart(2, '0')}` : '紀錄都存好了')
function showSaved() { for (const el of document.querySelectorAll('.saved span')) el.textContent = savedText() }
const savedLine = () => h('p', { class: 'saved', role: 'status' }, icon('check'), h('span', {}, savedText()))
function refresh() {
  if (db.profile) { snap = C.Snapshot.load(db, today()); routine = C.buildRoutine(snap) }
  render()
}
function toast(t) {
  document.querySelector('.toast')?.remove()
  const el = h('div', { class: 'toast', role: 'status' }, t)
  document.body.append(el)
  setTimeout(() => el.remove(), 2200)
}

// ---------- 換頁 ----------
const go = (name, arg) => { form = null; history.pushState({ depth: view.stack.length + 1 }, ''); view.stack.push({ name, arg }); render(true) }
const back = () => history.back()
addEventListener('popstate', () => {
  if (document.querySelector('dialog[open]')) { history.pushState({ depth: view.stack.length }, ''); return }
  if (view.stack.length) { view.stack.pop(); render() }
})
const goTab = i => { view.tab = i; if (view.stack.length) { const n = view.stack.length; view.stack = []; history.go(-n) } render(true) }

const TABS = [['今日', 'today'], ['肌膚', 'skin'], ['AI 助理', 'chat'], ['保養品', 'drop'], ['我的', 'me']]
const scrolls = {}
let shown = ''
function render(top) {
  if (!db?.profile) { app.replaceChildren(welcome()); return }
  const sub = view.stack.at(-1), key = sub ? `${sub.name}${sub.arg ?? ''}` : `tab${view.tab}`, old = app.querySelector('.page')
  if (old && shown) scrolls[shown] = old.scrollTop
  const [title, subtitle, ...body] = (sub ? PAGES[sub.name] : [todayPage, skinPage, chatPage, productsPage, mePage][view.tab])(sub?.arg)
  const page = h('main', { class: 'page' }, sub && h('button', { class: 'back', onclick: back }, icon('back'), '返回'), h('header', { class: 'title' }, h('h1', {}, title), subtitle && note(subtitle)), body)
  app.replaceChildren(page, ...(!sub && view.tab === 2 && view.talk === 0 ? [askBar()] : []),
    h('nav', { class: 'tabs', 'aria-label': '主選單' }, TABS.map(([t, i], n) => h('button', { class: n === view.tab ? 'on' : '', 'aria-current': n === view.tab ? 'page' : null, onclick: () => goTab(n) }, icon(i), t))))
  page.scrollTop = top && key !== shown ? 0 : scrolls[key] ?? 0
  shown = key
}
const keep = id => [view.open.has(id), o => { o ? view.open.add(id) : view.open.delete(id) }]

// ---------- 照片 ----------
const urls = new Map()
function photo(name, props = {}) {
  const el = h('img', { alt: '', ...props })
  if (urls.has(name)) el.src = urls.get(name)
  else S.loadPhoto(name).then(b => { if (!b) return; if (!urls.has(name)) urls.set(name, URL.createObjectURL(new Blob([b], { type: 'image/jpeg' }))); el.src = urls.get(name) }).catch(() => {})
  return el
}
const forget = name => { if (urls.has(name)) { URL.revokeObjectURL(urls.get(name)); urls.delete(name) } }
const small = name => `t-${name}`
const thumb = (p, big) => h('span', { class: 'thumb' + (big ? ' big' : '') }, p?.photoFile ? photo(small(p.photoFile)) : icon(catIcon(p?.category)))
function pickFile(accept, capture) {
  return new Promise(ok => {
    const i = h('input', { type: 'file', accept, capture, style: { display: 'none' }, onchange: () => { ok(i.files[0] ?? null); i.remove() }, oncancel: () => { ok(null); i.remove() } })
    document.body.append(i)
    i.click()
  })
}
/** 選一張圖，回傳處理好的內容。 */
async function pickImage() {
  const f = await pickFile('image/*')
  if (!f) return null
  try { return await M.prepare(f) } catch (e) { say(e.message); return null }
}
const files = (name, p, remove) => ({ put: { [name]: p.full, [small(name)]: p.thumb }, remove: remove ? [remove, small(remove)] : [] })

// ---------- 第一次使用 ----------
function welcome() {
  if (onPhone && !installed) return h('main', { class: 'page' }, h('header', { class: 'title' }, h('h1', {}, '肌膚助理'), note('先加到主畫面，再從圖示打開')),
    card(h('ol', { class: 'steps' }, h('li', {}, '按 Safari 下方或上方的「分享」。'), h('li', {}, '選「加入主畫面」，再按「加入」。'), h('li', {}, '回到主畫面，點「肌膚助理」圖示。'))),
    tint('warm', para('請不要直接在 Safari 裡用。\nSafari 和圖示的紀錄是分開存的，搬不過去。')))
  return h('main', { class: 'page' }, h('header', { class: 'title' }, h('h1', {}, '肌膚助理'), note('先看完這三件事，再匯入資料')),
    card(head('資料只存在這支手機'), note('網址上只有空白的程式。\n紀錄和照片不會傳出去，也沒有帳號。')),
    card(head('刪掉圖示，資料也會刪掉'), note('App 會提醒你備份。\n換手機時，用備份檔搬資料。')),
    card(head('不是醫療診斷'), note('這裡幫你記錄、整理和提醒，不能診斷，也不會開藥。\n有醫師處方就照醫師說的做。')),
    btn('匯入初始資料', importFile), note('按下後選「選擇檔案」，再選 iCloud 雲碟裡的「初始資料.json」。\n有備份檔的話，也從這裡還原。'))
}
async function importFile() {
  const f = await pickFile()
  if (!f) return
  try {
    const bytes = new Uint8Array(await f.arrayBuffer())
    let next, photos = {}
    if (S.isBackup(bytes)) {
      const pw = await askPassword('還原備份', '請輸入建立備份時的密碼。')
      if (!pw) return
      toast('正在還原');
      ({ db: next, photos } = await S.readBackup(bytes, pw))
      if (db.profile && !await confirmBox('要還原嗎？', '還原會取代目前所有資料。', '還原', true)) return
      next.settings.backupPassword = pw
    } else {
      if (db.profile) throw new Error('這裡只能選備份檔。\n初始資料只在第一次使用時匯入。')
      let o
      try { o = JSON.parse(new TextDecoder().decode(bytes)) } catch { throw new Error('這個檔案不是初始資料，也不是備份檔。\n請選「初始資料.json」。') }
      next = S.fromSeed(o)
    }
    C.buildRoutine(C.Snapshot.load(next, today()))
    await queue
    await S.replaceAll(next, photos)
    navigator.storage?.persist?.().catch(() => {})
    ;[...urls.keys()].forEach(forget)
    db = next
    view.stack = []
    view.tab = 0
    refresh()
    say(Object.keys(photos).length || next.logs.length ? '已還原。\n酸類的同意要重新確認。' : '已匯入。\n接著把「還要補的資料」填好，建議就會更準。')
  } catch (e) { say(e.message) }
}

// ---------- 今日 ----------
const MODE_ICON = { acidNight: 'moon', stop: 'alert', repair: 'leaf', stable: 'leaf' }
function todayPage() {
  const r = routine, day = today()
  return ['今日', C.display(day), careCard(r.safety), openReactions(), modeCard(r), snap.today ? logSummary() : btn('回報今天的膚況', () => logSheet(day)), !db.logs.length && todo(), slotCard('morning'), slotCard('evening'), db.logs.length > 0 && todo(), skipped(r), lifeCard(), dayCard(), backupCard()]
}
function careCard(r) {
  if (r.care === C.CARE.none) return null
  const hard = r.care >= C.CARE.urgent
  return tint(hard ? 'danger' : 'warm', h('div', { class: 'head ' + (hard ? 'danger-ink' : 'warm-ink') }, h('h2', {}, r.care === C.CARE.emergency ? '立刻就醫' : hard ? '今天就醫' : '建議看皮膚科'), icon('alert')), para(r.careMessage),
    r.care === C.CARE.emergency && h('a', { class: 'btn', href: 'tel:119' }, '撥打 119'),
    hard && btn('狀況已經解除', async () => { if (await confirmBox('已經看過醫師，或症狀都消失了嗎？', '解除後 7 天內維持修護模式，14 天內不安排酸類。', '已經解除')) change(A.clearAlarms) }, 'quiet'))
}
/** 沒有恢復的不良反應會一直維持修護模式，所以在這裡就能解除。 */
function openReactions() {
  const list = snap.reactions.filter(x => x.resolvedOn == null)
  return list.length ? tint('warm', head('還沒恢復的不良反應'), list.map(reactionRow)) : null
}
const reactionRow = x => h('div', { class: 'row' }, h('div', { class: 'grow' }, para(`${C.short(x.day)} ${snap.product(x.productID)?.name ?? '已刪除的產品'}`), note(`${x.symptoms.join('、')}，${x.severity} 級` + (x.resolvedOn ? `，${C.short(x.resolvedOn)} 恢復` : ''))), x.resolvedOn == null && link('已恢復', () => change(d => A.resolveReaction(d, today(), x.id))))
const modeCard = r => tint(r.mode === 'stop' ? 'danger' : 'sage', h('div', { class: 'row' }, icon(MODE_ICON[r.mode], 'icon lead'), h('h2', { class: 'grow' }, C.MODE[r.mode]), h('span', { class: 'note' }, `第 ${r.planVersion} 版計畫`)), h('p', { class: 'small bold' }, '今天的調整'), r.reasons.map(t => h('p', { class: 'text small' }, spaced(t))))
const logTags = l => flow(C.METRICS.filter(m => l[m] != null).map(m => tag(`${C.METRIC[m]} ${l[m]}`, 'plain')), l.wound && tag('有傷口', 'warm'), l.peeling && tag('有脫皮', 'warm'), l.procedure && tag('做過療程', 'warm'))
const logSummary = () => card(head('今天的膚況', link('修改', () => logSheet(today()))), logTags(snap.today))
/** 還沒補齊、會影響安排的資料。 */
function todo() {
  const holder = c => db.products.find(p => p.category === c && p.isPlaceholder && snap.steps.some(x => x.productIDs.includes(p.id))), items = []
  const wash = holder('cleanser'), sun = holder('sunscreen')
  if (wash) items.push(['你在用的潔膚產品', () => productSheet(wash)])
  if (sun) items.push(['你在用的防曬', () => productSheet(sun)])
  for (const p of db.products) if (p.status === 'active' && p.ingredientsConfirmed && !p.toleranceConfirmed && snap.steps.some(x => x.productIDs.includes(p.id))) items.push([`${p.name}用了有沒有不適`, () => go('product', p.id)])
  if (snap.profile.pregnancyRelated == null) items.push(['懷孕和處方狀況', () => go('profile')])
  return items.length ? card(head('還要補的資料'), items.map(([t, f]) => rowLink(t, f)), note('補齊之前，酸類和沒確認的產品都不會排進來。')) : null
}
const rowLink = (t, f, lead, sub) => h('button', { class: 'row', onclick: f }, lead, h('span', { class: 'grow' }, t, sub && h('span', { class: 'note', style: { display: 'block' } }, sub)), icon('next'))
const isDone = (slot, i) => db.completions.some(c => c.id === `${snap.day}-${slot}-${i.id}`)
function slotCard(slot) {
  const items = routine[slot], done = items.filter(i => isDone(slot, i)).length, left = items.filter(i => i.category !== 'acid' && !isDone(slot, i)).length
  return card(h('div', { class: 'row' }, icon(slot === 'morning' ? 'sun' : 'moon', 'icon lead'), h('h2', { class: 'grow' }, C.SLOT[slot]), h('span', { class: 'note' }, `${done} 項，共 ${items.length} 項`)),
    h('div', { class: 'dots', 'aria-hidden': 'true' }, items.map((_, i) => h('i', { class: i < done ? 'on' : '' }))),
    items.map(i => { const on = isDone(slot, i); return h('div', { class: 'step' }, thumb(snap.product(i.productID) ?? i), h('div', { class: 'grow' }, h('p', { class: 'text bold' }, i.name + (i.optional ? '（可省略）' : '')), note(i.instruction), i.optional && link('拿掉', () => takeOut(slot, i))), h('button', { class: 'tick' + (on ? ' on' : ''), 'aria-pressed': String(on), 'aria-label': `${on ? '取消打卡' : '打卡'}，${i.name}`, onclick: () => change(d => A.toggleStep(d, today(), slot, i)) }, h('i', {}, on && icon('check')))) }),
    extras(slot, items).map(p => h('div', { class: 'step' }, thumb(p), h('div', { class: 'grow' }, h('p', { class: 'text bold' }, p.name), h('p', { class: 'note' + (snap.isStrong(p) ? ' warm' : '') }, snap.isStrong(p) ? '今天另外用的，含酸類或刺激性成分' : '今天另外用的')), h('button', { class: 'tick on', 'aria-pressed': 'true', 'aria-label': `取消打卡，${p.name}`, onclick: () => change(d => A.toggleExtra(d, today(), slot, p.id)) }, h('i', {}, icon('check'))))),
    left > 1 && btn('全部完成', () => change(d => A.completeAll(d, today(), slot))),
    routine.mode !== 'stop' && btn('加入保養品', () => pickProduct(slot), 'quiet'))
}
/** 今天這一段另外用、不在步驟裡的產品。 */
const extras = (slot, items) => snap.usages.filter(u => u.day === snap.day && u.slot === slot && !items.some(i => i.productID === u.productID)).map(u => snap.product(u.productID)).filter(Boolean)
const inSlot = (slot, p) => routine[slot].some(i => i.productID === p.id) || extras(slot, routine[slot]).some(x => x.id === p.id)
/** 為什麼還不能每天用。空的代表可以。 */
function whyNotDaily(slot, p) {
  if (snap.isStrong(p)) return '含酸類或刺激性成分，只能記今天用過'
  if (p.category === 'mask') return '面膜是偶爾用，只記今天用過'
  if (!p.ingredientsConfirmed) return '成分還沒確認'
  if (!p.toleranceConfirmed) return '還沒確認用了沒有不適'
  return C.blockReason({ action: 'add_product', productID: p.id, slot, exact: true }, snap)
}
async function pickProduct(slot) {
  const all = snap.products.filter(p => !generic(p) && !['finished', 'adverse'].includes(p.status) && statusOf(p) !== 'expired' && !inSlot(slot, p)), ready = [], rest = []
  for (const p of all) { const why = whyNotDaily(slot, p); (why ? rest : ready).push([p, why]) }
  let chosen = null
  const row = end => ([p, why]) => rowLink(p.name, () => { chosen = p; end(true) }, thumb(p), why ?? C.CATEGORY[p.category])
  await sheet(`加到${C.SLOT[slot]}`, '選一項你有的保養品', (_, end) => [
    ready.length && card(head('可以每天用'), ready.map(row(end))), rest.length && card(head('要先確認，或只記今天'), rest.map(row(end))),
    !all.length && card(note('你的保養品都已經在這裡了。')), btn('新增保養品', () => { chosen = 'new'; end(true) }, 'quiet')])
  if (chosen === 'new') { await productSheet(null); return false }
  return chosen ? place(slot, chosen) : false
}
/** 把產品放進早晨或晚間。不能每天用時說明原因，也可以只記今天用過。 */
async function place(slot, p) {
  const name = C.SLOT[slot], why = whyNotDaily(slot, p), once = ['只記今天用過', 'once', 'quiet'], cancel = ['取消', null, 'quiet']
  if (inSlot(slot, p)) { await say(`${p.name}已經在${name}裡。`); return false }
  let pick
  if (snap.isStrong(p)) pick = await modal(p.name, '含酸類或刺激性成分，不能排進每天的步驟。\n還沒用的話，請先不要用。\n今天已經用了就記下來，之後的安排會避開。', [cancel, ['今天用過了', 'once']])
  else if (p.category === 'mask') pick = await modal(p.name, `面膜是偶爾用，不會每天排。${p.ingredientsConfirmed ? '' : '\n成分還沒確認，皮膚不穩時先不要敷。'}`, [cancel, ['今天用過了', 'once']])
  else if (!p.ingredientsConfirmed) pick = await modal(p.name, '成分還沒確認，還不能每天排。\n美容師或診所調配、拿不到成分表的，請選「沒有成分表」。', [['沒有成分表', 'none'], ['確認成分', 'fix', 'quiet'], once, cancel])
  else if (!p.toleranceConfirmed) pick = await modal(p.name, '這項產品以前用過嗎？\n用過沒有不適，才會每天排。', [['用過，沒有不適', 'fine'], ['還沒用過', 'new', 'quiet'], once, cancel])
  else if (why) pick = await modal('現在不能每天排', `${why}。`, [cancel, ['只記今天用過', 'once']])
  else pick = await modal(`加到${name}`, `${p.name}之後每天都會出現在${name}。${['cleanser', 'moisturizer', 'sunscreen'].includes(p.category) ? `\n會取代目前的${C.CATEGORY[p.category]}。` : ''}`, [['每天都用', 'daily'], once, cancel])
  if (pick === 'fix') { await productSheet(p); return false }
  if (pick === 'none') return noLabelSheet(p, slot)
  if (pick === 'new') { if (p.status !== 'patchTest') change(d => A.setStatus(d, today(), p.id, 'patchTest')); await say(`先做 ${C.RULE.patchTestDays} 天局部測試。\n擦在手肘內側或下顎，每天同一處，沒有發紅、發癢或腫起，再加進來。`); go('product', p.id); return false }
  const ok = pick === 'once' ? change(d => A.toggleExtra(d, today(), slot, p.id)) : pick ? change(d => A.addToSlot(d, today(), slot, p.id, pick === 'fine')) : false
  if (ok) toast(`已加到${name}`)
  return !!ok
}
/** 拿不到成分表的產品：問清楚有沒有酸類、用過有沒有不適，就能排進每天。 */
async function noLabelSheet(p, slot) {
  const f = { acid: p.noLabel?.acid ?? null, fine: p.toleranceConfirmed ? true : null, slots: slot ? [slot] : [] }, ask = '請問這瓶有沒有果酸、水楊酸、杏仁酸、A 醇或去角質的成分？可以早晚都用嗎？'
  const done = await sheet('沒有成分表', p.name, draw => {
    const pick = (k, v) => () => { f[k] = v; draw() }
    return [card(head('有沒有酸類、A 醇或去角質成分'), flow(chip('沒有', f.acid === 'no', pick('acid', 'no')), chip('不確定', f.acid === 'unknown', pick('acid', 'unknown')), chip('有', f.acid === 'yes', pick('acid', 'yes'))),
        f.acid === 'unknown' && note('可以每天用，但問清楚之前不會恢復酸類，避免疊加。'), f.acid === 'yes' && h('p', { class: 'note warm' }, '不能排進每天的步驟，用了請記「今天用過」。'),
        btn('複製要問美容師的話', async () => { try { await navigator.clipboard.writeText(ask); toast('已複製') } catch { say(ask, '可以這樣問') } }, 'quiet')),
      f.acid !== 'yes' && card(head('以前用過嗎'), flow(chip('用過，沒有不適', f.fine === true, pick('fine', true)), chip('還沒用過', f.fine === false, pick('fine', false))), f.fine === false && note(`先做 ${C.RULE.patchTestDays} 天局部測試，沒有不適再每天用。`)),
      f.acid !== 'yes' && f.fine && p.category !== 'mask' && card(head('什麼時候用'), flow(['morning', 'evening'].map(k => chip(C.SLOT[k], f.slots.includes(k), () => { f.slots = f.slots.includes(k) ? f.slots.filter(x => x !== k) : [...f.slots, k]; draw() }))), note('皮膚刺激或用酸的那天，會先省略這一項。'))]
  }, () => {
    if (!f.acid) throw new Error('請先選有沒有酸類。')
    if (f.acid !== 'yes' && f.fine == null) throw new Error('請選以前有沒有用過。')
    if (f.acid !== 'yes' && f.fine && p.category !== 'mask' && !f.slots.length) throw new Error('請選早晨或晚間。')
    const run = d => A.confirmNoLabel(d, today(), p.id, f)
    run(structuredClone(db))
    change(run)
    toast('已儲存')
  })
  return !!done && f.acid !== 'yes' && !!f.fine
}
async function takeOut(slot, i) {
  if (await confirmBox(`從${C.SLOT[slot]}拿掉？`, `${i.name}之後不會再出現在${C.SLOT[slot]}。\n到「歷史策略」可以撤回。`, '拿掉')) change(d => A.removeFromSlot(d, today(), slot, i.productID))
}
/** 一天的總結，讓使用者知道不用再按儲存。 */
function dayCard() {
  const count = slot => { const items = routine[slot]; const n = items.filter(i => isDone(slot, i)).length; return !n ? '還沒開始' : n === items.length ? '全部完成' : `完成 ${n} 項` }
  return card(head('今天的紀錄'), h('div', { class: 'trio' }, info('膚況', snap.today ? '已回報' : '還沒回報'), info('早晨', count('morning')), info('晚間', count('evening'))), savedLine(), note('打卡、喝水和加入的保養品，按了就會存，不用另外按儲存。'))
}
function skipped(r) {
  const seen = new Set(), list = r.skipped.filter(x => !seen.has(x.name) && seen.add(x.name))
  return list.length ? card(head('今天省略'), list.map(x => x.productID ? rowLink(x.name, () => go('product', x.productID), null, x.reason) : h('div', {}, para(x.name), note(x.reason)))) : null
}
function lifeCard() {
  const day = today(), sleep = snap.sleeps.find(x => x.day === day)?.hours, mine = snap.diets.filter(x => x.day === day), water = mine.reduce((a, x) => a + (x.waterML ?? 0), 0), meals = mine.filter(x => x.title), w = mine.filter(x => x.waterML != null && !x.title).at(-1)
  const drop = x => change(d => { d.diets = d.diets.filter(y => y.id !== x.id) }, { remove: x.photoFile ? [x.photoFile, small(x.photoFile)] : [] })
  return card(head('飲食和睡眠'), h('div', { class: 'trio' }, info('昨晚睡眠', sleep != null ? `${C.f1(sleep)} 小時` : '沒有填'), info('今天喝水', water ? `${water} ml` : '沒有填'), info('餐點紀錄', meals.length ? `${meals.length} 筆` : '沒有填')),
    pair(btn('記錄餐點', mealSheet, 'quiet'), btn('加水 250 ml', () => change(d => { d.diets.push({ id: C.newID(), day, title: '', factors: {}, waterML: 250 }) }), 'quiet')),
    meals.map(m => h('div', { class: 'row' }, m.photoFile && h('span', { class: 'thumb' }, photo(small(m.photoFile))), h('span', { class: 'grow' }, m.title), link('刪除', () => drop(m), 'danger'))),
    w && link('復原上一次加水', () => drop(w)))
}
function backupCard() {
  const from = db.settings.lastBackup ?? snap.profile.startDay, n = C.daysSince(today(), from)
  if (n < 14 || db.logs.length < 5) return null
  return tint('warm', head('該備份了'), para(db.settings.lastBackup ? `上次備份是 ${C.short(db.settings.lastBackup)}。` : '你還沒有備份過。'), note('刪掉圖示或手機壞掉時，只有備份檔能救回紀錄。'), btn('備份', backup))
}

// ---------- 填寫膚況 ----------
function logSheet(day) {
  const old = db.logs.find(l => l.day === day), log = structuredClone(old ?? A.emptyLog(day)), life = structuredClone(db.lifestyles.find(x => x.day === day) ?? { day }), sleep = structuredClone(db.sleeps.find(x => x.day === day) ?? { day })
  const prev = db.logs.filter(l => l.day < day).sort((a, b) => (a.day < b.day ? 1 : -1))[0], before = routine.mode
  return sheet('膚況回報', C.display(day), draw => {
    const set = (o, k) => v => { o[k] = v; draw() }, lv = (t, k, o = log) => level(t, o[k], set(o, k))
    const many = (k, names) => flow(Object.entries(names).map(([id, t]) => chip(t, log[k].includes(id), () => { log[k] = log[k].includes(id) ? log[k].filter(x => x !== id) : [...log[k], id]; draw() })))
    return [
      // 只帶程度，不帶痘痘數量、傷口、療程和就醫警訊，避免照抄。
      prev && btn(`帶入 ${C.short(prev.day)} 的程度`, () => { for (const k of ['dryness', 'redness', 'sting', 'itch', 'oiliness', 'texture', 'marks']) log[k] = prev[k]; draw() }, 'quiet'),
      card(lv('乾燥', 'dryness'), lv('泛紅', 'redness'), lv('刺痛', 'sting'), lv('搔癢', 'itch'), yesNo('傷口', log.wound, set(log, 'wound')), yesNo('脫皮', log.peeling, set(log, 'peeling')), yesNo('做過美容或療程', log.procedure, set(log, 'procedure')),
        log.procedure && field('療程名稱', log.procedureNote, v => { log.procedureNote = v }), note('0 是完全沒有，5 是最嚴重。\n這七項決定今天的保養模式，沒有填的不會當成零。')),
      card(stepper('新生痘痘', log.newAcne, set(log, 'newAcne')), stepper('紅腫痘痘', log.inflamedAcne, set(log, 'inflamedAcne')), note('位置'), many('areas', C.AREA), note('類型'), many('types', C.ACNE)),
      card(lv('出油', 'oiliness'), lv('顆粒感', 'texture'), lv('痘印', 'marks')),
      card(head('睡眠和壓力'), stepper('睡眠', sleep.hours, set(sleep, 'hours'), { step: 0.5, max: 14, first: 7, show: v => `${C.f1(v)} 小時` }), lv('睡眠品質，5 級最好', 'quality', sleep), lv('壓力', 'stress', life), stepper('運動', life.exerciseMinutes, set(life, 'exerciseMinutes'), { unit: '分鐘', step: 10, max: 240 }), snap.profile.trackCycle && yesNo('生理期', life.period, set(life, 'period'))),
      tint(log.alarms.length ? 'danger' : '', head('需要就醫的狀況'), note('沒有就不用選。'), many('alarms', C.ALARM)),
      card(field('備註', log.note, v => { log.note = v }, { rows: 2 })),
    ]
  }, () => {
    change(d => A.saveLog(d, log, life, sleep))
    if (routine.mode !== before && routine.mode === 'repair') say('今天改成修護模式。\n原因寫在「今日」的「今天的調整」。')
    else toast('已儲存')
  })
}
function mealSheet() {
  const m = { title: '', factors: {} }
  let img = null
  return sheet('記錄餐點', '照片可有可無，份數抓大概就好', draw => [
    card(img && h('img', { src: URL.createObjectURL(new Blob([img.thumb])), alt: '餐點照片', style: { maxHeight: '180px', objectFit: 'cover', borderRadius: '14px', width: '100%' } }), btn(img ? '換一張照片' : '拍照或選照片', async () => { img = await pickImage() ?? img; draw() }, 'quiet'), field('餐點名稱', m.title, v => { m.title = v })),
    card(Object.entries(C.DIET).map(([k, t]) => stepper(t, m.factors[k], v => { if (v == null) delete m.factors[k]; else m.factors[k] = v; draw() }, { unit: '份', max: 5 })), note('只記錄來找可能的關聯。\n不需要因為長痘就完全不吃某類食物。')),
  ], () => {
    const name = img && `${C.newID()}.jpg`
    change(d => { d.diets.push({ id: C.newID(), day: today(), title: m.title.trim() || '餐點', factors: m.factors, photoFile: name }) }, img && files(name, img))
  })
}

// ---------- 肌膚 ----------
function skinPage() {
  return ['肌膚', `已累積 ${db.logs.length} 天紀錄`, segment(['趨勢', '照片', '紀錄'], view.skin, i => { view.skin = i; render() }), ...[trends, photos, history_][view.skin]()]
}
const dayPoint = d => ({ t: C.daysSince(d, '2000-01-01'), name: t => C.short(C.addDays('2000-01-01', Math.round(t))) })
function trends() {
  const m = view.metric, name = C.METRIC[m], data = snap.last(view.window).filter(l => l[m] != null).map(l => ({ t: dayPoint(l.day).t, v: l[m] })), weeks = C.weeklyNewAcne(snap, 6), part = weeks.filter(w => w.total != null && w.days < 7).length
  const logs = snap.last(30), counts = Object.fromEntries(C.areaCounts(logs).map(a => [a.area, a.days])), cmp = ['newAcne', 'inflamedAcne', 'texture', 'dryness', 'redness', 'itch', 'marks'].map(x => C.compare(x, snap.last(7), snap.last(7, 7))).filter(Boolean)
  const metrics = h('div', { class: 'scroll' }, C.METRICS.map(x => chip(C.METRIC[x], x === m, () => { view.metric = x; view.chips = metrics.scrollLeft; render() })))
  requestAnimationFrame(() => { metrics.scrollLeft = view.chips ?? 0 })
  return [
    card(head('膚況趨勢'), segment(['14 天', '30 天', '90 天'], [14, 30, 90].indexOf(view.window), i => { view.window = [14, 30, 90][i]; render() }), metrics,
      data.length < 2 ? note(`${name}的紀錄不到 2 天，還畫不出趨勢。`) : [lineChart(data, dayPoint(C.addDays(snap.day, 1 - view.window)), dayPoint(snap.day), C.isCount(m) ? Math.max(5, ...data.map(d => d.v + 1)) : 5, `${name}趨勢，最近一次是 ${data.at(-1).v}`), note(`只畫有填的日子，共 ${data.length} 天。`)]),
    card(head('每週新生痘痘'), weeks.every(w => w.total == null) ? note('還沒有新生痘痘的紀錄。') : [barChart(weeks.map(w => ({ name: C.short(w.start), v: w.total })), '最近 6 週新生痘痘顆數'), note('日期是每一週的第一天。' + (part ? `\n有 ${part} 週沒有每天填，實際數量可能更多。` : ''))]),
    card(head('痘痘位置'), h('div', { class: 'face' }, [['forehead', 50, 18], ['nose', 50, 47], ['leftCheek', 22, 58], ['rightCheek', 78, 58], ['chin', 50, 84]].map(([a, x, y]) => h('div', { class: counts[a] ? 'hit' : '', style: { left: `${x}%`, top: `${y}%`, borderWidth: counts[a] ? `${1 + 4 * counts[a] / Math.max(logs.length, 1)}px` : '0' } }, C.AREA[a], h('b', {}, String(counts[a]))))), note(`最近 30 天有 ${logs.length} 天紀錄，數字是該位置有長痘的天數。`)),
    card(head('這 7 天和前 7 天'), cmp.length ? cmp.map(x => h('div', { class: 'row' }, h('span', { class: 'grow' }, C.METRIC[x.metric]), h('span', { class: 'note' }, `${C.f1(x.before.mean)} 到 ${C.f1(x.now.mean)}`), tag(C.VERDICT[x.direction], { worse: 'warm', unchanged: 'plain' }[x.direction]))) : note('兩邊各要有 4 天以上的紀錄，才能比較。')),
  ]
}
async function addPhoto(blob) {
  if (!blob) return
  try {
    const p = await M.prepare(blob, true), name = `${C.newID()}.jpg`, day = today()
    change(d => { d.photos.push({ id: C.newID(), day, takenAt: C.nowStamp(), angle: view.angle, file: name, quality: p.quality }) }, files(name, p))
    if (p.quality.issues.length) say(`照片已存，但${p.quality.issues.join('、')}。\n建議在窗邊均勻的光線下重拍。`)
    else toast('已儲存')
  } catch (e) { say(e.message) }
}
async function shootPhoto() {
  if (!navigator.mediaDevices?.getUserMedia) return addPhoto(await pickFile('image/*', 'user'))
  const prev = db.photos.filter(p => p.angle === view.angle).at(-1)
  const b = prev && await S.loadPhoto(prev.file), url = b && URL.createObjectURL(new Blob([b], { type: 'image/jpeg' }))
  const shot = await M.capture(view.angle, url, h, svg)
  if (url) URL.revokeObjectURL(url)
  return addPhoto(shot)
}
function photos() {
  const all = db.photos.filter(p => p.angle === view.angle).sort((x, y) => (x.day < y.day ? -1 : x.day > y.day ? 1 : x.takenAt - y.takenAt)), name = p => `${C.short(p.day)}`
  const pick = (id, i) => all.find(p => p.id === id) ?? all.at(i), a = pick(view.a, 0), b = pick(view.b, -1)
  const compare = () => {
    const front = photo(a.file), bar = h('i'), cut = v => { front.style.clipPath = `inset(0 ${100 - v}% 0 0)`; bar.style.left = `calc(${v}% - 1.5px)` }, opts = Object.fromEntries(all.map(p => [p.id, name(p)]))
    cut(50)
    return card(head('前後比較'), h('div', { class: 'compare', role: 'img', 'aria-label': `${name(a)} 和 ${name(b)} 的照片` }, photo(b.file), front, bar, h('input', { type: 'range', min: 0, max: 100, value: 50, 'aria-label': '移動分界線', oninput: e => cut(+e.target.value) })),
      pair(select('左邊', a.id, opts, v => { view.a = v; render() }), select('右邊', b.id, opts, v => { view.b = v; render() })))
  }
  return [
    card(head('拍攝角度'), flow(Object.entries(C.ANGLE).map(([k, t]) => chip(t, view.angle === k, () => { view.angle = k; view.a = view.b = null; render() }))), pair(btn('拍照', shootPhoto), btn('從相簿選', async () => addPhoto(await pickFile('image/*')), 'quiet')), note('不要用美肌或濾鏡。\n每次同一個位置、同樣光線，比較才準。')),
    all.length > 1 && compare(),
    !all.length && card(note(`${C.ANGLE[view.angle]}還沒有照片。\n拍第一張當作比較的起點。`)),
    ...[...all].reverse().slice(0, view.photos).map(photoCard),
    all.length > view.photos && btn('看更早的照片', () => { view.photos += 12; render() }, 'quiet'),
  ]
}
function photoCard(p) {
  const mark = db.photoAnalyses.find(x => x.photoID === p.id)
  return card(head(C.display(p.day), link('刪除', async () => { if (await confirmBox('刪除這張照片？', '刪除後無法復原。', '刪除', true)) { change(d => A.deletePhoto(d, p.id), { remove: [p.file, small(p.file)] }); forget(p.file); forget(small(p.file)) } }, 'danger')),
    h('div', { class: 'step' }, photo(small(p.file), { class: 'shot', alt: `${C.display(p.day)} ${C.ANGLE[p.angle]}照片` }), h('div', { class: 'grow' }, p.quality?.issues.length ? flow(p.quality.issues.map(t => tag(t, 'warm'))) : note('亮度和清晰度沒有問題。'), mark?.findings.length ? note(mark.findings.map(f => `${C.FEATURE[f.feature].replace('可見', '')}${C.LEVEL[f.level]}`).join('、')) : null)),
    more('標記看到的外觀', ...keep(`mark${p.id}`), Object.entries(C.FEATURE).map(([f, t]) => select(t.replace('可見', ''), mark?.findings.find(x => x.feature === f)?.level ?? '', { '': '沒有填', ...C.LEVEL }, v => change(d => A.markPhoto(d, p, f, v)))), note('由你自己判斷，不是 AI 看的，也不是診斷。')))
}
function history_() {
  let day = C.addDays(today(), -1)
  const list = [...db.logs].sort((a, b) => (a.day < b.day ? 1 : -1))
  return [card(head('補填或修改'), field('日期', day, v => { day = v }, { type: 'date', max: today() }), btn('打開這一天', () => { if (!day || day > today()) say('請選今天或更早的日期。'); else logSheet(day) }, 'quiet')),
    ...list.slice(0, view.days).map(l => card(head(C.display(l.day), link('修改', () => logSheet(l.day))), logTags(l), l.note && note(l.note))),
    list.length > view.days && btn('看更早的紀錄', () => { view.days += 30; render() }, 'quiet')]
}

// ---------- AI 助理 ----------
const SAMPLES = ['今天適合擦酸嗎？', '我的膚況比上個月好嗎？', '哪個保養品可能不適合我？', '今天可以敷面膜嗎？', '為什麼最近下巴一直長痘痘？', '我需要買新的保養品嗎？', '最近的飲食有值得注意的地方嗎？', '為什麼調整了我的保養程序？']
function chatPage() {
  return ['AI 助理', aiOn() ? '由 Gemini 回答，安全規則會再檢查一次' : '還沒接上 AI，目前照規則回答', segment(['對話', '分析和建議'], view.talk, i => { view.talk = i; render() }), ...(view.talk ? analysis() : talk())]
}
const REVIEW = '請比較最近兩週，說明膚況變化，並提出下一週最多 3 項建議。'
const aiOn = () => !!db?.settings.ai?.key, aiKey = () => db.settings.ai.key
let busy = null
/** 送出問題。緊急狀況不等 AI，直接用規則回答。 */
async function send(q, again) {
  const t = q.trim()
  if (!t) return
  if (busy) { toast('上一題還在處理'); return }
  view.draft = ''
  scrolls.tab2 = 0
  const top = () => { const p = app.querySelector('.page'); if (p) p.scrollTop = 0 }
  if (!aiOn() || C.careMessageFor(t)) { change(d => { if (again) A.answerByRule(d, today(), again); else A.ask(d, today(), t) }); top(); return }
  const records = db.settings.ai.records
  busy = '正在想'
  const id = again ?? change(d => { d.copies = [...d.copies, { day: today(), text: records ? `問題和膚況摘要：${t}` : `只有問題：${t}` }].slice(-50); return A.askAI(d, today(), t) })
  render()
  top()
  try {
    const at = db.chat.findIndex(m => m.id === id), old = db.chat.slice(0, at).filter(m => m.day === today()).slice(-6)
    while (old.length && !old[0].fromUser) old.shift()
    const r = await G.think(aiKey(), { prompt: records ? C.promptForAI(t, snap, sources) : C.promptWithoutRecords(t, snap, sources), products: snap.products.filter(p => !generic(p)), history: [...old.map(m => ({ ...m, text: C.withoutPrivateNotes(m.text) })), { fromUser: true, text: t }] })
    if (r.intent === 'add_products' && r.products.length) await addByAI(id, r.products)
    else if (r.intent === 'add_to_routine' && snap.product(r.productID)) {
      const done = []
      for (const slot of r.slot === 'both' ? ['morning', 'evening'] : [r.slot === 'morning' ? 'morning' : 'evening']) if (await place(slot, snap.product(r.productID))) done.push(C.SLOT[slot])
      const name = snap.product(r.productID)?.name ?? '這項產品'
      change(d => A.answerAI(d, today(), id, done.length ? `${name}已經加到${done.join('和')}。` : `${name}沒有加進去，保養步驟維持原樣。`, { byApp: true, productIDs: [r.productID] }))
    } else if (r.reply) change(d => A.answerAI(d, today(), id, r.reply))
    else throw new Error('Gemini 這次沒有回答。')
  } catch (e) { change(d => A.answerByRule(d, today(), id, `${e.message}\n先用規則回答。`)) }
  busy = null
  render()
}
const same = t => t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
/** 逐項查成分並加進清單。成分沒有對照包裝前，不會排進保養步驟。 */
async function addByAI(questionID, items) {
  const lines = [], ids = []
  const match = x => db.products.find(p => p.id === x.existing) ?? db.products.find(p => !generic(p) && same(p.name) === same(x.name)) ?? db.products.find(p => p.isPlaceholder && p.category === x.category && ['cleanser', 'sunscreen'].includes(x.category))
  const known = p => p && !generic(p) && db.ingredients.some(i => i.productID === p.id)
  busy = `正在查${items.filter(x => !known(match(x))).map(x => `「${x.name}」`).join('、')}的成分，可能要等 1 分鐘`
  render()
  const results = await Promise.all(items.map(x => known(match(x)) ? null : G.lookup(aiKey(), x).then(found => ({ found }), e => ({ error: e.message, blocked: e.kind === 'blocked' }))))
  for (const [n, x] of items.entries()) {
    const old = match(x)
    if (known(old)) { lines.push(`${old.name}已經在清單裡，沒有重複加入。`); ids.push(old.id); continue }
    const { found, error, blocked } = results[n] ?? {}, name = old && !generic(old) ? old.name : x.name
    const id = change(d => A.saveProduct(d, old?.id, { name, category: old && !generic(old) ? old.category : x.category, text: found?.ingredients.join(', ') ?? '', source: 'web', english: x.english }))
    if (typeof id !== 'string') continue
    ids.push(id)
    const care = found ? [...C.tagsOf(found.ingredients)].filter(C.needsCare).map(t => C.TAG[t]) : []
    lines.push(found ? `已加入${name}。\n查到 ${found.ingredients.length} 項成分，網站上的品名是 ${found.title}。${care.length ? `\n乾燥敏感肌要留意：${care.join('、')}。` : ''}` : error ? `已加入${name}，但成分還沒查到。\n${error}${blocked ? '' : '\n點下面的產品，可以再按「用品名查」。'}` : `已加入${name}，但網站上沒有這項產品的成分。\n點下面的產品，再用「拍成分表」補上。`)
  }
  lines.push('對照包裝確認成分後，才會排進保養步驟。')
  change(d => A.answerAI(d, today(), questionID, lines.join('\n\n'), { byApp: true, productIDs: [...new Set(ids)] }))
}
/** 拍包裝，直接讀出品名和成分。 */
async function addByPhoto() {
  if (busy) { toast('上一題還在處理'); return }
  const img = await pickImage()
  if (!img) return
  busy = '正在讀包裝'
  render()
  try {
    const r = await G.readLabel(aiKey(), img.full)
    if (!r.name && !r.ingredients.length) throw new Error('照片上看不到品名和成分。\n請靠近一點，再拍一次。')
    const name = r.name || '還沒命名的產品', old = db.products.find(p => !generic(p) && same(p.name) === same(name))
    if (old && db.ingredients.some(i => i.productID === old.id)) throw new Error(`${old.name}已經在清單裡。\n要改成分，請到「保養品」點開它。`)
    change(d => {
      const id = A.saveProduct(d, old?.id, { name, category: r.category, text: r.ingredients.join(', '), source: 'ocr' })
      A.answerAI(d, today(), A.askAI(d, today(), '拍包裝加入產品'), `已加入${name}。\n${r.ingredients.length ? `讀到 ${r.ingredients.length} 項成分，請對照包裝確認。` : '照片上沒有成分表，請再拍包裝背面補上。'}`, { byApp: true, productIDs: [id] })
    })
  } catch (e) { await say(e.message) }
  busy = null
  render()
}
function askBar() {
  const box = h('textarea', { rows: 1, value: view.draft, placeholder: aiOn() ? '輸入問題或產品名稱' : '輸入問題', 'aria-label': '輸入問題', oninput: e => { view.draft = e.target.value; box.style.height = 'auto'; box.style.height = `${Math.min(box.scrollHeight, 130)}px` } })
  return h('div', { class: 'ask' }, box, btn('送出', () => send(view.draft), '', !!busy))
}
function talk() {
  const pairs = [], chips = [aiOn() && chip('拍包裝加入產品', false, addByPhoto), ...SAMPLES.map(q => chip(q, false, () => send(q)))].filter(Boolean)
  for (const m of db.chat.slice(-60)) m.fromUser ? pairs.push([m]) : pairs.at(-1)?.push(m)
  return [!aiOn() && card(head('接上免費的 AI'), note('接上 Google Gemini 後，打產品名稱就能查成分並加入，也能聊你的膚況。'), btn('接上 AI', () => go('ai'))),
    busy && tint('sage', h('p', { class: 'text bold', role: 'status' }, `${busy}⋯`)),
    pairs.length ? h('div', { class: 'scroll' }, chips) : card(head(aiOn() ? '可以這樣說' : '可以這樣問'), aiOn() && note('例如「幫我加入某牌的保濕乳液」，或「把化妝水加到晚間保養」。'), flow(chips)),
    // 最新的放最上面，不用捲到底。
    ...pairs.reverse().flatMap(([q, a], n) => [h('p', { class: 'mine' }, q.text), a ? card(para(a.text), a.evidence?.length ? more(`參考了 ${a.evidence.length} 筆紀錄`, ...keep(a.id), a.evidence.map(note)) : null,
      (a.productIDs ?? []).map(id => snap.product(id)).filter(Boolean).map(p => rowLink(p.name, () => (p.ingredientsConfirmed ? go('product', p.id) : productSheet(p)), thumb(p), p.ingredientsConfirmed ? C.STATUS[p.status] : '點這裡確認成分')),
      a.notice && h('p', { class: 'note warm' }, a.notice),
      !a.byApp && note(a.model === 'Gemini' ? 'Gemini 的回答，可能有錯。\n已檢查安全規則，數字請以「肌膚」的紀錄為準。' : a.model ? '你從外部 AI 貼上的回答。\nApp 只檢查過安全規則，沒有核對數字。' : '規則整理，不是 AI 回答'), !aiOn() && !a.model && btn('複製給 AI', () => aiSheet(q.text), 'quiet'))
      : !(busy && n === 0) && card(note('這一題沒有回答完。'), btn('再問一次', () => send(q.text, q.id), 'quiet'))]).filter(Boolean)]
}
/** 貼上金鑰和同意傳送。 */
function aiPage() {
  const ai = db.settings.ai
  form ??= { key: '', records: ai?.records ?? true }
  const terms = note('會送出你打的問題、產品清單，以及肌膚特質、膚況、飲食和睡眠的摘要。\n查成分時送出品名，拍包裝時送出那張照片。\n不會送肌膚照片、備註、處方和懷孕狀況，除非你自己打在問題裡。')
  const google = h('p', { class: 'note warm' }, '免費版的內容，Google 會用來改進產品，也可能有人工審閱。\nGoogle 建議不要送敏感或個人資料。')
  if (ai?.key) return ['AI 設定', 'Google Gemini 免費版，使用中',
    card(head('送出的內容'), toggle('附上膚況摘要', ai.records, v => change(d => { d.settings.ai.records = v })), note('關掉之後只送問題和產品清單，回答就不會參考你的膚況。'), terms, google),
    card(head('金鑰'), note('只存在這支手機，不會放進備份檔。\n換手機時要重新貼上。'), btn('移除金鑰', async () => { if (await confirmBox('要移除金鑰嗎？', '之後會改用規則回答，紀錄不受影響。', '移除', true)) { form = null; change(d => { delete d.settings.ai }) } }, 'danger'))]
  return ['AI 設定', '接上 Google Gemini 免費版',
    card(head('1. 拿到免費金鑰'), note('用個人的 Google 帳號登入，按「Create API key」，再複製金鑰。\n不用綁信用卡。'), h('a', { class: 'btn quiet', href: 'https://aistudio.google.com/apikey', target: '_blank', rel: 'noopener noreferrer' }, '打開 Google AI Studio')),
    card(head('2. 貼上金鑰'), field('金鑰', form.key, v => { form.key = v }, { type: 'password' }), note('金鑰只存在這支手機，不會放進程式或備份檔。')),
    card(head('3. 確認送出的內容'), toggle('附上膚況摘要', form.records, v => { form.records = v }), terms, google),
    btn('同意並接上', async e => {
      const b = e.currentTarget, key = form.key.trim()
      if (!key) { say('請先貼上金鑰。'); return }
      b.disabled = true
      b.textContent = '正在確認金鑰'
      try { await G.checkKey(key); const records = form.records; form = null; change(d => { d.settings.ai = { key, records, consentAt: C.nowStamp() } }); toast('已接上 AI') } catch (x) { b.disabled = false; b.textContent = '同意並接上'; say(x.message) }
    })]
}
/** 先讓使用者看到會複製什麼，再複製。 */
async function aiSheet(q) {
  const text = C.promptForAI(q, snap, sources)
  let answer = ''
  await sheet('問外部 AI', '三步完成，不用金鑰，也不另外付費', () => [
    card(head('1. 複製紀錄摘要'), btn('複製', async () => {
      try { await navigator.clipboard.writeText(text) } catch { say('沒有複製成功。\n請打開下面的全文，長按選取後複製。'); return }
      change(d => { d.copies = [...d.copies, { day: today(), text: q }].slice(-50) })
      toast('已複製')
    }), more('看會複製什麼', false, null, h('p', { class: 'note' }, text)), note('有肌膚特質、膚況、產品、飲食和睡眠的摘要，還有你的問題。\n不含照片、備註、處方和懷孕狀況。\n貼出去之後，就由那個 AI 服務保管。')),
    card(head('2. 貼到你平常用的 AI'), note('用個人帳號比較好，不要用公司帳號。')),
    card(head('3. 把回答貼回來'), field('AI 的回答', answer, v => { answer = v }, { rows: 6 }), note('可貼可不貼。\n內容違反安全規則時不會存。')),
  ], () => { const draft = structuredClone(db); A.savePasted(draft, today(), q, answer); change(d => A.savePasted(d, today(), q, answer)) }, '存回答')
}
function analyze(kind) { const m = change(d => A.analyze(d, today(), kind)); if (typeof m === 'string') say(m) }
function analysis() {
  return [pair(btn('分析這週', () => analyze('weekly')), btn('分析這個月', () => analyze('monthly'), 'quiet')),
    !db.analyses.length && card(note('還沒有分析。\n連續記錄一週後，就能看出變化。')),
    aiOn() ? btn('請 AI 分析', () => { view.talk = 0; send(REVIEW) }, 'quiet') : btn('複製這週紀錄給 AI', () => aiSheet(REVIEW), 'quiet'),
    ...db.analyses.slice(-12).reverse().flatMap(a => [card(head(`${C.short(a.day)} ${C.KIND[a.kind]}`, tag('規則', 'mute')), para(a.summary), a.watchNext.length ? note(`接下來追蹤：${a.watchNext.join('、')}`) : null, a.limits.length ? more('這次的限制', ...keep(`l${a.id}`), a.limits.map(note)) : null, note('規則整理，不是 AI 分析')), ...a.recommendations.map(r => adviceCard(a, r))])]
}
function adviceCard(a, r) {
  const state = { applied: ['已採用', ''], rejected: ['不採用', 'mute'], blocked: ['安全規則擋下', 'warm'] }[r.status] ?? [`可信度${C.CONFIDENCE[r.confidence]}`, 'plain']
  const act = ok => async () => { if (ok && !C.isConservative(r.change.action) && !await confirmBox(`確定要${C.ACTION[r.change.action]}嗎？`, `可能風險：${r.risk}\n停止條件：${r.stopCondition}`, '確定')) return; change(d => A.decide(d, today(), a.id, r.id, ok)) }
  return card(head(r.title, tag(...state)), para(r.reason), r.status === 'blocked' ? note(`擋下的原因：${r.blockedReason}`) : [more(`參考了 ${r.evidence.length} 筆紀錄`, ...keep(`e${r.id}`), r.evidence.map(note)), more('風險和判斷方式', ...keep(`r${r.id}`), info('可能風險', r.risk), info('觀察期間', `${r.observeDays} 天`), info('停止條件', r.stopCondition), info('怎樣算有效', r.successCriteria), info('可信度', C.CONFIDENCE[r.confidence]))],
    r.status === 'pending' && pair(btn('不採用', act(false), 'quiet'), btn(r.change.action === 'observe_only' ? '開始觀察' : '採用', act(true))))
}

// ---------- 保養品 ----------
/** 還不知道是哪一瓶的潔膚和防曬空位，不是真的產品。 */
const generic = p => p.isPlaceholder && ['cleanser', 'sunscreen'].includes(p.category)
const statusOf = p => (p.expiresOn && p.expiresOn < snap.day ? 'expired' : p.status)
function productsPage() {
  return ['保養品', `共 ${snap.products.length} 項`, btn('新增保養品', () => productSheet(null)), ...Object.keys(C.STATUS).map(st => { const list = snap.products.filter(p => statusOf(p) === st); return list.length ? card(head(C.STATUS[st], h('span', { class: 'note' }, `${list.length} 項`)), list.map(p => { const why = C.usabilityIssues(p, snap)[0]; return rowLink(p.name, () => go('product', p.id), thumb(p), C.CATEGORY[p.category] + (why ? `，${why}` : '')) })) : null })]
}
function productPage(id) {
  const p = snap.product(id)
  if (!p) return ['找不到產品', '', card(note('這項產品已經刪除。'))]
  const ing = db.ingredients.filter(i => i.productID === id).sort((a, b) => a.order - b.order), issues = C.usabilityIssues(p, snap), reactions = snap.reactions.filter(r => r.productID === id), tags = [...snap.tags(id)], strong = snap.isStrong(p), others = snap.products.filter(x => x.id !== id && snap.isStrong(x)).map(x => x.name)
  const uses = snap.usages.filter(u => u.productID === id), effect = C.productEffect(p, snap), day = today(), planned = [...routine.morning, ...routine.evening].some(i => i.productID === id), used = uses.some(u => u.day === day), tested = p.patchTestStart ? C.daysSince(day, p.patchTestStart) : 0
  const buy = reactions.length || effect.some(c => c.direction === 'worse') ? '先不要回購，使用後有不良反應或變差的紀錄。' : uses.length < 20 || !effect.length ? '資料不足，至少用 20 次再判斷。' : effect.some(c => c.direction === 'improved') ? '可以考慮回購，使用後有指標改善。' : '不急著回購，還看不出明顯差別。'
  return [p.name, p.englishName,
    tint(issues.length ? 'warm' : 'sage', h('div', { class: 'step' }, thumb(p, true), h('div', { class: 'grow' }, tag(C.STATUS[p.status], 'on-card'), h('p', { class: 'text small' }, issues.length ? issues.join('\n') : '可以排進保養程序'))), btn(p.photoFile ? '換產品照片' : '加產品照片', async () => { const img = await pickImage(); if (img) { const name = `${C.newID()}.jpg`; change(d => { d.products.find(x => x.id === id).photoFile = name }, files(name, img, p.photoFile)) } }, 'quiet')),
    p.caution && card(head('注意'), note(p.caution)),
    card(head('狀態'), toggle('成分已確認', p.ingredientsConfirmed, v => change(d => A.confirmIngredients(d, day, id, v)) || render(), !ing.length), !ing.length && [note(p.noLabel ? `沒有成分表，由你確認${{ no: '沒有酸類', unknown: '不確定有沒有酸類', yes: '含酸類' }[p.noLabel.acid]}。` : '要先有成分，才能標成已確認。\n美容師或診所調配、拿不到成分表的，按「沒有成分表」。'), btn(p.noLabel ? '修改' : '沒有成分表', () => noLabelSheet(p), 'quiet')],
      toggle('確認耐受，用了沒有不適', p.toleranceConfirmed, v => change(d => A.confirmTolerance(d, day, id, v)) || render(), !p.ingredientsConfirmed), note('以前就在用、沒有不適的產品可以直接打開。\n新產品請先做局部測試。'),
      select('使用狀態', p.status, C.STATUS, v => change(d => A.setStatus(d, day, id, v)) || render()),
      p.status === 'patchTest' && [note('擦在手肘內側或下顎，每天 1 到 2 次，每次同一處。\n連續 7 天沒有發紅、發癢或腫起，才擦全臉。'), h('p', { class: 'small bold' }, `已測試 ${tested} 天，需要 ${C.RULE.patchTestDays} 天`), btn('沒有不適，完成測試', () => change(d => A.finishPatchTest(d, day, id)), '', tested < C.RULE.patchTestDays)]),
    card(head('成分'), tags.length ? flow(tags.map(t => tag(C.TAG[t], C.needsCare(t) ? 'warm' : ''))) : null, ing.length ? [note(!p.ingredientsConfirmed ? '成分還沒確認。' : ing.every(i => i.source === 'official') ? `取自品牌官網，共 ${ing.length} 項。\n各國配方可能不同，以手上的包裝為準。` : `已確認，共 ${ing.length} 項。`), more('看完整成分', ...keep(`i${id}`), ing.map(i => h('div', { class: 'head small' }, h('span', {}, i.name + (i.concentration ? ` ${i.concentration}` : '')), h('span', { class: 'note' }, C.SOURCE[i.source]))))] : note(p.noLabel ? '這項沒有成分表。' : '還沒有成分資料。\n照包裝背面輸入成分，核對後再使用。'),
      strong && others.length ? note(`不要和這些同一天用：${others.join('、')}。`) : null, btn(ing.length ? '更新成分' : '輸入成分', () => productSheet(p), 'quiet')),
    card(head('使用紀錄'), info('用過', uses.length ? `${uses.length} 次，最近一次 ${C.short(uses.at(-1).day)}` : '還沒有打卡'), p.price && uses.length ? info('每次成本', `約 ${Math.round(p.price / uses.length)} 元，用越久越低`) : null,
      !planned && [btn(used ? '取消今天的使用紀錄' : '記錄今天用過', () => change(d => A.toggleExtraUse(d, day, id, new Date().getHours())), 'quiet'), note('計畫外用了也要記，才不會重複安排酸類。')],
      effect.length ? effect.map(c => info(C.METRIC[c.metric], `${C.f1(c.before.mean)} 到 ${C.f1(c.now.mean)}，${C.VERDICT[c.direction]}`)) : note('要有開始使用前後各 4 天以上的膚況，才能看成效。'), info('回購建議', buy)),
    card(head('產品資料'), p.purpose && info('用途', p.purpose), p.howToUse && info('用法', p.howToUse), info('使用部位', p.areas || '沒有填'), info('使用頻率', p.frequency || '依保養計畫'), info('開封日期', p.openedOn || '沒有填'), info('有效期限', p.expiresOn || '沒有填'), info('容量', p.volumeML != null ? `${p.volumeML} ml` : '沒有填'), info('剩餘', p.remainingPercent != null ? `${p.remainingPercent}%` : '沒有填'), info('價格', p.price != null ? `${p.price} 元` : '沒有填'), btn('編輯資料', () => editSheet(p), 'quiet')),
    card(head('不良反應'), reactions.length ? reactions.map(reactionRow) : note('沒有紀錄。'), btn('回報不良反應', () => reactionSheet(p), 'quiet')),
    (!/^P\d+$/.test(id) || p.isPlaceholder) && btn('刪除產品', async () => { if (await confirmBox(`刪除${p.name}？`, '成分和照片會一起刪除。', '刪除', true) && change(d => A.deleteProduct(d, day, id), { remove: p.photoFile ? [p.photoFile, small(p.photoFile)] : [] })) back() }, 'danger'),
  ]
}
function productSheet(p) {
  const list = p ? db.ingredients.filter(i => i.productID === p.id).sort((a, b) => a.order - b.order) : []
  const f = { name: p && !generic(p) ? p.name : '', category: p?.category ?? 'serum', text: list.map(i => i.name + (i.concentration ? ` (${i.concentration})` : '')).join(', '), checked: false, fine: false }
  const fill = (name, category, items) => { if (name && !f.name.trim()) f.name = name; if (category && !p) f.category = category; f.text = items.join(', '); f.source = 'web'; f.checked = f.fine = false }
  const busy = { text: '' }
  const run = (text, work) => async () => { busy.text = text; busy.draw(); try { await work() } catch (e) { await say(e.message) } finally { busy.text = ''; busy.draw() } }
  const search = run('正在查成分，可能要等 1 分鐘', async () => { if (!f.name.trim()) throw new Error('請先填品名。'); const r = await G.lookup(aiKey(), { name: f.name.trim(), english: p && f.name.trim() === p.name ? p.englishName : '' }); if (!r) throw new Error('查不到這項產品的成分。\n請改用「拍成分表」。'); fill('', '', r.ingredients); toast(`找到 ${r.ingredients.length} 項成分`) })
  const scan = async () => { const img = await pickImage(); if (img) await run('正在讀包裝', async () => { const r = await G.readLabel(aiKey(), img.full); if (!r.ingredients.length) throw new Error('照片上看不到成分表。\n請拍包裝背面，靠近一點再試。'); fill(r.name, r.category, r.ingredients); f.source = 'ocr'; toast(`讀到 ${r.ingredients.length} 項成分`) })() }
  return sheet(p ? '更新成分' : '新增保養品', p && generic(p) ? `補上你在用的${p.category === 'sunscreen' ? '防曬' : '產品'}` : '照包裝填品名和成分', (draw, end) => {
    const warn = h('div', {}), look = () => { const n = C.parseIngredients(f.text).map(x => x.name), t = [...C.tagsOf(n)].filter(C.needsCare).map(x => C.TAG[x]); warn.replaceChildren(...[n.length && note(`讀到 ${n.length} 項成分。`), t.length && h('p', { class: 'note warm' }, `乾燥敏感肌要留意：${t.join('、')}`), C.needsSplitting(n) && h('p', { class: 'note warm' }, '有一項成分太長，可能少了逗號。\n請對照包裝補上。')].filter(Boolean)) }
    look()
    busy.draw = draw
    return [aiOn() && card(head('讓 AI 幫你填'), busy.text ? h('p', { class: 'note strong', role: 'status' }, busy.text) : pair(btn('用品名查', search, 'quiet'), btn('拍成分表', scan, 'quiet')), note('查到的成分請對照手上的包裝。\n只會送出品名或包裝照片。')),
      p && !generic(p) && !list.length && btn('沒有成分表', () => { end(false); noLabelSheet(p) }, 'quiet'),
      card(field('品名', f.name, v => { f.name = v }), select('種類', f.category, C.CATEGORY, v => { f.category = v }), field('成分，用逗號隔開', f.text, v => { f.text = v; look() }, { rows: 7 }), warn, note('不想打字時，長按輸入框，選「自動填寫」裡的「掃描文字」，再對準包裝。\n掃描可能有錯，請對照修改。')),
      card(toggle('成分已對照包裝', f.checked, v => { f.checked = v; if (!v) f.fine = false; draw() }), toggle('以前就在用，沒有不適', f.fine, v => { f.fine = v; if (v) f.checked = true; draw() }), note('拿不到成分表的，先填品名儲存，再點這項產品選「沒有成分表」。'), note('兩項都打開，就會直接排進保養程序。\n新買的產品不要打開第二項，會先安排 7 天局部測試。'))]
  }, () => {
    const day = today(), run = d => { const id = A.saveProduct(d, p?.id, f), x = d.products.find(y => y.id === id); if (f.checked || f.fine) { x.toleranceConfirmed = x.usedBefore = f.fine; A.confirmIngredients(d, day, id, true) } }
    run(structuredClone(db))
    change(run)
    toast('已儲存')
  })
}
function editSheet(p) {
  const e = structuredClone(p), text = (t, k, o) => field(t, e[k], v => { e[k] = v }, o), num = (t, k, max = 1e6) => field(t, e[k], v => { const n = parseFloat(v); e[k] = Number.isFinite(n) ? Math.min(Math.max(n, 0), max) : null }, { mode: 'decimal', hint: '沒有填' })
  return sheet('編輯資料', p.name, () => [card(text('品名', 'name'), text('用法', 'howToUse', { rows: 2 }), text('使用部位', 'areas'), text('使用頻率', 'frequency'), num('容量 ml', 'volumeML'), num('剩餘百分比', 'remainingPercent', 100), num('價格', 'price'), text('開封日期', 'openedOn', { type: 'date' }), text('有效期限', 'expiresOn', { type: 'date' }))],
    () => { if (!e.name.trim()) throw new Error('請填品名。'); const keys = ['name', 'howToUse', 'areas', 'frequency', 'volumeML', 'remainingPercent', 'price', 'openedOn', 'expiresOn']; change(d => { const x = d.products.find(y => y.id === p.id); for (const k of keys) x[k] = e[k] || (typeof e[k] === 'number' ? e[k] : k.endsWith('On') ? null : e[k] ?? '') }) })
}
function reactionSheet(p) {
  const f = { list: [], severity: 2, note: '' }
  return sheet('不良反應', '儲存後會立刻停用這項產品', draw => [tint('danger', para('呼吸困難，或嘴唇、眼皮、臉部突然腫起時，請立刻撥打 119。')), card(flow(['刺痛', '發癢', '發紅', '脫皮', '腫起', '長疹子', '灼熱'].map(t => chip(t, f.list.includes(t), () => { f.list = f.list.includes(t) ? f.list.filter(x => x !== t) : [...f.list, t]; draw() }))), level('嚴重程度', f.severity, v => { f.severity = v; draw() }), field('備註', f.note, v => { f.note = v }))],
    () => { if (!f.list.length) throw new Error('請先選症狀。'); change(d => A.addReaction(d, today(), p.id, f.list, f.severity, f.note)) })
}

// ---------- 我的 ----------
function mePage() {
  return ['我的', `從 ${C.display(snap.profile.startDay)} 開始`, card(rowLink('個人資料', () => go('profile')), rowLink('歷史策略', () => go('versions')), rowLink('知識來源', () => go('sources'))), card(rowLink('AI 設定', () => go('ai'), null, aiOn() ? '使用中' : '還沒接上'), rowLink('備份和匯出', () => go('backup')), rowLink('提醒', () => go('remind')), rowLink('隱私', () => go('privacy'))), note('這裡幫你記錄和整理，不能診斷，也不能代替醫師。')]
}
function profilePage() {
  form ??= { ...structuredClone(snap.profile), traitText: snap.profile.traits.join('\n') }
  const p = form
  return ['個人資料', '這是起點，之後以每天的紀錄為準',
    card(head('肌膚特質'), field('一行寫一項', p.traitText, v => { p.traitText = v }, { rows: 9 }), note('問 AI 時，這些特質會一起送出。')),
    card(head('醫師處方'), field('正在用的處方', p.prescriptions, v => { const had = !!p.prescriptions.trim(); p.prescriptions = v; p.acidWithPrescriptionOK = null; if (had !== !!v.trim()) rx.hidden = !v.trim() }, { rows: 2 }), rxBox(p), note('只留在手機裡，不會送給 AI。\n請照醫師說的使用，不要因為這裡的內容自行停藥。')),
    card(yesNo('懷孕、備孕或哺乳', p.pregnancyRelated, v => { p.pregnancyRelated = v; render() }), note('沒有填之前，不會安排酸類。\n內容只留在手機裡。'), toggle('記錄生理期', p.trackCycle, v => { p.trackCycle = v })),
    btn('儲存', () => { const x = p; form = null; change(d => { d.profile = { ...d.profile, traits: x.traitText.split('\n').map(t => t.trim()).filter(Boolean), prescriptions: x.prescriptions, acidWithPrescriptionOK: x.acidWithPrescriptionOK, pregnancyRelated: x.pregnancyRelated, trackCycle: x.trackCycle } }); toast('已儲存') })]
}
let rx
const rxBox = p => { rx = h('div', { hidden: !p.prescriptions.trim() }, toggle('醫師同意同時用酸', p.acidWithPrescriptionOK === true, v => { p.acidWithPrescriptionOK = v ? true : null }), note('很多痘痘藥膏和酸類一起用會更刺激。\n沒有確認前，不會安排酸類。')); return rx }
function versionsPage() {
  const list = [...snap.versions].sort((a, b) => b.version - a.version)
  return ['歷史策略', `共 ${list.length} 版`, ...list.map(v => { const now = v.planID === snap.plan.id; return card(head(`第 ${v.version} 版`, now && tag('使用中'), v.withdrawnOn ? tag('已撤回', 'mute') : tag(C.VERDICT[v.verdict] ?? '觀察中', v.verdict === 'worse' ? 'warm' : 'plain')), info('生效日期', C.display(v.effectiveDay)), info('新策略', v.newSummary), info('原本策略', v.previousSummary), info('調整原因', v.reason), info('提出者', v.author),
    more('預期和結果', ...keep(`v${v.id}`), info('預期改善', v.expected), info('觀察期間', `${v.observeDays} 天`), info('停止條件', v.stopCondition), info('實際結果', v.observedResult || '還在觀察')),
    now && v.previousPlanID && btn('撤回這一版', async () => { if (await confirmBox('要撤回嗎？', '會恢復前一版計畫，紀錄都會保留。', '撤回')) change(d => C.withdrawVersion(d, v, C.Snapshot.load(d, today()))) }, 'quiet')) })]
}
const sourcesPage = () => ['知識來源', `共 ${sources.length} 則，不會改變安全規則`, ...sources.map(k => card(head(k.topic, tag(C.EVIDENCE[k.evidenceLevel] ?? k.evidenceLevel, 'plain')), para(k.summary), note(`限制：${k.limits}`), note(`${k.publisher}，發布 ${k.publishedAt ?? '日期不明'}，查證 ${k.checkedAt}`), h('a', { class: 'link', href: k.url, target: '_blank', rel: 'noopener noreferrer' }, '看原始來源')))]
const remindPage = () => ['提醒', '由 iPhone 的「提醒事項」發出', card(head('已經加好的提醒'), info('每天 07:00', '早晨保養'), info('每天 18:00', '晚間保養和回報膚況'), info('每週六 10:00', '拍照')), card(head('改時間或關掉'), note('打開「提醒事項」的「保養」清單，點那一則就能改。\n提醒的內容是固定的，當天要擦什麼以「今日」為準。'))]
const privacyPage = () => ['隱私', aiOn() ? '紀錄存在手機，問 AI 時才會送出摘要' : '全部留在手機裡', card(head('資料放在哪裡'), note('紀錄和照片只存在這支手機的這個圖示裡。\n程式只能連到 Google Gemini，沒有設定金鑰就完全不會連。\n資料沒有另外加密，靠手機的螢幕鎖保護。')), card(head('什麼時候會離開手機'), note('只有兩種，都要你自己按。\n一是問 AI，二是「備份和匯出」。\n處方、懷孕狀況、備註和肌膚照片不會送給 AI，除非你自己打在問題裡。')), card(head('給 AI 的紀錄'), db.copies.length ? [...db.copies].reverse().slice(0, 20).map(c => info(C.short(c.day), c.text)) : note('還沒有紀錄。')),
  btn('刪除所有資料', async () => { if (!await confirmBox('要全部刪除嗎？', '會刪除所有紀錄、照片和對話，無法復原。\n需要的話，先做一份備份。', '繼續', true) || !await confirmBox('真的要全部刪除嗎？', '這是最後一次確認。', '全部刪除', true)) return; await queue; await S.eraseAll(); [...urls.keys()].forEach(forget); db = S.emptyDB(); view.stack = []; view.tab = 0; render() }, 'danger')]

// ---------- 備份 ----------
async function deliver(blob, name) {
  const file = new File([blob], name, { type: blob.type })
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true } catch (e) { if (e?.name === 'AbortError') return false }
  }
  const url = URL.createObjectURL(blob), a = h('a', { href: url, download: name })
  document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
  return true
}
async function backup() {
  let pw = db.settings.backupPassword
  if (!pw) {
    pw = await askPassword('設定備份密碼', '至少 8 個字，請另外記下來。\n忘記密碼就無法還原。', true)
    if (!pw) return
    change(d => { d.settings.backupPassword = pw })
  }
  toast('正在準備備份')
  try {
    await queue
    const day = today(), blob = await S.makeBackup(db, pw)
    let ok = false
    await sheet('備份準備好了', `大小約 ${Math.max(0.1, blob.size / 1048576).toFixed(1)} MB，已經加密`, () => [card(para('按「存檔」，再選「儲存到檔案」。\n建議放在 iCloud 雲碟，手機壞掉也找得到。'))], async () => { ok = await deliver(blob, `肌膚助理備份_${day}.skinbackup`); return ok }, '存檔')
    if (ok) { change(d => { d.settings.lastBackup = day }); toast('備份完成') }
  } catch (e) { say(`備份沒有完成。\n${e.message}`) }
}
const backupPage = () => ['備份和匯出', db.settings.lastBackup ? `上次備份 ${C.short(db.settings.lastBackup)}` : '還沒有備份過',
  card(head('加密備份'), btn('備份', backup), btn('從備份還原', importFile, 'quiet'), db.settings.backupPassword && link('換備份密碼', async () => { const pw = await askPassword('換備份密碼', '新密碼只用在之後的備份。\n舊的備份檔還是用舊密碼。', true); if (pw) { change(d => { d.settings.backupPassword = pw }); toast('已儲存') } }), note('包含所有紀錄和照片。\n密碼存在這支手機，下次不用再打，還原到新手機時才要輸入。')),
  card(head('匯出膚況紀錄'), btn('匯出', async () => { if (await deliver(new Blob([C.toCSV(db)], { type: 'text/csv' }), `膚況紀錄_${today()}.csv`)) toast('已匯出') }, 'quiet'), note('可以用 Excel 開，看診時也能給醫師看。\n這個檔案沒有加密，請小心保管。'))]

const PAGES = { ai: aiPage, product: productPage, profile: profilePage, versions: versionsPage, sources: sourcesPage, remind: remindPage, privacy: privacyPage, backup: backupPage }

// ---------- 開始 ----------
/** 打開或回到前景時：換日、更新成效、補做到期的分析。 */
function wake() {
  if (!db?.profile) return render()
  refresh()
  const day = today()
  let message = null
  const draft = structuredClone(db), touched = C.refreshEvaluations(draft, C.Snapshot.load(draft, day)), due = A.dueAnalyses(draft, day)
  if (touched || due.length) {
    change(d => { C.refreshEvaluations(d, C.Snapshot.load(d, day)); for (const k of due) message = A.analyze(d, day, k) ?? message })
    if (message) say(message)
  }
}
let seenDay = today()
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (seenDay !== today()) { seenDay = today(); wake() } else refreshIfIdle() } })
const refreshIfIdle = () => { if (!document.querySelector('dialog[open]') && !['TEXTAREA', 'INPUT'].includes(document.activeElement?.tagName)) refresh() }

const broken = () => app.replaceChildren(h('main', { class: 'page' }, h('h1', {}, '肌膚助理'), card(para('資料打不開。\n請把這個畫面關掉，再從圖示重新打開。\n還是不行的話，用備份檔還原。'), btn('從備份還原', importFile, 'quiet'))))
history.replaceState({ depth: 0 }, '')
try { sources = (await (await fetch('knowledge.json')).json()).sources } catch { sources = [] }
try { db = await S.loadState(); wake() } catch { db ??= S.emptyDB(); broken() }
navigator.storage?.persist?.().catch(() => {})
if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') navigator.serviceWorker?.register('sw.js').catch(() => {})
