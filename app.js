// 五個頁籤的畫面。判斷都在 core.js，動作在 actions.js，存檔在 store.js。
import * as C from './core.js'
import * as A from './actions.js'
import * as S from './store.js'
import * as M from './media.js'
import * as G from './ai.js'
import * as B from './body.js'
import * as R from './report.js'
import { h, spaced, svg, icon, catIcon, card, tint, head, note, para, tag, flow, btn, link, pair, info, chip, more, segment, toggle, field, select, level, stepper, yesNo, say, confirmBox, modal, askPassword, sheet, lineChart, barChart, ring, meter, celebrate } from './ui.js'

const app = document.getElementById('app')
const onPhone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches
let db, snap, routine, sources = [], tips = []
let form = null
const view = { tab: 0, stack: [], day: null, kind: 'all', span: 1, metric: 'dryness', window: 30, angle: 'front', a: null, b: null, photos: 6, days: 14, open: new Set() }
const today = () => C.localDay()

// ---------- 存檔 ----------
let queue = Promise.resolve()
/** 先改畫面，再依序存檔。存檔失敗就回到最後存好的內容。 */
function change(fn, files) {
  const draft = structuredClone(db)
  let out
  try { out = fn(draft); if (draft.profile) A.notePlan(draft, today()) } catch (e) { say(e.message); return false }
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
const goTab = i => { if (i === view.tab && !view.stack.length && i === 0) view.day = null; view.tab = i; if (view.stack.length) { const n = view.stack.length; view.stack = []; history.go(-n) } render(true) }

const TABS = [['總覽', 'today'], ['保養', 'leaf'], ['紀錄', 'list'], ['報告', 'skin'], ['保養品', 'drop']], CARE = 1, LOGS = 2, REPORT = 3, PRODUCTS = 4
const scrolls = {}
let shown = ''
function render(top) {
  if (!db?.profile) { app.replaceChildren(welcome()); return }
  const sub = view.stack.at(-1), key = sub ? `${sub.name}${sub.arg ?? ''}` : `tab${view.tab}`, old = app.querySelector('.page')
  if (old && shown) scrolls[shown] = old.scrollTop
  const [title, subtitle, ...body] = (sub ? PAGES[sub.name] : [homePage, carePage, logsPage, reportPage, productsPage][view.tab])(sub?.arg)
  const page = h('main', { class: 'page' + (top && key !== shown ? ' enter' : '') }, sub && h('button', { class: 'back', onclick: back }, icon('back'), '返回'), h('header', { class: 'title' }, h('div', { class: 'head' }, h('h1', {}, title), !sub && h('button', { class: 'round', type: 'button', 'aria-label': '設定', onclick: () => go('me') }, icon('gear'))), subtitle && note(subtitle)), body)
  app.replaceChildren(page,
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
  if (onPhone && !installed) return h('main', { class: 'page' }, h('header', { class: 'title' }, h('h1', {}, '女神計劃'), note('先加到主畫面，再從圖示打開')),
    card(h('ol', { class: 'steps' }, h('li', {}, '按 Safari 下方或上方的「分享」。'), h('li', {}, '選「加入主畫面」，再按「加入」。'), h('li', {}, '回到主畫面，點「女神計劃」圖示。'))),
    tint('warm', para('請不要直接在 Safari 裡用。\nSafari 和圖示的紀錄是分開存的，搬不過去。')))
  return h('main', { class: 'page' }, h('header', { class: 'title' }, h('h1', {}, '女神計劃'), note('先看完這三件事，再匯入資料')),
    card(head('資料只存在這支手機'), note('網址上只有空白的程式。\n紀錄和照片不會傳出去，也沒有帳號。')),
    card(head('刪掉圖示，資料也會刪掉'), note('App 會提醒你備份。\n換手機時，用備份檔搬資料。')),
    card(head('不是醫療診斷'), note('這裡幫你記錄膚況、飲食和體重，不能診斷，也不會開藥。\n有醫師處方就照醫師說的做。')),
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
      let o
      try { o = JSON.parse(new TextDecoder().decode(bytes)) } catch { throw new Error('這個檔案不是初始資料，也不是備份檔。\n請選「初始資料.json」。') }
      if (db.profile) return addFromFile(S.checkSeed(o))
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
    say(Object.keys(photos).length || next.logs.length ? '已還原。\n酸類的同意要重新確認。' : '已匯入。\n接著到「保養」按「確認保養品」，之後每天自動挑。')
  } catch (e) { say(e.message) }
}

/** 使用中再選資料檔：補新產品、更新成分、拿掉不用的。先列出來再問。 */
async function addFromFile(o) {
  const n = A.seedNews(db, o), part = (t, list) => list.length ? `${t}：\n${list.map(p => p.name).join('\n')}\n` : ''
  if (!n.add.length && !n.update.length && !n.drop.length) return say('檔案裡的內容都已經在這裡了。')
  if (!await confirmBox('要更新保養品嗎？', `${part('新增', n.add)}${part('補上資料', n.update)}${part('刪除', n.drop)}${part('排進每天的保養', A.newDaily(db, today(), o).map(x => ({ name: `${C.SLOT[x.slot].slice(0, 2)}，${x.name}` })))}\n每天的紀錄都不會動。`, '更新')) return
  if (change(d => A.updateFromSeed(d, today(), o)) !== false) { goTab(PRODUCTS); toast('已更新'); if (A.unsettled(snap).length) settleSheet() }
}

// ---------- 總覽 ----------
const dayNow = () => view.day ?? today()
const showDay = d => { view.day = d && d < today() ? d : null; render() }
const dayName = d => ({ 0: '今天', 1: '昨天', 2: '前天' })[C.daysSince(today(), d)] ?? C.short(d)
function dayNav(day) {
  const step = (name, t, to, off) => h('button', { class: 'round', type: 'button', 'aria-label': t, disabled: off, onclick: () => showDay(to) }, icon(name))
  return h('div', { class: 'daynav' }, step('back', '前一天', C.addDays(day, -1)),
    h('label', { class: 'daypick' }, h('b', {}, dayName(day)), h('span', { class: 'note' }, C.display(day)), h('input', { type: 'date', value: day, max: today(), 'aria-label': '選日期', onchange: e => showDay(e.target.value) })),
    step('next', '後一天', C.addDays(day, 1), day === today()))
}
/** 一格狀態。上半部點了看紀錄，下面的按鈕直接填。 */
const tile = (name, ic, value, sub, open, act, part) => h('section', { class: 'tile' + (value == null || value.startsWith('還沒') ? ' empty' : '') },
  h('button', { class: 'tile-main', type: 'button', onclick: open, 'aria-label': `${name}，${value ?? '還沒填'}，看紀錄` }, h('span', { class: 'tile-name' }, icon(ic), name), h('b', {}, value ?? '還沒填'), sub && h('span', { class: 'note' }, sub), part != null && meter(part, name)),
  act && h('button', { class: 'chip' + (value == null ? ' on' : ''), type: 'button', 'aria-label': `${act[0]}，${name}`, onclick: act[1] }, act[0]))
const logs = k => () => { view.kind = k; goTab(LOGS) }
/** 和前一天差多少，沒有前一天就不說。 */
const versus = (m, day, say) => { const r = R.compare(m, 1, day, d => R.valueOn(db, m, d, local)); return r.delta == null ? null : say(r.delta) }
const local = d => C.localDay(d)
/** 整數不寫小數點後的零。 */
const n1 = v => C.f1(v).replace(/\.0$/, '')
const hm = min => { const n = Math.round(min), a = Math.floor(n / 60), b = n % 60; return a && b ? `${a} 小時 ${b} 分` : a ? `${a} 小時` : `${b} 分` }
function skinWords(l) {
  if (l.alarms.length) return ['有就醫警訊', l.alarms.map(a => C.ALARM[a]).join('、')]
  const all = C.METRICS.filter(m => l[m] != null), top = all.filter(m => l[m] > 0).sort((a, b) => C.isCount(b) - C.isCount(a) || l[b] - l[a]).map(m => `${C.METRIC[m]} ${l[m]}${C.isCount(m) ? ' 顆' : ''}`)
  return top.length ? [top[0], top.slice(1, 3).join('、') || null] : ['已回報', all.length ? '填的項目都是 0' : null]
}
function tiles(day) {
  const now = day === today(), log = db.logs.find(l => l.day === day), skin = R.filled(log) ? skinWords(log) : [null, now ? '填了才知道今天能擦什麼' : null], plan = B.bodyPlan(db, today())
  const w = db.weights.find(x => x.day === day), sleep = db.sleeps.find(x => x.day === day), i = B.intake(db.diets, day), hide = plan.hideKcal
  const weight = w ? versus('weight', day, d => (Math.abs(d) < 0.05 ? '和前一天一樣' : `比前一天${d < 0 ? '少' : '多'} ${Math.abs(d).toFixed(1)} 公斤`)) : null
  const slept = sleep?.hours != null ? versus('sleepMinutes', day, d => (d ? `比前一天${d < 0 ? '少' : '多'} ${hm(Math.abs(d))}` : '和前一天一樣')) : null
  const known = i.meals > i.unknown && !hide, eat = i.meals ? (known ? `${kcal(i.low)} 到 ${kcal(i.high)}` : `${i.meals} 餐`) : null
  return h('div', { class: 'tiles' },
    tile('膚況', 'skin', skin[0], skin[1], logs('skin'), [skin[0] ? '修改' : '回報', () => logSheet(day)]),
    careTile(day, now),
    tile('體重', 'weight', w ? kg(w.kg) : null, weight ?? (w ? null : lastWeight(day)), logs('weight'), [w ? '修改' : '記錄', () => weightSheet(day)]),
    tile('睡眠', 'moon', sleep ? (sleep.hours != null ? `${n1(sleep.hours)} 小時` : '只填品質') : null, slept ?? (!sleep ? '前一晚睡多久' : sleep.quality != null ? `品質 ${sleep.quality} 級` : null), logs('sleep'), [sleep ? '修改' : '記錄', () => sleepSheet(day)]),
    tile('飲食', 'food', eat, known ? `大卡，共 ${i.meals} 餐` + (i.unknown ? `，${i.unknown} 餐沒估` : '') : i.meals ? null : '寫吃了什麼就好', logs('food'), [i.meals ? '再記一餐' : '記錄', () => mealSheet(null, day)], known && plan.kcal ? (i.low + i.high) / 2 / plan.kcal : null),
    fastTile(day, now, plan))
}
const lastWeight = day => { const x = B.latest(db.weights, day); return x ? `上次 ${kg(x.kg)}，${C.short(x.day)}` : '早上量最準' }
function careTile(day, now) {
  if (now) {
    const all = ['morning', 'evening'].flatMap(k => routine[k].map(i => [k, i])), n = all.filter(([k, i]) => isDone(k, i)).length
    return tile('保養', 'leaf', n ? `${n} 步，共 ${all.length} 步` : '還沒開始', C.MODE[routine.mode], () => goTab(CARE), [n === all.length ? '看步驟' : '去保養', () => goTab(CARE)])
  }
  const n = db.completions.filter(c => c.day === day).length
  return tile('保養', 'leaf', n ? `完成 ${n} 步` : '沒有打卡', null, logs('all'))
}
function fastTile(day, now, plan) {
  if (plan.state === 'missing' || plan.state === 'ask') return tile('168 斷食', 'clock', '還沒設定', '先填身高和目標', logs('fast'), ['設定', bodySheet])
  const past = R.valueOn(db, 'fastMinutes', day, local), long = past.length ? Math.max(...past) : null, value = long ? hm(long) : null
  if (!now || !B.canFast(plan)) return tile('168 斷食', 'clock', value ?? '沒有紀錄', value && '這天開始吃之前', logs('fast'))
  const s = B.fastState(db.fasts, Date.now()), spent = hm(Math.max(0, s.hours ?? 0) * 60)
  if (s.mode === 'fasting') return tile('168 斷食', 'clock', spent, s.tooLong ? '超過 18 小時，該吃了' : s.done ? '滿 16 小時，可以吃了' : `${clock(s.until)} 可以吃`, logs('fast'), ['開始吃', eatNow], s.hours / B.LIMIT.fastHours)
  return tile('168 斷食', 'clock', s.mode === 'eating' ? '可以吃' : null, s.mode === 'eating' ? `到${clock(s.until)}` : '吃完最後一餐時按', logs('fast'), ['吃完了', stopNow])
}
const stopNow = () => { if (change(d => A.endEating(d, Date.now())) !== false) toast('開始算斷食') }
function eatNow() { const s = B.fastState(db.fasts, Date.now()), full = s.done && !s.tooLong; if (change(d => A.startEating(d, Date.now())) === false) return; toast('已記下開始吃的時間'); if (full) celebrate() }

function homePage() {
  const day = dayNow(), now = day === today()
  return ['總覽', null, now && [careCard(routine.safety), openReactions()], dayNav(day), tiles(day), changeCard(day), now && [adviceDue(), tipCard(), backupCard()]]
}
/** 總覽只放有差別的，完整的在「報告」。 */
function changeCard(day) {
  const list = makeReport(1, day).filter(r => r.delta != null), diff = list.filter(r => r.status !== '接近')
  return card(head(`和${dayName(C.addDays(day, -1))}比`, link('看報告', () => { view.span = 1; goTab(REPORT) })), !list.length ? note('兩天都有填同一項，這裡就會列出差別。') : !diff.length ? note(`比了 ${list.length} 項，都差不多。`) : diff.slice(0, 4).map(compareRow), diff.length > 4 && note(`另外還有 ${diff.length - 4} 項有差別。`))
}
/** 最近一次整理的建議。同一天有每週和每月兩份時，重複的只留一項。 */
function latestAdvice() {
  const day = db.analyses.at(-1)?.day, seen = new Set()
  return db.analyses.filter(a => a.day === day).reverse().flatMap(a => a.recommendations.map(r => [a, r])).filter(([, r]) => !seen.has(r.title) && seen.add(r.title))
}
const pendings = () => latestAdvice().filter(([, r]) => r.status === 'pending')
const adviceDue = () => { const n = pendings().length; return n ? tint('sage', rowLink(`有 ${n} 項建議等你決定`, () => { view.span = 7; goTab(REPORT) })) : null }

// ---------- 保養 ----------
const MODE_ICON = { acidNight: 'moon', treat: 'moon', soothe: 'drop', stop: 'alert', repair: 'leaf', stable: 'leaf' }
function carePage() {
  const order = nowSlot() === 'morning' ? ['morning', 'evening'] : ['evening', 'morning'], log = R.filled(snap.today)
  return ['保養', C.display(today()), careCard(routine.safety), openReactions(), !log && btn('回報今天的膚況', () => logSheet(today())), modeCard(routine, order[0] === 'morning'), settleCard(), order.map(k => h('div', { id: k }, slotCard(k))), todo(), skipped(routine), card(rowLink('我的保養標準', () => go('guide'), null, '不同膚況各要用什麼')), savedLine()]
}
function careCard(r) {
  if (r.care === C.CARE.none) return null
  const hard = r.care >= C.CARE.urgent
  return tint(hard ? 'danger' : 'warm', h('div', { class: 'head ' + (hard ? 'danger-ink' : 'warm-ink') }, h('h2', {}, r.care === C.CARE.emergency ? '立刻就醫' : hard ? '今天就醫' : '建議看皮膚科'), icon('alert')), para(r.careMessage),
    r.care === C.CARE.emergency && h('a', { class: 'btn', href: 'tel:119' }, '撥打 119'),
    hard && btn('狀況已經解除', async () => { if (await confirmBox('已經看過醫師，或症狀都消失了嗎？', '解除後 7 天內先修護，14 天內不安排酸類。', '已經解除')) change(A.clearAlarms) }, 'quiet'))
}
/** 沒有恢復的不良反應會一直維持修護模式，所以在這裡就能解除。 */
function openReactions() {
  const list = snap.reactions.filter(x => x.resolvedOn == null)
  return list.length ? tint('warm', head('還沒恢復的不良反應'), list.map(reactionRow)) : null
}
const reactionRow = x => h('div', { class: 'row' }, h('div', { class: 'grow' }, para(`${C.short(x.day)} ${snap.product(x.productID)?.name ?? '已刪除的產品'}`), note(`${x.symptoms.join('、')}，${x.severity} 級` + (x.resolvedOn ? `，${C.short(x.resolvedOn)} 恢復` : ''))), x.resolvedOn == null && link('已恢復', () => change(d => A.resolveReaction(d, today(), x.id))))
const modeCard = (r, jump) => tint(r.mode === 'stop' ? 'danger' : 'sage', h('div', { class: 'row' }, icon(MODE_ICON[r.mode], 'icon lead'), h('h2', { class: 'grow' }, r.level === 'unknown' ? '今天先做基本保養' : `今天${C.MODE[r.mode]}`)), r.reasons.map(t => h('p', { class: 'text small' }, spaced(t))), jump && link('看晚間步驟', () => document.getElementById('evening')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })))
/** 還沒補齊、會影響安排的資料。 */
function todo() {
  const holder = c => !snap.hasUsable(c, snap.steps) && db.products.find(p => p.category === c && p.isPlaceholder && snap.steps.some(x => x.productIDs.includes(p.id))), items = []
  const wash = holder('cleanser'), sun = holder('sunscreen')
  if (wash && !snap.products.some(p => snap.isWash(p) && slotsOf(p).length)) items.push(['你在用的潔膚產品', () => productSheet(wash)])
  if (sun) items.push(['你在用的防曬', () => productSheet(sun)])
  if (snap.profile.pregnancyRelated == null) items.push(['懷孕和處方狀況', () => go('profile')])
  return items.length ? card(head('還要補的資料'), items.map(([t, f]) => rowLink(t, f)), note('補齊之前，酸類不會排進來。')) : null
}
const rowLink = (t, f, lead, sub) => h('button', { class: 'row', onclick: f }, lead, h('span', { class: 'grow' }, t, sub && h('span', { class: 'note', style: { display: 'block' } }, sub)), icon('next'))
const isDone = (slot, i) => db.completions.some(c => c.id === `${snap.day}-${slot}-${i.id}`)
const cheer = slot => { if (routine[slot].length && routine[slot].every(i => isDone(slot, i))) celebrate() }
/** 調整順序的畫面。移了就存，之後每天都照這個順序。 */
function orderCard(slot) {
  const items = C.orderList(snap, slot), mid = items.filter(i => !C.pinned(i)), done = () => { view.open.delete(`o-${slot}`); render() }
  const mover = (i, t, by, off) => h('button', { class: 'chip', type: 'button', disabled: off, 'aria-label': `${t}，${i.name}`, onclick: () => change(d => A.moveStep(d, today(), slot, i.id, by)) }, t)
  return card(h('div', { class: 'head' }, h('h2', {}, `${C.SLOT[slot]}的順序`)), note('移好就會自動存，之後每天都照這個順序。'), mid.length < 2 && note('現在只有一項能移。\n多加一項保養品後，就能排先後。'),
    items.map((i, n) => h('div', { class: 'move' }, h('span', { class: 'num' }, String(n + 1)), h('span', { class: 'grow' }, i.name, i.later && h('span', { class: 'note' }, '輪到的那天才用'), C.pinned(i) && h('span', { class: 'note' }, C.pinned(i) === 'first' ? '洗臉固定在第一步' : '防曬固定在最後一步')), !C.pinned(i) && [mover(i, '上移', -1, i === mid[0]), mover(i, '下移', 1, i === mid.at(-1))])),
    btn('完成', done), db.settings.order?.[slot]?.length > 0 && btn('恢復建議順序', () => change(d => A.resetOrder(d, slot)), 'quiet'))
}
function slotCard(slot) {
  if (view.open.has(`o-${slot}`)) return orderCard(slot)
  const items = routine[slot], done = items.filter(i => isDone(slot, i)).length, left = items.filter(i => !i.manual && !isDone(slot, i)).length
  const all = items.length > 0 && done === items.length && !view.open.has(`s-${slot}`)
  return card(h('div', { class: 'row' }, icon(slot === 'morning' ? 'sun' : 'moon', 'icon lead'), h('h2', { class: 'grow' }, C.SLOT[slot]), h('span', { class: 'note' }, `${done} 項，共 ${items.length} 項`)),
    h('div', { class: 'dots', 'aria-hidden': 'true' }, items.map((_, i) => h('i', { class: i < done ? 'on' : '' }))),
    all ? link('都完成了，看步驟', () => { view.open.add(`s-${slot}`); render() }) : items.map((i, n) => { const on = isDone(slot, i); return h('div', { class: 'step' }, h('span', { class: 'num' }, String(n + 1)), thumb(snap.product(i.productID) ?? i), h('div', { class: 'grow' }, h('p', { class: 'text bold' }, i.name + (i.optional ? '（可省略）' : '')), note(i.instruction), i.optional && !i.picked && link('拿掉', () => takeOut(slot, i))), h('button', { class: 'tick' + (on ? ' on' : '') + (view.pop === `${slot}${i.id}` ? ' pop' : ''), 'aria-pressed': String(on), 'aria-label': `${on ? '取消打卡' : '打卡'}，${i.name}`, onclick: () => { view.pop = on ? null : `${slot}${i.id}`; change(d => A.toggleStep(d, today(), slot, i)); view.pop = null; if (!on) cheer(slot) } }, h('i', {}, on && icon('check')))) }),
    !all && extras(slot, items).map(p => h('div', { class: 'step' }, thumb(p), h('div', { class: 'grow' }, h('p', { class: 'text bold' }, p.name), h('p', { class: 'note' + (snap.isStrong(p) ? ' warm' : '') }, snap.isStrong(p) ? '今天另外用的，含酸類或刺激性成分' : '今天另外用的'), tooLong(p)), h('button', { class: 'tick on', 'aria-pressed': 'true', 'aria-label': `取消打卡，${p.name}`, onclick: () => change(d => A.toggleExtra(d, today(), slot, p.id)) }, h('i', {}, icon('check'))))),
    left > 1 && btn('全部完成', () => { change(d => A.completeAll(d, today(), slot)); cheer(slot) }),
    !all && routine.mode !== 'stop' && btn('加入保養品', () => pickProduct(slot), 'quiet'),
    routine.mode !== 'stop' && btn('調整順序', () => { view.open.add(`o-${slot}`); render() }, 'quiet'))
}
/** 今天這一段另外用、不在步驟裡的產品。 */
const extras = (slot, items) => snap.usages.filter(u => u.day === snap.day && u.slot === slot && !items.some(i => i.productID === u.productID)).map(u => snap.product(u.productID)).filter(Boolean)
const inSlot = (slot, p) => routine[slot].some(i => i.productID === p.id) || extras(slot, routine[slot]).some(x => x.id === p.id)
const bad = p => ['adverse', 'finished', 'expired'].includes(statusOf(p))
/** 每天的早晨或晚間現在有用到的時段。 */
const slotsOf = p => Object.keys(C.SLOT).filter(k => C.usedIn(snap, k, p))
const slotNames = list => list.map(k => C.SLOT[k].slice(0, 2)).join('、')
const nowSlot = () => (new Date().getHours() < 15 ? 'morning' : 'evening')
/** 連續用了幾天，今天沒用就從昨天算。 */
function streak(p) {
  const days = new Set(snap.usages.filter(u => u.productID === p.id).map(u => u.day))
  let n = 0, d = days.has(snap.day) ? snap.day : C.addDays(snap.day, -1)
  while (days.has(d)) { n++; d = C.addDays(d, -1) }
  return n
}
const tooLong = p => p.stopAfterDays && streak(p) >= p.stopAfterDays && h('p', { class: 'note warm' }, `已經連續用 ${streak(p)} 天。\n沒有好轉就先停用，帶仿單問醫師或藥師。`)
async function pickProduct(slot) {
  const all = snap.products.filter(p => !generic(p) && !bad(p) && !inSlot(slot, p)), daily = all.filter(p => !snap.isStrong(p) && !C.isOccasional(p)), once = all.filter(p => !daily.includes(p))
  let chosen = null
  const row = end => p => rowLink(p.name, () => { chosen = p; end(true) }, thumb(p), C.CATEGORY[p.category] + (p.ingredientsConfirmed ? '' : '，要先確認成分'))
  await sheet(`加到${C.SLOT[slot]}`, '選一項你有的保養品', (_, end) => [
    daily.length && card(head('每天用'), daily.map(row(end))), once.length && card(head('只記今天用了'), once.map(row(end))),
    !all.length && card(note('你的保養品都已經在這裡了。')), btn('新增保養品', () => { chosen = 'new'; end(true) }, 'quiet')])
  return chosen === 'new' ? productSheet(null, [slot]) : chosen ? place(chosen, [slot]) : false
}
/** 把產品加進每天的保養。缺什麼資料就當場問，不能每天用的只記今天。 */
async function place(p, slots, today_ = true) {
  if (slots.length && slots.every(k => inSlot(k, p))) { await say(`${p.name}已經在${slots.map(k => C.SLOT[k]).join('和')}裡。`); return false }
  if (snap.isStrong(p) || C.isOccasional(p)) return useToday(p, slots[0] ?? nowSlot())
  return p.ingredientsConfirmed ? dailySheet(p, [...new Set([...slotsOf(p), ...slots])], today_ && slots[0]) : productSheet(p, slots)
}
/** 需要時才用的，記下今天用了。 */
async function useToday(p, slot) {
  // 晚上可以先指定，排進步驟後再打卡。
  if (slot === 'evening' && C.isOccasional({ ...p, category: snap.isExfoliating(p) ? 'mask' : p.category }) && !routine.evening.some(i => i.productID === p.id)) {
    const no = C.tonight(snap, p.id), pick = await modal(p.name, no ? `今晚還不能排進步驟。\n原因是${no}。\n已經用了就記下來，之後會避開。` : '要排進今晚的步驟，還是已經用過了？\n排進去後，會換掉今晚原本加的那一項。', [['取消', null, 'quiet'], ['已經用了', 'used', no ? '' : 'quiet'], !no && ['排進今晚', 'plan']].filter(Boolean))
    if (!pick) return false
    if (pick === 'plan') { if (change(d => A.wantTonight(d, today(), p.id)) === false) return false; toast('已排進今晚'); return true }
    if (change(d => A.toggleExtra(d, today(), slot, p.id)) === false) return false
    toast('已記下今天用了')
    return true
  }
  const why = snap.isStrong(p) ? '這項有刺激性，今天沒有排它。\n還沒用的話，請照今天的安排就好。\n已經用了就記下來，之後會避開。' : !p.ingredientsConfirmed ? '成分還沒確認，皮膚不穩時先不要用。' : C.usabilityIssues(p, snap)[0]
  if (why && await modal(p.name, why, [['取消', null, 'quiet'], ['今天用了', true]]) !== true) return false
  if (change(d => A.toggleExtra(d, today(), slot, p.id)) === false) return false
  toast('已記下今天用了')
  return true
}
const dropToday = p => change(d => { for (const u of d.usages.filter(u => u.day === today() && u.productID === p.id)) A.toggleExtra(d, today(), u.slot, p.id) })
/** 表單共用的兩題。 */
const fineCard = (f, draw) => card(head('以前用過嗎'), flow(chip('用過，沒有不適', f.fine === true, () => { f.fine = true; draw() }), chip('還沒用過', f.fine === false, () => { f.fine = false; draw() })), f.fine === false && note(`會先安排 ${C.RULE.patchTestDays} 天局部測試，沒有不適再每天用。`))
function whenCard(category, f, draw) {
  if (category === 'sunscreen') { f.slots = ['morning']; return card(head('什麼時候用'), note('防曬固定排在早上最後一步。')) }
  return card(head('什麼時候用'), flow(Object.keys(C.SLOT).map(k => chip(C.SLOT[k], f.slots.includes(k), () => { f.slots = f.slots.includes(k) ? f.slots.filter(x => x !== k) : [...f.slots, k]; draw() }))), note(['cleanser', 'moisturizer'].includes(category) ? `會取代目前的${C.CATEGORY[category]}。` : '可以兩個都選。\n皮膚刺激或用酸的那天，會先省略這一項。'))
}
/** 加完之後說清楚排在哪裡，今天沒出現時也說原因。 */
function told(id, why) {
  const p = snap.product(id), slots = p ? slotsOf(p) : []
  if (why) say(`${p.name}已經存到清單，但還沒排進每天的保養。\n原因是${why}。`, '已儲存')
  else if (slots.length && !slots.some(k => routine[k].some(i => i.productID === id))) say(`已加到${slots.map(k => C.SLOT[k]).join('和')}。\n今天先不用，原因是：${routine.skipped.find(x => x.productID === id)?.reason ?? '今天要減少刺激'}。`, '已加入')
  else toast(slots.length ? `已排在${slotNames(slots)}` : '已儲存')
}
/** 一次只測一種，前一項還沒測完就先排隊。 */
function beginTest(p) {
  let why
  if (change(d => { why = A.startTest(d, today(), p.id) }) === false) return
  say(`${why}。` + (snap.product(p.id).status === 'patchTest' ? '\n擦在手肘內側或下顎，每天同一處。\n沒有發紅、發癢或腫起，再到「保養品」加進來。' : ''))
}
function dailySheet(p, slots, once) {
  const f = { fine: p.toleranceConfirmed ? true : null, slots }, asked = !p.toleranceConfirmed
  return sheet(p.name, '排進每天的保養', (draw, end) => [asked && fineCard(f, draw), f.fine !== false && whenCard(p.category, f, draw), once && btn('只記今天用了', () => { if (change(d => A.toggleExtra(d, today(), once, p.id)) !== false) toast('已記下今天用了'); end(true) }, 'quiet')], () => {
    const day = today()
    if (f.fine == null) throw new Error('請選以前有沒有用過。')
if (f.fine === false) { if (p.status !== 'patchTest') beginTest(p); return }
    if (!f.slots.length && !snap.steps.some(st => st.productIDs[0] === p.id)) throw new Error('請選早晨或晚間。')
    const run = d => A.setSlots(d, day, p.id, f.slots, asked)
    run(structuredClone(db))
    change(run)
    told(p.id)
  })
}
async function takeOut(slot, i) {
  if (await confirmBox(`從${C.SLOT[slot]}拿掉？`, `${i.name}之後不會再出現在${C.SLOT[slot]}。\n到「歷史策略」可以撤回。`, '拿掉')) change(d => A.removeFromSlot(d, today(), slot, i.productID))
}
/** 今天沒用到的每一項都說原因，收起來不佔位置。 */
function skipped(r) {
  const seen = new Set(), list = r.skipped.filter(x => !seen.has(x.name) && seen.add(x.name))
  return list.length ? card(more(`今天不用的 ${list.length} 項和原因`, ...keep('skipped'), list.map(x => x.productID ? rowLink(x.name, () => go('product', x.productID), null, spaced(x.reason)) : h('div', {}, para(x.name), note(x.reason))))) : null
}
/** 保養品只要確認一次，之後每天自動挑。 */
function settleCard() {
  const n = A.unsettled(snap).length
  return n ? tint('warm', head('先確認一次'), para(`有 ${n} 項還不知道你用了有沒有不適，所以沒有排進來。`), btn('確認保養品', settleSheet), note('可以分次填，沒填的先不排。')) : null
}
const ANSWER = { fine: '用過，沒有不適', new: '還沒用過', stop: '沒在用' }
function settleSheet() {
  const list = A.unsettled(snap), f = {}
  return sheet('確認保養品', '先填知道的，其他的之後再填', draw => [
    tint('', para('選「用過，沒有不適」就會加入輪替。'), note('酸類只在膚況平穩的晚上排，一晚只用一種，一週最多一次。\n還沒用過的，先在小範圍測試 7 天，一次只測一種。')),
    snap.profile.pregnancyRelated == null && card(yesNo('懷孕、備孕或哺乳', f.pregnant, v => { f.pregnant = v; draw() }), note('只留在手機裡，用來判斷能不能擦酸。')),
    list.map(p => card(h('div', { class: 'row' }, thumb(p), h('span', { class: 'grow' }, p.name, h('span', { class: 'note', style: { display: 'block' } }, C.CATEGORY[p.category]))), flow(Object.entries(ANSWER).map(([k, t]) => chip(t, f[p.id] === k, () => { f[p.id] = k; draw() }, `${t}，${p.name}`)))))],
  () => {
    if (!list.some(p => f[p.id]) && f.pregnant == null) throw new Error('請至少選一項。')
    const wait = []
    if (change(d => { if (f.pregnant != null) d.profile.pregnancyRelated = f.pregnant; for (const p of list) if (f[p.id]) { const why = A.settle(d, today(), p.id, f[p.id]); if (why) wait.push(`${p.name}：${why}`) } }) === false) return false
    if (wait.length) say(`已儲存。\n這幾項還要等一下：\n${wait.join('\n')}`); else toast('已儲存，會開始自動挑')
  })
}
/** 酸類和杜鵑花酸加入輪替前，說清楚怎麼排。 */
async function joinPool(p) {
  if (snap.isAzelaic(p)) {
    const o = { asked: p.asked === true, withWash: p.withWash === true, nightly: p.nightly === true }
    return sheet('杜鵑花酸的用法', p.name, draw => [
      tint('warm', para('高濃度的杜鵑花酸在台灣是處方藥，請先問醫師或藥師。'), note('對藥膏裡任何成分過敏的人不能用。')),
      card(toggle('問過了，我可以用', o.asked, v => { o.asked = v; draw() })),
      o.asked && card(head('他們有沒有說可以'), toggle('和含水楊酸的潔面同一晚用', o.withWash, v => { o.withWash = v; draw() }), note(o.withWash ? '擦藥那晚照常用含酸潔面。' : '擦藥那晚，洗臉改用無酸的。'), toggle('適應後每晚擦', o.nightly, v => { o.nightly = v; draw() }), note(o.nightly ? '前兩週隔一天擦，沒有不適再每晚擦。' : '固定隔一天擦一次。'))],
    () => {
      if (!o.asked) throw new Error('要先問過醫師或藥師，才能加入。')
      let why
      if (change(d => { const x = d.products.find(y => y.id === p.id); x.toleranceConfirmed = true; x.settled = true; why = A.allowAzelaic(d, today(), p.id, o) }) === false) return false
      why ? say(`還不能加入。\n原因是${why}。`) : toast('已儲存')
    })
  }
  if (!await confirmBox(`要把${p.name}加入輪替嗎？`, '只在膚況平穩的晚上排，一週最多一次，不和其他酸類同一晚。\n可能會乾燥、脫皮或刺痛，白天也更容易曬傷。', '用過沒有不適，加入')) return
  let why
  if (change(d => { why = A.settle(d, today(), p.id, 'fine') }) !== false) why ? say(`還不能加入。\n原因是${why}。`) : toast('已加入輪替')
}
const inPool = p => p.status === 'active' && !C.usabilityIssues(p, snap).length && (snap.isAzelaic(p) ? p.asked === true : !snap.isExfoliating(p) || snap.plan.acid?.userConfirmed === true)

const kcal = v => (Math.round(v / 10) * 10).toLocaleString('en-US')
const about = v => (Math.round(v / 50) * 50).toLocaleString('en-US')
const estimating = new Set()
/** 打開 App 時，把這兩天沒估到的補起來。 */
function catchUp() {
  if (!aiOn() || db.settings.ai.meals !== true) return
  for (const m of db.diets.filter(x => x.title && x.kcalHigh == null && C.daysSince(today(), x.day) <= 1).slice(-3)) estimate(m.id, false, true)
}
/** 第一次估熱量前先問過，只送餐點文字。 */
async function estimate(id, asked, quiet) {
  if (!aiOn() || estimating.has(id) || B.bodyPlan(db, today()).hideKcal) return
  if (db.settings.ai.meals == null || (asked && !db.settings.ai.meals)) {
    const ok = await confirmBox('要讓 AI 估熱量嗎？', '只會送出你打的餐點文字，不送體重、身高和照片。\n免費版的內容，Google 會用來改進產品，也可能有人工審閱。', '同意')
    change(d => { d.settings.ai.meals = !!ok })
  }
  const m = db.diets.find(x => x.id === id)
  if (!db.settings.ai.meals || !m) return
  estimating.add(id)
  render()
  try { const r = await G.estimate(aiKey(), m.title); change(d => { A.setMealKcal(d, id, m.title, r); d.copies = [...d.copies, { day: today(), text: `餐點：${m.title}` }].slice(-50) }) } catch (e) { if (!quiet) say(e.message) }
  estimating.delete(id)
  render()
}
function backupCard() {
  const from = db.settings.lastBackup ?? snap.profile.startDay, n = C.daysSince(today(), from)
  if (n < 14 || db.logs.length < 5) return null
  return tint('warm', head('該備份了'), para(db.settings.lastBackup ? `上次備份是 ${C.short(db.settings.lastBackup)}。` : '你還沒有備份過。'), note('刪掉圖示或手機壞掉時，只有備份檔能救回紀錄。'), btn('備份', backup))
}

// ---------- 填寫膚況 ----------
function logSheet(day) {
  const old = db.logs.find(l => l.day === day), log = structuredClone(old ?? A.emptyLog(day)), life = structuredClone(db.lifestyles.find(x => x.day === day) ?? { day })
  const prev = db.logs.filter(l => l.day < day && R.filled(l)).sort((a, b) => (a.day < b.day ? 1 : -1))[0], before = routine.mode
  return sheet('膚況', C.display(day), (draw, end) => {
    const set = (o, k) => v => { o[k] = v; draw() }, lv = (t, k, o = log) => level(t, o[k], set(o, k))
    const many = (k, names) => flow(Object.entries(names).map(([id, t]) => chip(t, log[k].includes(id), () => { log[k] = log[k].includes(id) ? log[k].filter(x => x !== id) : [...log[k], id]; draw() })))
    return [
      // 只帶程度，不帶痘痘數量、傷口、療程和就醫警訊，避免照抄。
      prev && btn(`帶入 ${C.short(prev.day)} 的程度`, () => { for (const k of ['dryness', 'redness', 'sting', 'itch', 'oiliness', 'texture', 'marks']) log[k] = prev[k]; draw() }, 'quiet'),
      card(lv('乾燥', 'dryness'), lv('泛紅', 'redness'), lv('刺痛', 'sting'), lv('搔癢', 'itch'), yesNo('傷口', log.wound, set(log, 'wound')), yesNo('脫皮', log.peeling, set(log, 'peeling')), yesNo('做過美容或療程', log.procedure, set(log, 'procedure')),
        log.procedure && field('療程名稱', log.procedureNote, v => { log.procedureNote = v }), note('0 是完全沒有，5 是最嚴重。\n這七項決定今天的保養模式，沒有填的不會當成零。')),
      card(stepper('新生痘痘', log.newAcne, set(log, 'newAcne')), stepper('紅腫痘痘', log.inflamedAcne, set(log, 'inflamedAcne')), (log.newAcne > 0 || log.inflamedAcne > 0 || log.areas.length > 0) && [note('長在哪裡'), many('areas', C.AREA)]),
      tint(log.alarms.length ? 'danger' : '', head('需要就醫的狀況'), note('沒有就不用選。'), many('alarms', C.ALARM)),
      card(more('更多，可以不填', ...keep('moreskin'), lv('出油', 'oiliness'), lv('顆粒感', 'texture'), lv('痘印', 'marks'), note('痘痘類型'), many('types', C.ACNE), lv('壓力', 'stress', life), stepper('運動', life.exerciseMinutes, set(life, 'exerciseMinutes'), { unit: '分鐘', step: 10, max: 240 }), snap.profile.trackCycle && yesNo('生理期', life.period, set(life, 'period')), field('備註', log.note, v => { log.note = v }, { rows: 2 }))),
      R.filled(old) && dropBtn(`${C.short(day)} 的膚況`, end, d => A.remove(d, 'logs', x => x.day === day)),
    ]
  }, () => {
    const run = d => A.saveLog(d, log, life)
    run(structuredClone(db))
    change(run)
    if (routine.mode !== before && routine.mode === 'repair') say('今天先修護。\n原因寫在「保養」最上面。')
    else toast('已儲存')
  })
}
/** 記一餐。日期看得到也能改，不會自己猜。 */
function mealSheet(old, day = today()) {
  const m = old ? { ...old, at: old.at ?? '12:00' } : { id: C.newID(), title: '', day, at: hhmm(Date.now()), last: false }, hide = B.bodyPlan(db, today()).hideKcal
  const often = [...new Set(db.diets.filter(x => x.title).reverse().map(x => x.title))].slice(0, 6)
  let img = null
  return sheet(old ? '修改餐點' : '記錄餐點', aiOn() && !hide ? '寫吃了什麼就好，熱量會自動估' : '寫吃了什麼就好', (draw, end) => [
    card(field('吃了什麼', m.title, v => { m.title = v }, { rows: 3, hint: '例如：滷肉飯一碗、燙青菜、無糖綠茶' }), !old && often.length > 0 && [note('最近吃過的'), h('div', { class: 'scroll' }, often.map(t => chip(t.length > 14 ? `${t.slice(0, 14)}…` : t, false, () => { m.title = t; draw() }, t)))]),
    card(pair(field('哪一天', m.day, v => { m.day = v; draw() }, { type: 'date', max: today() }), field('幾點', m.at, v => { m.at = v }, { type: 'time' })),
      !old && C.daysSince(today(), m.day) <= 1 && [toggle('這是那天的最後一餐', m.last, v => { m.last = v }), note(B.canFast(B.bodyPlan(db, today())) ? '打開就開始算斷食，也代表那天都記完了。' : '打開代表那天都記完了。')]),
    old?.kcalHigh != null && !hide && card(head('AI 估的熱量'), para(`${kcal(old.kcalLow)} 到 ${kcal(old.kcalHigh)} 大卡，蛋白質約 ${old.proteinG} 克。`), old.assume && note(`假設：${old.assume}`), note('份量不對的話，改上面的文字，存檔後會重新估。')),
    card(img ? h('img', { src: URL.createObjectURL(new Blob([img.thumb])), alt: '餐點照片', class: 'meal' }) : m.photoFile && photo(m.photoFile, { class: 'meal', alt: '餐點照片' }), btn(img || m.photoFile ? '換一張照片' : '加照片', async () => { img = await pickImage() ?? img; draw() }, 'quiet'), note('可以不加。\n照片只存在手機，不會送給 AI。')),
    old && dropBtn(old.title, end, d => A.remove(d, 'diets', x => x.id === old.id), old.photoFile && { remove: [old.photoFile, small(old.photoFile)] })],
  () => {
    const name = img && `${C.newID()}.jpg`, run = d => A.saveMeal(d, { ...m, photoFile: name || m.photoFile }, Date.now())
    run(structuredClone(db))
    change(run, img && files(name, img, old?.photoFile))
    toast(m.day === today() ? '已儲存' : `已存到 ${C.short(m.day)}`)
    if (db.diets.find(x => x.id === m.id)?.kcalHigh == null) estimate(m.id)
  })
}

// ---------- 女神新知 ----------
const tipAt = day => { const n = tips.length; return n ? tips[((C.daysSince(day, snap.profile.startDay) % n) + n) % n] : null }
const tipBody = t => [h('p', { class: 'tip-title' }, t.title), para(t.text), h('a', { class: 'link small', href: t.url, target: '_blank', rel: 'noopener noreferrer' }, `來源：${t.publisher}`)]
function tipCard() {
  const day = today(), t = tipAt(day), on = db.tipDone.some(x => x.day === day)
  if (!t) return null
  return h('section', { class: 'card tip' }, head('女神新知', tag(t.topic, 'on-card')), tipBody(t), h('div', { class: 'row try' }, h('div', { class: 'grow' }, h('p', { class: 'small bold' }, '今天試試'), para(t.try)), h('button', { class: 'tick' + (on ? ' on' : '') + (view.pop === 'tip' ? ' pop' : ''), 'aria-pressed': String(on), 'aria-label': on ? '取消做到了' : '做到了', onclick: () => { view.pop = on ? null : 'tip'; change(d => A.toggleDay(d, 'tipDone', { day, id: t.id })); view.pop = null } }, h('i', {}, on && icon('check')))))
}
function tipsPage() {
  const n = Math.min(tips.length, Math.max(0, C.daysSince(today(), snap.profile.startDay)) + 1)
  return ['女神新知', `看過 ${n} 則，做到 ${db.tipDone.length} 次`, ...Array.from({ length: n }, (_, i) => C.addDays(today(), -i)).map(day => { const t = tipAt(day); return card(head(C.short(day), db.tipDone.some(x => x.day === day) && tag('做到了'), tag(t.topic, 'plain')), tipBody(t)) }), sources.length > 0 && card(rowLink('保養規則的參考來源', () => go('sources')))]
}

// ---------- 體態 ----------
const pad2 = n => String(n).padStart(2, '0')
const hhmm = ms => { const d = new Date(ms); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}` }
const localInput = ms => `${C.localDay(new Date(ms))}T${hhmm(ms)}`
/** 不是今天的時間要寫出是哪一天。 */
const clock = ms => { const n = C.daysSince(C.localDay(new Date(ms)), today()); return (n === 0 ? '今天 ' : n === 1 ? '明天 ' : n === -1 ? '昨天 ' : `${C.short(C.localDay(new Date(ms)))} `) + hhmm(ms) }
const longDay = d => d.split('-').map(Number).join(' ').replace(/(\d+) (\d+) (\d+)/, '$1 年 $2 月 $3 日')
const kg = v => `${v.toFixed(1)} 公斤`
function goalCard(p) {
  const edit = (t = '修改目標', cls = 'quiet') => btn(t, bodySheet, cls)
  switch (p.state) {
    case 'missing': return card(head('設定你的目標'), note('填身高、體重和目標，就會算出每天該吃多少，也能開始記 168。\n只想量體重的話，可以不填。'), edit('開始設定', ''))
    case 'ask': return card(head('還差幾題健康問題'), note('答完才會給熱量和 168，避免對身體不好。'), edit('繼續填', ''))
    case 'record': return tint('warm', head('先只做紀錄'), para(`${p.why}。\n這裡不會排減重和斷食，紀錄可以照常用。`), edit('修改資料'))
    case 'underweight': return tint('warm', head('現在低於健康範圍'), para(`以你的身高，健康範圍最低是 ${kg(p.minKG)}。\n先不要減重，也不要斷食。\n建議請醫師或營養師看看營養夠不夠。`), edit('修改資料'))
    case 'paused': return tint('warm', head('先正常吃'), para(`${p.why}。\n先吃到約 ${about(p.kcal)} 大卡，也暫停斷食。`), edit())
    case 'tooLow': return tint('warm', head(`目標 ${kg(p.target)}太低了`), para(`以你的身高，健康範圍最低是 ${kg(p.minKG)}。\n再低對身體的負擔會變大，所以不會幫你排。\n目前先維持體重，一天約吃 ${about(p.kcal)} 大卡。`), edit('修改目標', ''))
    case 'maintain': return tint('sage', head('維持就好'), para(p.noGap ? `你的身體一天就需要約 ${about(p.kcal)} 大卡，再少吃會不夠用。\n想調整體態，先從走路和肌力訓練開始。` : `你已經到目標了，一天約吃 ${about(p.kcal)} 大卡。`), edit())
  }
  const first = [...db.weights].sort((a, b) => (a.day < b.day ? -1 : 1))[0].kg, whole = first - p.target, part = whole > 0 ? (first - p.kg) / whole : 0
  return tint('sage', head('目標'), h('div', { class: 'trio' }, info('現在', kg(p.kg)), info('目標', kg(p.target)), info('每天吃約', `${about(p.kcal)} 大卡`)), meter(part, `已經完成 ${Math.max(0, Math.round(part * 100))}%`),
    para(p.verdict === 'tooFast' ? `${C.short(p.deadline)} 前到不了，硬趕會傷身體。\n用安全的速度，大約 ${longDay(p.date)}會到。\n到 ${C.short(p.deadline)} 估計少 ${kg(p.byDeadline)}。` : `照這個速度，大約 ${longDay(p.date)}會到。`),
    note(`${p.gentle ? '你的體重已經在健康範圍，所以排得比較慢。\n' : ''}每週約少 ${p.weeklyKG.toFixed(2)} 公斤，會跟著你的體重重新算。`), edit())
}
function bodySheet() {
  const day = today(), b = db.profile.body ?? {}, now = B.latest(db.weights, day)?.kg
  const f = { sex: b.sex ?? 'female', birthYear: b.birthYear ?? '', heightCM: b.heightCM ?? '', weightKG: now ?? '', oldKG: now ?? '', targetKG: b.targetKG ?? '', activity: String(b.activity ?? '1.2'), deadline: b.deadline ?? B.plusMonths(day, 2), checks: { ...b.checks }, pregnancyRelated: db.profile.pregnancyRelated ?? null }
  const num = (t, k, hint) => field(t, f[k], v => { f[k] = v }, { mode: 'decimal', hint })
  return sheet('設定目標', '只存在這支手機，不會送給 AI', draw => [
    card(pair(num('身高，公分', 'heightCM'), num('現在體重，公斤', 'weightKG')), pair(num('目標體重，公斤', 'targetKG'), field('希望達成的日期', f.deadline, v => { f.deadline = v }, { type: 'date' })), pair(num('出生年', 'birthYear', '例如 1990'), select('性別', f.sex, { female: '女性', male: '男性' }, v => { f.sex = v })), select('平常的活動量', f.activity, B.ACTIVITY, v => { f.activity = v }), note('年齡、性別和活動量用來算一天需要的熱量。')),
    card(head('有沒有這些狀況'), yesNo('懷孕、備孕或哺乳', f.pregnancyRelated, v => { f.pregnancyRelated = v; draw() }), Object.entries(B.CHECKS).map(([k, t]) => yesNo(t, f.checks[k], v => { f.checks[k] = v; draw() })), note('有任何一項，就只做紀錄，不排減重和斷食。')),
  ], () => { const run = d => A.saveBody(d, day, f); run(structuredClone(db)); change(run); toast('已儲存') })
}
function weightCard() {
  const day = today(), from = C.addDays(day, -59), list = db.weights.filter(w => w.day >= from).sort((a, b) => (a.day < b.day ? -1 : 1)), v = list.map(w => w.kg), avg = B.average(db.weights, day), before = B.average(db.weights, day, 7)
  return card(head('體重趨勢'), list.length > 1 ? lineChart(list.map(w => ({ t: dayPoint(w.day).t, v: w.kg })), dayPoint(C.daysSince(day, list[0].day) < 14 ? C.addDays(day, -13) : list[0].day), dayPoint(day), Math.ceil(Math.max(...v)) + 1, `體重趨勢，最近一次 ${kg(v.at(-1))}`, Math.max(0, Math.floor(Math.min(...v)) - 1)) : note('量兩天以上，就會畫出趨勢。'),
    note(avg == null ? '7 天內量 3 次以上，才會算平均。' : `這 7 天平均 ${kg(avg)}` + (before == null ? '。' : `，前 7 天平均 ${kg(before)}。`)), note('一天差 1 到 2 公斤很常見，看平均就好。'))
}
function weightSheet(day0) {
  let day = day0, kg_ = db.weights.find(x => x.day === day)?.kg ?? ''
  return sheet('體重', '早上上完廁所、吃東西之前量最準', (draw, end) => {
    const last = B.latest(db.weights, C.addDays(day, -1))
    return [card(field('體重，公斤', kg_, v => { kg_ = v }, { mode: 'decimal', hint: last ? `上次 ${last.kg.toFixed(1)}` : '例如 55.5' }), field('日期', day, v => { if (v && v !== day) { day = v; kg_ = db.weights.find(x => x.day === day)?.kg ?? kg_; draw() } }, { type: 'date', max: today() })),
      db.weights.some(x => x.day === day) && dropBtn(`${C.short(day)} 的體重`, end, d => A.remove(d, 'weights', x => x.day === day))]
  }, async () => {
    const v = Number.parseFloat(kg_), last = B.latest(db.weights.filter(x => x.day !== day), day)
    if (!day || day > today()) throw new Error('請選今天或之前的日期。')
    A.saveWeight(structuredClone(db), day, v)
    if (last && Math.abs(v - last.kg) > last.kg * 0.05 && !await confirmBox('數字對嗎？', `和 ${C.short(last.day)} 差了 ${Math.abs(v - last.kg).toFixed(1)} 公斤。`, '沒有錯')) return false
    change(d => A.saveWeight(d, day, v))
    toast('已儲存')
  })
}
/** 168 的進度。健康狀況不適合時不顯示。 */
function fastCard(p) {
  if (!B.canFast(p)) return goalCard(p)
  const s = B.fastState(db.fasts, Date.now()), stop = btn('吃完最後一餐', stopNow), m = Math.floor(Math.max(0, s.hours ?? 0) * 60), spent = `${Math.floor(m / 60)} 小時 ${m % 60} 分`, links = pair(s.last ? link('改時間', () => fastSheet(s.last)) : link('補記時間', () => fastSheet()), link('身體不舒服', symptomSheet, 'danger'))
  if (s.mode === 'none') return card(head('168 斷食'), note('吃完今天最後一餐時按一下，就開始算 16 小時。'), stop, links)
  if (s.mode === 'eating') return card(head('168 斷食', tag('可以吃')), ring(s.hours / 8, spent, `到${clock(s.until)}`, `可以吃的時間已經過 ${spent}`), s.hours > 8 && note('超過 8 小時也沒關係，吃完再按就好。'), stop, links)
  return card(head('168 斷食', tag(s.done ? '已滿 16 小時' : '休息中')), ring(s.hours / B.LIMIT.fastHours, spent, s.done ? '可以吃了' : `${clock(s.until)} 可以吃`, `已經 ${spent} 沒吃，目標 16 小時`), s.tooLong ? h('p', { class: 'note warm' }, '已經超過 18 小時，該吃東西了。\n再久也不會更好。') : note(s.done ? '不用再撐，好好吃一餐。' : '水和無糖茶可以喝。\n餓了就提早吃，不用硬撐。'), btn('開始吃第一餐', eatNow), links)
}
function fastSheet(old) {
  const f = { end: old ? localInput(old.end) : '', start: old?.start != null ? localInput(old.start) : '' }
  return sheet('斷食時間', '忘了按的話，在這裡補', (_, end_) => [card(field('最後一餐吃完', f.end, v => { f.end = v }, { type: 'datetime-local' }), field('下一次開始吃', f.start, v => { f.start = v }, { type: 'datetime-local' }), note('還沒開始吃的話，第二格空著。')), old && dropBtn('這一次的斷食', end_, d => A.remove(d, 'fasts', x => x.id === old.id))], () => {
    const end = new Date(f.end).getTime(), start = f.start ? new Date(f.start).getTime() : null, now = Date.now() + 6e4
    if (!Number.isFinite(end)) throw new Error('請填最後一餐吃完的時間。')
    if (end > now || (start != null && start > now)) throw new Error('時間不能比現在晚。')
    if (start != null && start <= end) throw new Error('下一次開始吃，要在最後一餐之後。')
    change(d => { const x = old && d.fasts.find(y => y.id === old.id); if (x) Object.assign(x, { end, start }); else d.fasts.push({ id: C.newID(), end, start }) })
    toast('已儲存')
  })
}
function fastHistoryCard(p) {
  const list = B.fastHistory(db.fasts)
  return !B.canFast(p) || !list.length ? null : card(head('最近的斷食'), barChart(list.map(x => ({ name: C.short(C.localDay(new Date(x.start))), v: Math.round(x.hours * 10) / 10 })), '最近幾次斷食的小時數'), note('單位是小時。\n不用每天都滿 16 小時。'))
}
function symptomSheet() {
  const on = new Set(), part = (o, cls) => (draw => flow(Object.entries(o).map(([k, t]) => chip(t, on.has(k), () => { on.has(k) ? on.delete(k) : on.add(k); draw() }))))
  return sheet('身體不舒服', '選完會停止斷食，並休息幾天', draw => [tint('danger', head('很嚴重'), part(B.SEVERE)(draw)), card(head('不太舒服'), part(B.MILD)(draw))], async () => {
    if (!on.size) throw new Error('請先選哪裡不舒服。')
    const severe = [...on].some(k => k in B.SEVERE) || (on.has('heart') && on.has('dizzy')), why = [...on].map(k => B.SEVERE[k] ?? B.MILD[k]).join('、')
    change(d => A.restBody(d, today(), why, Date.now()))
    await modal(severe ? '立刻求助' : '先休息', severe ? B.SEVERE_TEXT : B.MILD_TEXT, [['知道了', true]], severe && h('a', { class: 'btn danger', href: 'tel:119' }, '撥打 119'))
  })
}

// ---------- 肌膚 ----------
const dayPoint = d => ({ t: C.daysSince(d, '2000-01-01'), name: t => C.short(C.addDays('2000-01-01', Math.round(t))) })
function trends() {
  const m = view.metric, name = C.METRIC[m], data = snap.last(view.window).filter(l => l[m] != null).map(l => ({ t: dayPoint(l.day).t, v: l[m] })), weeks = C.weeklyNewAcne(snap, 6), part = weeks.filter(w => w.total != null && w.days < 7).length
  const logs = snap.last(30), counts = Object.fromEntries(C.areaCounts(logs).map(a => [a.area, a.days]))
  const metrics = chipBar(C.METRICS.map(x => chip(C.METRIC[x], x === m, () => { view.metric = x; render() })))
  const acne = C.isCount(m)
  return [
    card(head('膚況趨勢'), segment(['14 天', '30 天', '90 天'], [14, 30, 90].indexOf(view.window), i => { view.window = [14, 30, 90][i]; render() }), metrics,
      !data.length ? note(`這段時間沒有填${name}。`) : [lineChart(data, dayPoint(C.addDays(snap.day, 1 - view.window)), dayPoint(snap.day), C.isCount(m) ? Math.max(5, ...data.map(d => d.v + 1)) : 5, `${name}趨勢，最近一次是 ${data.at(-1).v}`), note(`只畫有填的日子，共 ${data.length} 天。`)]),
    acne && card(head('每週新生痘痘'), weeks.every(w => w.total == null) ? note('還沒有新生痘痘的紀錄。') : [barChart(weeks.map(w => ({ name: C.short(w.start), v: w.total })), '最近 6 週新生痘痘顆數'), note('日期是每一週的第一天。' + (part ? `\n有 ${part} 週沒有每天填，實際數量可能更多。` : ''))]),
    acne && card(head('痘痘位置'), h('div', { class: 'face' }, [['forehead', 50, 18], ['nose', 50, 47], ['leftCheek', 22, 58], ['rightCheek', 78, 58], ['chin', 50, 84]].map(([a, x, y]) => h('div', { class: counts[a] ? 'hit' : '', style: { left: `${x}%`, top: `${y}%`, borderWidth: counts[a] ? `${1 + 4 * counts[a] / Math.max(logs.length, 1)}px` : '0' } }, C.AREA[a], h('b', {}, String(counts[a]))))), note(`最近 30 天有 ${logs.length} 天紀錄，數字是該位置有長痘的天數。`)),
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
    h('div', { class: 'step' }, photo(small(p.file), { class: 'shot', alt: `${C.display(p.day)} ${C.ANGLE[p.angle]}照片` }), h('div', { class: 'grow' }, p.quality?.issues.length ? flow(p.quality.issues.map(t => tag(t, 'warm'))) : note('亮度和清晰度沒有問題。'), mark?.findings.length ? note(mark.findings.map(f => `${C.FEATURE[f.feature].replace('可見', '')}${C.LEVEL[f.level]}`).join('、')) : null)))
}
// ---------- 紀錄 ----------
const KINDS = { all: '全部', weight: '體重', food: '飲食', sleep: '睡眠', skin: '膚況', fast: '斷食', photo: '照片' }
function logsPage() {
  return ['紀錄', '點任何一筆都能修改或刪除', chipBar(Object.entries(KINDS).map(([k, t]) => chip(t, view.kind === k, () => { view.kind = k; view.days = 14; render(true) }))), ...{ all: allLogs, weight: weightLogs, food: foodLogs, sleep: sleepLogs, skin: skinLogs, fast: fastLogs, photo: photos }[view.kind]()]
}
/** 橫排按鈕：選中的那顆一定看得到。 */
function chipBar(items) {
  const bar = h('div', { class: 'scroll' }, items)
  requestAnimationFrame(() => { const on = bar.querySelector('.on'); if (on) bar.scrollLeft = on.offsetLeft - bar.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2 })
  return bar
}
const older = n => n > view.days && btn('看更早的紀錄', () => { view.days += 30; render() }, 'quiet')
const nothing = t => card(note(t))
/** 一筆紀錄：左邊是什麼，右邊是數字。 */
const record = (ic, title, value, onclick, sub) => h('button', { class: 'row record', type: 'button', onclick }, icon(ic, 'icon lead'), h('span', { class: 'grow' }, title, sub && h('span', { class: 'note' }, sub)), value && h('b', {}, value), icon('next'))
const logRow = (l, t = '膚況') => record('skin', t, '', () => logSheet(l.day), [skinWords(l).filter(Boolean).join('、'), l.note].filter(Boolean).join('\n'))
const weightRow = (x, t = '體重', sub) => record('weight', t, kg(x.kg), () => weightSheet(x.day), sub)
const sleepRow = (x, t = '睡眠') => record('moon', t, x.hours != null ? `${n1(x.hours)} 小時` : '', () => sleepSheet(x.day), x.quality != null ? `品質 ${x.quality} 級` : null)
const mealRow = m => record('food', m.title, B.bodyPlan(db, today()).hideKcal ? '' : estimating.has(m.id) ? '正在估' : m.kcalHigh != null ? `${kcal(m.kcalLow)} 到 ${kcal(m.kcalHigh)}` : aiOn() ? '沒估' : '', () => mealSheet(m), m.at)
const fastRow = (f, t = '斷食') => record('clock', t, f.start != null ? hm((f.start - f.end) / 6e4) : '進行中', () => fastSheet(f), `${clock(f.end)}${f.start != null ? ` 到 ${clock(f.start)}` : ' 開始'}`)
const fastDay = f => local(new Date(f.start ?? f.end))
const mealsOn = day => db.diets.filter(x => x.day === day && x.title).sort((a, b) => ((a.at ?? '') < (b.at ?? '') ? -1 : 1))
function allLogs() {
  const days = R.daysWithRecords(db, local)
  if (!days.length) return [nothing('還沒有紀錄。\n到「總覽」填第一筆，這裡就會出現。')]
  return [...days.slice(0, view.days).map(day => {
    const l = db.logs.find(x => x.day === day), w = db.weights.find(x => x.day === day), s = db.sleeps.find(x => x.day === day), done = db.completions.filter(c => c.day === day).length, shots = db.photos.filter(p => p.day === day).length
    return card(head(`${dayName(day)}${dayName(day) === C.short(day) ? '' : ` ${C.short(day)}`}`, link('看這天', () => { view.day = day < today() ? day : null; goTab(0) })), w && weightRow(w), s && sleepRow(s), mealsOn(day).map(mealRow), db.fasts.filter(f => fastDay(f) === day).map(f => fastRow(f)), R.filled(l) && logRow(l), shots > 0 && record('skin', '肌膚照片', `${shots} 張`, () => { view.kind = 'photo'; render(true) }), done > 0 && record('leaf', '保養', `${done} 步`, () => { view.day = day < today() ? day : null; goTab(0) }))
  }), older(days.length)]
}
const byDay = a => [...a].sort((x, y) => (x.day < y.day ? 1 : -1))
function weightLogs() {
  const p = B.bodyPlan(db, today()), list = byDay(db.weights)
  return [btn('記錄體重', () => weightSheet(today())), list.length > 0 && weightCard(), list.length > 0 ? card(head('每次的體重', h('span', { class: 'note' }, `${list.length} 筆`)), list.slice(0, view.days).map((x, i) => { const old = list[i + 1], d = old ? x.kg - old.kg : 0; return weightRow(x, C.short(x.day), old && (Math.abs(d) < 0.05 ? '和上次一樣' : `比上次${d < 0 ? '少' : '多'} ${Math.abs(d).toFixed(1)}`)) }), older(list.length)) : nothing('還沒有體重紀錄。\n早上上完廁所、吃東西之前量最準。'), goalCard(p), note('體重和身高只存在這支手機，不會送給 AI。')]
}
function sleepLogs() {
  const list = byDay(db.sleeps), h_ = list.filter(x => x.hours != null).slice(0, 30).reverse(), from = C.addDays(today(), -13)
  return [btn('記錄睡眠', () => sleepSheet(today())), !list.length && nothing('還沒有睡眠紀錄。\n記在起床那天，例如今天早上起床就記今天。'),
    h_.length > 1 && card(head('睡眠趨勢'), lineChart(h_.map(x => ({ t: dayPoint(x.day).t, v: x.hours })), dayPoint(h_[0].day < from ? h_[0].day : from), dayPoint(today()), Math.max(10, Math.ceil(Math.max(...h_.map(x => x.hours)))), `睡眠時數，最近一次 ${n1(h_.at(-1).hours)} 小時`), note('單位是小時。')),
    list.length > 0 && card(head('每天的睡眠', h('span', { class: 'note' }, `${list.length} 筆`)), list.slice(0, view.days).map(x => sleepRow(x, C.short(x.day))), older(list.length))]
}
function foodLogs() {
  const day = today(), plan = B.bodyPlan(db, day), i = B.intake(db.diets, day), days = [...new Set(db.diets.filter(x => x.title).map(x => x.day))].sort().reverse(), hide = plan.hideKcal
  const bars = Array.from({ length: 7 }, (_, n) => C.addDays(day, n - 6)).map(d => { const x = B.intake(db.diets, d); return { name: C.short(d), v: x.meals > x.unknown ? Math.round((x.low + x.high) / 20) * 10 : null } })
  return [btn('記錄餐點', () => mealSheet(null, day)),
    !hide && !aiOn() && card(head('想知道熱量'), note('接上免費的 Google Gemini，寫下吃了什麼就會自動估，不用自己算。\n沒接上也能記餐點。'), btn('設定', () => go('ai'), 'quiet')),
    !hide && plan.kcal && card(head('今天'), h('p', { class: 'text bold' }, i.meals > i.unknown ? `約吃了 ${kcal(i.low)} 到 ${kcal(i.high)} 大卡` : '還沒有熱量'), meter((i.low + i.high) / 2 / plan.kcal, '今天的熱量'), note(`建議一天約 ${about(plan.kcal)} 大卡，蛋白質 ${plan.protein} 克，目前約 ${i.protein} 克。`)),
    !hide && bars.filter(b => b.v != null).length > 1 && card(head('最近 7 天的熱量'), barChart(bars, '最近 7 天每天的熱量'), note('單位是大卡，取估算範圍的中間值。')),
    !days.length && nothing('還沒有餐點紀錄。\n寫吃了什麼就好，例如「滷肉飯一碗、燙青菜」。'),
    ...days.slice(0, view.days).map(d => {
      const x = B.intake(db.diets, d), done = db.foodDays.some(y => y.day === d)
      return card(head(`${dayName(d)}${dayName(d) === C.short(d) ? '' : ` ${C.short(d)}`}`, !hide && x.meals > x.unknown && h('span', { class: 'note' }, `${kcal(x.low)} 到 ${kcal(x.high)} 大卡`)), mealsOn(d).map(mealRow), !hide && aiOn() && mealsOn(d).some(m => m.kcalHigh == null && !estimating.has(m.id)) && btn('估還沒估的', async () => { for (const m of mealsOn(d).filter(m => m.kcalHigh == null)) await estimate(m.id, true) }, 'quiet'),
        !hide && toggle('這天都記完了', done, () => change(q => A.toggleDay(q, 'foodDays', { day: d, complete: true }))),
        !hide && done && plan.floor && !x.unknown && x.high < plan.floor && h('p', { class: 'note warm' }, `這天吃得太少，至少要 ${about(plan.floor)} 大卡。\n長期太少會掉肌肉，也比較難維持。`))
    }), days.length > 0 && !hide && note('打開「這天都記完了」，報告才會拿那天的熱量來比。'), older(days.length)]
}
function skinLogs() {
  const list = byDay(db.logs.filter(R.filled)), has = R.filled(snap.today)
  return [btn(has ? '修改今天的膚況' : '回報今天的膚況', () => logSheet(today())), !list.length ? nothing('還沒有膚況紀錄。') : null, ...list.length ? trends() : [],
    list.length > 0 && card(head('每天的膚況', h('span', { class: 'note' }, `${list.length} 天`)), list.slice(0, view.days).map(l => logRow(l, C.short(l.day))), older(list.length))]
}
function fastLogs() {
  const p = B.bodyPlan(db, today()), list = [...db.fasts].sort((a, b) => b.end - a.end)
  return [fastCard(p), fastHistoryCard(p), list.length > 0 && card(head('每次的斷食', h('span', { class: 'note' }, `${list.length} 筆`)), list.slice(0, view.days).map(f => fastRow(f, C.short(fastDay(f)))), older(list.length))]
}
/** 修改畫面最下面的刪除鍵。 */
const dropBtn = (what, end, run, files_) => btn('刪除這筆', async () => { if (await confirmBox('要刪除嗎？', `${what}\n刪除後無法復原。`, '刪除', true) && change(run, files_) !== false) { toast('已刪除'); end(true) } }, 'danger')
function sleepSheet(day0) {
  let day = day0, f
  const load = () => { f = { hours: null, quality: null, ...db.sleeps.find(x => x.day === day) } }
  load()
  return sheet('睡眠', '記在起床那天', (draw, end) => [
    card(field('哪天起床', day, v => { if (v && v !== day) { day = v; load(); draw() } }, { type: 'date', max: today() })),
    card(head('睡了幾小時'), flow([5, 6, 7, 8, 9].map(n => chip(`${n}`, f.hours === n, () => { f.hours = n; draw() }, `${n} 小時`))), stepper('微調', f.hours, v => { f.hours = v; draw() }, { step: 0.5, max: 16, first: 7, show: v => `${n1(v)} 小時` })),
    card(level('睡眠品質，5 級最好', f.quality, v => { f.quality = v; draw() }), note('可以不填。')),
    db.sleeps.some(x => x.day === day) && dropBtn(`${C.short(day)} 的睡眠`, end, d => A.remove(d, 'sleeps', x => x.day === day))],
  () => { if (!day || day > today()) throw new Error('請選今天或之前的日期。'); const run = d => A.saveSleep(d, day, f.hours, f.quality); run(structuredClone(db)); change(run); toast('已儲存') })
}

// ---------- 差異報告 ----------
const SPAN = { 1: ['和前一天比', '前一天', '當天'], 7: ['這 7 天', '前 7 天', '這 7 天'], 30: ['這 30 天', '前 30 天', '這 30 天'] }
const makeReport = (span, day) => R.report(db, span, day, local, { today: today(), hideKcal: B.bodyPlan(db, today()).hideKcal })
/** 每一項的數字怎麼寫。 */
function valueText(m, v) {
  if (v == null) return '沒有'
  if (m === 'weight') return kg(v)
  if (m === 'sleepMinutes' || m === 'fastMinutes') return hm(v)
  if (m === 'kcal') return `${kcal(v[0])} 到 ${kcal(v[1])} 大卡`
  if (m === 'carePct') return `${Math.round(v)}%`
  return C.isCount(m) ? `${n1(v)} 顆` : `${n1(v)} 級`
}
const WORD = { kcal: { 範圍重疊: '接近' }, sleepMinutes: { 較高: '較長', 較低: '較短' }, fastMinutes: { 較高: '較長', 較低: '較短' }, carePct: { 完成率提高: '提高', 完成率降低: '降低' } }
function diffText(r) {
  if (r.metric === 'weight' && typeof r.now === 'number' && typeof r.before === 'number') { const x = Math.round(r.now * 10) / 10 - Math.round(r.before * 10) / 10; return Math.abs(x) < 0.05 ? '差不多' : `${x > 0 ? '多' : '少'} ${Math.abs(x).toFixed(1)} 公斤` }
  const n = Math.abs(r.delta), up = r.delta > 0 ? '多' : '少'
  if (r.metric === 'weight') return `${up} ${n.toFixed(1)} 公斤`
  if (r.metric === 'sleepMinutes' || r.metric === 'fastMinutes') return `${up} ${hm(n)}`
  if (r.metric === 'kcal') return `約${up} ${kcal(n)} 大卡`
  if (r.metric === 'carePct') return `${r.delta > 0 ? '高' : '低'} ${Math.round(n)} 個百分點`
  return C.isCount(r.metric) ? `${up} ${n1(n)} 顆` : `${r.delta > 0 ? '高' : '低'} ${n1(n)} 級`
}
const compareRow = r => h('div', { class: 'diff' }, h('div', { class: 'grow' }, h('p', { class: 'text bold' }, R.NAMES[r.metric]), note(`${valueText(r.metric, r.before)}，變成 ${valueText(r.metric, r.now)}`)), h('div', { class: 'diff-end' }, tag(WORD[r.metric]?.[r.status] ?? r.status, r.status === '加重' ? 'warm' : r.status === '改善' ? '' : 'plain'), r.delta !== 0 && r.delta != null && r.status !== '接近' && h('span', { class: 'note' }, diffText(r))))
function reportPage() {
  const span = view.span, day = span === 1 ? dayNow() : today(), list = makeReport(span, day), need = R.NEED[span], ok = list.filter(r => r.status !== '資料不足' && r.status !== '今日進行中'), lack = list.filter(r => r.status === '資料不足'), better = ok.filter(r => r.status === '改善'), worse = ok.filter(r => r.status === '加重'), moved = ok.filter(r => !['接近', '範圍重疊', '改善', '加重'].includes(r.status)), names = a => a.map(r => R.NAMES[r.metric]).join('、')
  const flat = ok.filter(r => ['接近', '範圍重疊'].includes(r.status)), range = (a, b) => `${C.short(C.addDays(day, a))} 到 ${C.short(C.addDays(day, b))}`
  return ['報告', '只比有填的日子', segment(Object.values(SPAN).map(x => x[0]), [1, 7, 30].indexOf(span), i => { view.span = [1, 7, 30][i]; render() }), span === 1 && dayNav(day),
    tint('sage', head('重點'), span > 1 && note(`${range(1 - span, 0)}，和 ${range(1 - span * 2, -span)} 比。`), !ok.length ? para(span === 1 ? '這兩天沒有同時填的項目，還不能比。' : `還不能比。\n兩段時間都要有 ${need} 天以上的紀錄。`) : [better.length > 0 && para(`改善的有${names(better)}。`), worse.length > 0 && para(`加重的有${names(worse)}。`), moved.length > 0 && para(`有變動的是${names(moved)}。`), !better.length && !worse.length && !moved.length && para(`比了 ${ok.length} 項，都差不多。`)], day === today() && note('今天還沒過完，數字是到目前為止。')),
    ...Object.entries(R.GROUPS).map(([g, keys]) => { const rows = ok.filter(r => keys.includes(r.metric) && !flat.includes(r)); return rows.length ? card(head(g, h('span', { class: 'note' }, `${SPAN[span][1]}，${SPAN[span][2]}`)), rows.map(compareRow)) : null }),
    flat.length > 0 && card(more(`差不多的 ${flat.length} 項`, ...keep('flat'), flat.map(compareRow))),
    lack.length > 0 && card(more(`還不能比的 ${lack.length} 項`, ...keep('lack'), lack.map(r => info(R.NAMES[r.metric], `${SPAN[span][1]}有 ${r.validDays[0]} 天，${SPAN[span][2]}有 ${r.validDays[1]} 天，各要 ${need} 天`)), note('熱量要在「紀錄」的「飲食」打開「這天都記完了」才會算。\n保養完成率從這一版開始記，今天要過完才算。'))),
    note('數字多或少不代表好或壞。\n只有膚況比 7 天以上時，才會說改善或加重。'), span > 1 && advice()]
}
function analyze(kind) { const m = change(d => A.analyze(d, today(), kind)); if (typeof m === 'string') say(m) }
/** 每週建議：有要決定的才需要處理，酸類要在這裡同意才會恢復。 */
function advice() {
  const a = db.analyses.at(-1)
  return [card(head('保養建議', a && h('span', { class: 'note' }, `${C.short(a.day)} ${C.KIND[a.kind]}`)), a ? para(a.summary) : note('記錄滿一週後，每週六會自動整理一次。'), a?.limits.length ? more('這次的限制', ...keep(`l${a.id}`), a.limits.map(note)) : null, btn('現在整理一次', () => analyze('weekly'), 'quiet'), note('由固定規則整理，不是 AI。')), ...latestAdvice().map(([x, r]) => adviceCard(x, r))]
}

// ---------- AI 設定 ----------
const aiOn = () => !!db?.settings.ai?.key, aiKey = () => db.settings.ai.key
/** 貼上金鑰和同意傳送。 */
function aiPage() {
  const ai = db.settings.ai
  form ??= { key: '' }
  const terms = note('記餐點時，送出那一餐的文字。\n查成分時送出品名，拍包裝時送出那張照片。\n不會送體重、身高、膚況、肌膚照片和處方。')
  const google = h('p', { class: 'note warm' }, '免費版的內容，Google 會用來改進產品，也可能有人工審閱。')
  if (ai?.key) return ['自動估熱量', 'Google Gemini 免費版，使用中',
    card(toggle('記餐點時自動估熱量', ai.meals === true, v => change(d => { d.settings.ai.meals = v })), head('送出的內容'), terms, google),
    card(head('連線'), btn('測試連線', async e => { const b = e.currentTarget; b.disabled = true; b.textContent = '正在連線'; try { await G.checkKey(aiKey()); say('可以連上 Google。\n手機會直接連，不用開電腦。', '連線正常') } catch (x) { say(x.message) } b.disabled = false; b.textContent = '測試連線' }, 'quiet'), note('手機直接連 Google，不用開電腦。\n沒估到的餐點，下次打開會自動補。')), card(head('金鑰'), note('只存在這支手機，不會放進備份檔。\n換手機時要重新貼上。'), btn('移除金鑰', async () => { if (await confirmBox('要移除金鑰嗎？', '之後不會自動估熱量和查成分，紀錄不受影響。', '移除', true)) { form = null; change(d => { delete d.settings.ai }) } }, 'danger'))]
  return ['自動估熱量', '接上 Google Gemini 免費版，也能查保養品成分',
    card(head('1. 拿到免費金鑰'), note('用個人的 Google 帳號登入，按「Create API key」，再複製金鑰。\n不用綁信用卡。'), h('a', { class: 'btn quiet', href: 'https://aistudio.google.com/apikey', target: '_blank', rel: 'noopener noreferrer' }, '打開 Google AI Studio')),
    card(head('2. 貼上金鑰'), field('金鑰', form.key, v => { form.key = v }, { type: 'password' }), note('金鑰只存在這支手機，不會放進程式或備份檔。')),
    card(head('3. 確認送出的內容'), terms, google),
    btn('同意並接上', async e => {
      const b = e.currentTarget, key = form.key.trim()
      if (!key) { say('請先貼上金鑰。'); return }
      b.disabled = true
      b.textContent = '正在確認金鑰'
      try { await G.checkKey(key); form = null; change(d => { d.settings.ai = { key, meals: true, consentAt: C.nowStamp() } }); toast('已接上') } catch (x) { b.disabled = false; b.textContent = '同意並接上'; say(x.message) }
    })]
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
  const groups = { 每天用: [], 輪流用: [], 還沒加入: [], 先不要用: [], 用完或過期: [] }
  for (const p of snap.products) {
    if (generic(p) && snap.hasUsable(p.category, snap.steps)) continue
    const st = statusOf(p), strong = snap.isStrong(p), ok = !C.usabilityIssues(p, snap).length
    groups[['finished', 'expired'].includes(st) ? '用完或過期' : slotsOf(p).length ? '每天用' : st === 'adverse' || p.pauseReason === '沒在用' ? '先不要用' : (strong || C.isOccasional(p)) && ok && inPool(p) ? '輪流用' : '還沒加入'].push(p)
  }
  const act = p => {
    const slots = slotsOf(p), used = snap.usages.some(u => u.day === snap.day && u.productID === p.id)
    if (generic(p)) return ['填品名', () => productSheet(p)]
    if (bad(p)) return null
    if (p.waiting) return ['開始測試', () => beginTest(p), 'on']
    if (used && !slots.length) return ['取消今天', () => dropToday(p), 'on']
    if (inPool(p) && (snap.isStrong(p) || C.isOccasional(p))) return ['今天用了', () => useToday(p, nowSlot())]
    if (p.status !== 'patchTest' && p.ingredientsConfirmed && (snap.isExfoliating(p) || snap.isAzelaic(p))) return ['加入', () => joinPool(p), 'on']
    if (snap.isStrong(p)) return ['今天用了', () => useToday(p, nowSlot())]
    if (C.isOccasional(p)) return p.ingredientsConfirmed ? ['加入', () => (change(d => A.settle(d, today(), p.id, 'fine')) !== false && toast('已加入輪替')), 'on'] : ['確認', () => productSheet(p)]
    return slots.length ? ['調整', () => dailySheet(p, slots)] : ['加入', () => place(p, [], false), 'on']
  }
  const line = p => {
    const why = C.usabilityIssues(p, snap)[0], slots = slotsOf(p), a = act(p)
    return h('div', { class: 'row item' }, h('button', { class: 'open', onclick: () => go('product', p.id) }, thumb(p), h('span', { class: 'grow' }, p.name, h('span', { class: 'note' }, C.CATEGORY[p.category] + (slots.length ? `，${slotNames(slots)}` : why ? `，${why}` : '')))), a && chip(a[0], a[2] === 'on', a[1], `${a[0]}，${p.name}`))
  }
  return ['保養品', '「輪流用」的會照當天膚況自動挑', settleCard(), btn('新增保養品', () => productSheet(null)), ...Object.entries(groups).map(([t, list]) => list.length ? card(head(t, h('span', { class: 'note' }, `${list.length} 項`)), list.map(line)) : null),
    btn('從檔案加入', importFile, 'quiet'), note('選新版的「初始資料.json」，會先列出要更新的內容。\n每天的紀錄不會動。')]
}
function productPage(id) {
  const p = snap.product(id)
  if (!p) return ['找不到產品', '', card(note('這項產品已經刪除。'))]
  const ing = db.ingredients.filter(i => i.productID === id).sort((a, b) => a.order - b.order), issues = C.usabilityIssues(p, snap), reactions = snap.reactions.filter(r => r.productID === id), tags = [...snap.tags(id)], strong = snap.isStrong(p), others = snap.products.filter(x => x.id !== id && snap.isStrong(x)).map(x => x.name)
  const uses = snap.usages.filter(u => u.productID === id), effect = C.productEffect(p, snap), day = today(), used = uses.some(u => u.day === day), tested = p.patchTestStart ? C.daysSince(day, p.patchTestStart) : 0
  const buy = reactions.length || effect.some(c => c.direction === 'worse') ? '先不要回購，使用後有不良反應或變差的紀錄。' : uses.length < 20 || !effect.length ? '資料不足，至少用 20 次再判斷。' : effect.some(c => c.direction === 'improved') ? '可以考慮回購，使用後有指標改善。' : '不急著回購，還看不出明顯差別。'
  // 每天的早晨和晚間直接開關。需要時才用的，只記今天。
  const usage = generic(p) ? btn('填品名', () => productSheet(p)) : bad(p) ? null : strong || C.isOccasional(p)
    ? card(head('輪流用'), !inPool(p) && p.ingredientsConfirmed && (snap.isExfoliating(p) || snap.isAzelaic(p)) && [btn('加入輪替', () => joinPool(p), '', p.status === 'patchTest'), note('加入後，膚況適合的晚上會自動排。')], inPool(p) && [note('已在輪替裡，膚況適合的晚上會自動排。'), snap.isAzelaic(p) && btn('調整用法', () => joinPool(p), 'quiet')], btn(used ? '取消今天的使用紀錄' : '記錄今天用過', () => (used ? dropToday(p) : useToday(p, nowSlot())), 'quiet'), tooLong(p), note(strong ? '用了一定要記，才不會重複安排酸類。' : '用了就記，之後才看得出有沒有幫助。'))
    : card(head('每天的保養'), Object.keys(C.SLOT).filter(k => p.category !== 'sunscreen' || k === 'morning').map(k => toggle(C.SLOT[k], C.usedIn(snap, k, p), async v => {
        const slots = v ? [...slotsOf(p), k] : slotsOf(p).filter(x => x !== k)
        if (v && !(p.ingredientsConfirmed && p.toleranceConfirmed)) await place(p, [k], false)
        else if (change(d => A.setSlots(d, day, id, slots)) !== false) told(id)
        render()
      })), note('打開就會出現在「保養」。'))
  return [p.name, p.englishName,
    tint(issues.length ? 'warm' : 'sage', h('div', { class: 'step' }, thumb(p, true), h('div', { class: 'grow' }, tag(C.STATUS[p.status], 'on-card'), h('p', { class: 'text small' }, issues.length ? issues.join('\n') : '可以排進保養程序'))), btn(p.photoFile ? '換產品照片' : '加產品照片', async () => { const img = await pickImage(); if (img) { const name = `${C.newID()}.jpg`; change(d => { d.products.find(x => x.id === id).photoFile = name }, files(name, img, p.photoFile)) } }, 'quiet')),
    usage,
    p.waiting && card(head('局部測試'), note(`${p.pauseReason}，再按「開始測試」。`.replace('再測試，再', '，再')), btn('開始測試', () => beginTest(p))),
    p.caution && card(head('注意'), note(p.caution)),
    p.status === 'patchTest' && card(head('局部測試'), note('擦在手肘內側或下顎，每天 1 到 2 次，每次同一處。\n連續 7 天沒有發紅、發癢或腫起，才擦全臉。'), h('p', { class: 'small bold' }, `已測試 ${tested} 天，需要 ${C.RULE.patchTestDays} 天`), btn('沒有不適，完成測試', () => change(d => A.finishPatchTest(d, day, id)), '', tested < C.RULE.patchTestDays)),
    card(more('其他設定', ...keep(`s${id}`), toggle('成分已確認', p.ingredientsConfirmed, v => change(d => A.confirmIngredients(d, day, id, v)) || render(), !ing.length), !ing.length && [note(p.noLabel ? `沒有成分表，由你確認${{ no: '沒有酸類', unknown: '不確定有沒有酸類', yes: '含酸類' }[p.noLabel.acid]}。` : '要先有成分，才能標成已確認。\n拿不到成分表的，按「填寫資料」說明就好。'), btn('填寫資料', () => productSheet(p), 'quiet')],
      toggle('確認耐受，用了沒有不適', p.toleranceConfirmed, v => change(d => A.confirmTolerance(d, day, id, v)) || render(), !p.ingredientsConfirmed), note('以前就在用、沒有不適的產品可以直接打開。\n新產品請先做局部測試。'),
      select('使用狀態', p.status, C.STATUS, v => change(d => A.setStatus(d, day, id, v)) || render()))),
    card(head('成分'), tags.length ? flow(tags.map(t => tag(C.TAG[t], C.needsCare(t) ? 'warm' : ''))) : null, ing.length ? [note(p.partial ? '網路上只查得到部分成分，請以手上的包裝為準。' : !p.ingredientsConfirmed ? '成分還沒確認。' : ing.every(i => i.source === 'official') ? `取自品牌官網，共 ${ing.length} 項。\n各國配方可能不同，以手上的包裝為準。` : `已確認，共 ${ing.length} 項。`), more('看完整成分', ...keep(`i${id}`), ing.map(i => h('div', { class: 'head small' }, h('span', {}, i.name + (i.concentration ? ` ${i.concentration}` : '')), h('span', { class: 'note' }, C.SOURCE[i.source]))))] : note(p.noLabel ? '這項沒有成分表。' : '還沒有成分資料。\n照包裝背面輸入成分，核對後再使用。'),
      strong && others.length ? note(`不要和這些同一天用：${others.join('、')}。`) : null, btn(ing.length ? '更新成分' : '輸入成分', () => productSheet(p), 'quiet')),
    card(head('使用紀錄'), info('用過', uses.length ? `${uses.length} 次，最近一次 ${C.short(uses.at(-1).day)}` : '還沒有打卡'), p.price && uses.length ? info('每次成本', `約 ${Math.round(p.price / uses.length)} 元，用越久越低`) : null,
      effect.length ? effect.map(c => info(C.METRIC[c.metric], `${C.f1(c.before.mean)} 到 ${C.f1(c.now.mean)}，${C.VERDICT[c.direction]}`)) : note('要有開始使用前後各 4 天以上的膚況，才能看成效。'), info('回購建議', buy)),
    card(head('產品資料'), p.purpose && info('用途', p.purpose), p.howToUse && info('用法', p.howToUse), info('使用部位', p.areas || '沒有填'), info('使用頻率', p.frequency || '依保養計畫'), info('開封日期', p.openedOn || '沒有填'), info('有效期限', p.expiresOn || '沒有填'), info('容量', p.volumeML != null ? `${p.volumeML} ml` : '沒有填'), info('剩餘', p.remainingPercent != null ? `${p.remainingPercent}%` : '沒有填'), info('價格', p.price != null ? `${p.price} 元` : '沒有填'), btn('編輯資料', () => editSheet(p), 'quiet')),
    card(head('不良反應'), reactions.length ? reactions.map(reactionRow) : note('沒有紀錄。'), btn('回報不良反應', () => reactionSheet(p), 'quiet')),
    !generic(p) && btn('刪除產品', async () => { if (await confirmBox(`刪除${p.name}？`, '成分和照片會一起刪除，也會從每天的保養拿掉。\n用過的紀錄會留著。', '刪除', true) && change(d => A.dropProduct(d, day, id), { remove: p.photoFile ? [p.photoFile, small(p.photoFile)] : [] })) back() }, 'danger'),
  ]
}
/** 新增和修改用同一張表。填完就存，能排的直接排進早晨或晚間。 */
async function productSheet(p, slots) {
  const list = p ? db.ingredients.filter(i => i.productID === p.id).sort((a, b) => a.order - b.order) : [], raw = list.map(i => i.name + (i.concentration ? ` (${i.concentration})` : '')).join(', '), listed = p ? Object.keys(C.SLOT).filter(k => snap.plan[k].some(st => st.productIDs[0] === p.id)) : []
  const f = { name: p && !generic(p) ? p.name : '', category: p?.category ?? 'serum', text: raw, source: list[0]?.source, checked: !!(p?.ingredientsConfirmed && list.length), acid: p?.noLabel?.acid ?? null, fine: p?.toleranceConfirmed ? true : null, slots: [...new Set([...listed, ...slots ?? []])] }
  const ask = '請問這瓶有沒有果酸、水楊酸、杏仁酸、A 醇或去角質的成分？可以早晚都用嗎？', busy = { text: '' }
  const fill = (name, category, items) => { if (name && !f.name.trim()) f.name = name; if (category && !p) f.category = category; f.text = items.join(', '); f.source = 'web'; f.checked = false }
  const run = (text, work) => async () => { busy.text = text; busy.draw(); try { await work() } catch (e) { await say(e.message) } finally { busy.text = ''; busy.draw() } }
  const search = run('正在查成分，可能要等 1 分鐘', async () => { if (!f.name.trim()) throw new Error('請先填品名。'); const r = await G.lookup(aiKey(), { name: f.name.trim(), english: p && f.name.trim() === p.name ? p.englishName : '' }); if (!r) throw new Error('查不到這項產品的成分。\n請改用「拍成分表」。'); fill('', '', r.ingredients); toast(`找到 ${r.ingredients.length} 項成分`) })
  const scan = async () => { const img = await pickImage(); if (img) await run('正在讀包裝', async () => { const r = await G.readLabel(aiKey(), img.full); if (!r.ingredients.length) throw new Error('照片上看不到成分表。\n請拍包裝背面，靠近一點再試。'); fill(r.name, r.category, r.ingredients); f.source = 'ocr'; toast(`讀到 ${r.ingredients.length} 項成分`) })() }
  let result
  const ok = await sheet(p && !generic(p) ? p.name : p ? `你在用的${p.category === 'sunscreen' ? '防曬' : '潔膚產品'}` : '新增保養品', '填完就能排進每天的保養', draw => {
    busy.draw = draw
    const warn = h('div', { class: 'stack' }), checked = toggle('成分已對照包裝', f.checked, v => { f.checked = v }), acid = h('div', { class: 'stack' }, h('p', { class: 'small bold' }, '沒有填成分的話，有沒有酸類、A 醇或去角質成分'), flow([['no', '沒有'], ['unknown', '不確定'], ['yes', '有']].map(([k, t]) => chip(t, f.acid === k, () => { f.acid = k; draw() }))),
      f.acid === 'unknown' && note('可以每天用，但問清楚之前不會恢復酸類，避免疊加。'), f.acid === 'yes' && h('p', { class: 'note warm' }, '會放進輪替，膚況平穩的晚上才排。'), link('複製要問店家或美容師的話', async () => { try { await navigator.clipboard.writeText(ask); toast('已複製') } catch { say(ask, '可以這樣問') } }))
    const look = () => {
      const n = C.parseIngredients(f.text).map(x => x.name), t = [...C.tagsOf(n)].filter(C.needsCare).map(x => C.TAG[x])
      warn.replaceChildren(...[n.length && note(`讀到 ${n.length} 項成分。`), t.length && h('p', { class: 'note warm' }, `乾燥敏感肌要留意：${t.join('、')}`), C.needsSplitting(n) && h('p', { class: 'note warm' }, '有一項成分太長，可能少了逗號。\n請對照包裝補上。')].filter(Boolean))
      checked.hidden = !n.length
      acid.hidden = !!n.length
    }
    look()
    const rare = C.isOccasional(f), medicine = f.category === 'medicine'
    return [card(field('品名', f.name, v => { f.name = v }), select('種類', f.category, C.CATEGORY, v => { f.category = v; draw() })),
      f.category !== 'device' && card(head('成分'), aiOn() && !medicine && (busy.text ? h('p', { class: 'note strong', role: 'status' }, busy.text) : pair(btn('用品名查', search, 'quiet'), btn('拍成分表', scan, 'quiet'))), field('成分，用逗號隔開', f.text, v => { f.text = v; if (f.checked && v !== raw) { f.checked = false; checked.querySelector('input').checked = false } look() }, { rows: 4, hint: '沒有可以不填' }), warn, checked, acid),
      fineCard(f, draw), !rare && f.fine !== false && f.acid !== 'yes' && whenCard(f.category, f, draw), rare && note('會照當天膚況自動挑，不是每天都用。')]
  }, () => {
    const run = d => { result = A.saveForm(d, today(), p?.id, f) }
    run(structuredClone(db))
    if (change(run) === false) return false
    told(result.id, result.why)
  })
  return !!ok && !!result && !result.why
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

// ---------- 設定 ----------
let build = ''
function mePage() {
  return ['設定', `從 ${C.display(snap.profile.startDay)} 開始`, card(rowLink('體重目標', () => bodySheet()), rowLink('個人資料', () => go('profile')), rowLink('自動估熱量', () => go('ai'), null, aiOn() ? '使用中' : '還沒接上')), card(rowLink('女神新知', () => go('tips')), rowLink('歷史策略', () => go('versions'), null, '保養計畫的每次調整，可以撤回')), card(rowLink('備份和匯出', () => go('backup'), null, db.settings.lastBackup ? `上次備份 ${C.short(db.settings.lastBackup)}` : '還沒有備份過'), rowLink('隱私', () => go('privacy'))), note('這裡幫你記錄和整理，不能診斷，也不能代替醫師。' + (build ? `\n目前版本 ${build}` : ''))]
}
function profilePage() {
  form ??= { ...structuredClone(snap.profile), traitText: snap.profile.traits.join('\n') }
  const p = form
  return ['個人資料', '這是起點，之後以每天的紀錄為準',
    card(head('肌膚特質'), field('一行寫一項', p.traitText, v => { p.traitText = v }, { rows: 9 }), note('只存在手機，不會送給 AI。')),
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
const privacyPage = () => ['隱私', '紀錄都存在這支手機', card(head('資料放在哪裡'), note('紀錄和照片只存在這支手機的這個圖示裡。\n程式只能連到 Google Gemini，沒有設定金鑰就完全不會連。\n資料沒有另外加密，靠手機的螢幕鎖保護。')), card(head('什麼時候會離開手機'), note('只有三種，都要你自己按或同意。\n一是估餐點熱量，二是查成分或拍包裝，三是「備份和匯出」。\n體重、身高、膚況、處方和肌膚照片都不會送給 AI。')), db.chat.length > 0 && card(head('以前和 AI 的對話'), note(`AI 助理已經拿掉，手機裡還留著 ${db.chat.length} 則對話。`), btn('刪除對話', async () => { if (await confirmBox('要刪除對話嗎？', '刪除後無法復原，其他紀錄不受影響。', '刪除', true)) change(d => { d.chat = [] }) }, 'quiet')), card(head('給 AI 的紀錄'), db.copies.length ? [...db.copies].reverse().slice(0, 20).map(c => info(C.short(c.day), c.text)) : note('還沒有紀錄。')),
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
    await sheet('備份準備好了', `大小約 ${Math.max(0.1, blob.size / 1048576).toFixed(1)} MB，已經加密`, () => [card(para('按「存檔」，再選「儲存到檔案」。\n建議放在 iCloud 雲碟，手機壞掉也找得到。'))], async () => { ok = await deliver(blob, `女神計劃備份_${day}.skinbackup`); return ok }, '存檔')
    if (ok) { change(d => { d.settings.lastBackup = day }); toast('備份完成') }
  } catch (e) { say(`備份沒有完成。\n${e.message}`) }
}
const backupPage = () => ['備份和匯出', db.settings.lastBackup ? `上次備份 ${C.short(db.settings.lastBackup)}` : '還沒有備份過',
  card(head('加密備份'), btn('備份', backup), btn('從備份還原', importFile, 'quiet'), db.settings.backupPassword && link('換備份密碼', async () => { const pw = await askPassword('換備份密碼', '新密碼只用在之後的備份。\n舊的備份檔還是用舊密碼。', true); if (pw) { change(d => { d.settings.backupPassword = pw }); toast('已儲存') } }), note('包含所有紀錄和照片。\n密碼存在這支手機，下次不用再打，還原到新手機時才要輸入。')),
  card(head('匯出膚況紀錄'), btn('匯出', async () => { if (await deliver(new Blob([C.toCSV(db)], { type: 'text/csv' }), `膚況紀錄_${today()}.csv`)) toast('已匯出') }, 'quiet'), note('可以用 Excel 開，看診時也能給醫師看。\n這個檔案沒有加密，請小心保管。'))]

/** 用同一套規則算出每種膚況要用什麼，所以一定和每天的安排一致。 */
const CASES = [['平穩，沒有特別狀況', {}], ['平穩，有粉刺', { texture: 3 }], ['平穩，有痘印', { marks: 3 }], ['平穩，長了痘痘', { newAcne: 2, inflamedAcne: 1 }], ['乾燥 3 級', { dryness: 3 }], ['泛紅 3 級，或微微發癢', { redness: 3 }], ['乾燥或泛紅 4 級以上', { dryness: 4, redness: 4 }], ['刺痛 2 級以上、脫皮或有傷口', { sting: 3, peeling: true }]]
function guidePage() {
  const base = { ...A.emptyLog(today()), dryness: 1, redness: 0, itch: 0, sting: 0, texture: 0, marks: 0, newAcne: 0, inflamedAcne: 0, wound: false, peeling: false, procedure: false }, day = snap.acidEarliest > today() ? snap.acidEarliest : today()
  const plan = more_ => { const logs = [3, 2, 1, 0].map(n => ({ ...base, ...(n ? {} : more_), day: C.addDays(day, -n) })); return C.buildRoutine(new C.Snapshot({ ...snap, day, logs, usages: [], completions: [], reactions: [] })) }
  const list = a => h('ol', { class: 'steps' }, a.map(t => h('li', {}, spaced(t)))), usual = plan({}), fixed = usual.evening.filter(i => !i.optional && !i.picked), azelaic = snap.products.some(p => snap.isAzelaic(p) && !bad(p))
  return ['我的保養標準', '用你現在有的保養品算出來的',
    card(head('五個原則'), list(['每天固定洗臉和擦乳液，早上加防曬。', '一晚只加一項，不把全部都擦上去。', '酸類一週最多一次，擦酸那晚洗臉改用無酸的。', '皮膚明顯刺激時，只留基本保養。', '新產品一次只測一種，先試 7 天。'])),
    card(head('每天早上'), list(usual.morning.map(i => i.name + (i.optional ? '（可省略）' : '')))),
    card(head('每天晚上'), list(fixed.map(i => i.name))),
    card(head('晚上再加哪一項'), note('粗體是那晚多加的，照編號的順序用。'), CASES.map(([t, m]) => { const r = plan(m); return h('div', { class: 'case' }, h('div', { class: 'head' }, h('p', { class: 'text bold' }, t), tag(C.MODE[r.mode], ['repair', 'soothe'].includes(r.mode) ? 'warm' : '')), r.mode === 'repair' && note('不加任何一項，只留基本保養。'), h('ol', { class: 'steps small' }, r.evening.map(i => h('li', { class: i.picked ? 'bold' : '' }, spaced(i.name + (i.id === 'spot' ? '，只擦痘痘' : '')))))) })),
    azelaic && card(head('杜鵑花酸'), list(['開始前，先問過醫師或藥師。', '膚況平穩的晚上才排，先隔一天擦一次。', '前兩週不排其他酸類。', '刺痛、脫皮或明顯泛紅就停，恢復 3 天後再排。', '醫師說可以每晚擦，滿兩週後才改。'])),
    note('面膜和儀器都可以跳過，同一項也不會連著用。\n順序照你在「保養」頁排的，實際以當天的安排為準。')]
}

const PAGES = { guide: guidePage, me: mePage, ai: aiPage, tips: tipsPage, product: productPage, profile: profilePage, versions: versionsPage, sources: sourcesPage, privacy: privacyPage, backup: backupPage }

// ---------- 開始 ----------
/** 打開或回到前景時：換日、更新成效、補做到期的分析。 */
function wake() {
  if (!db?.profile) return render()
  refresh()
  const day = today()
  let message = null
  const draft = structuredClone(db), touched = C.refreshEvaluations(draft, C.Snapshot.load(draft, day)), due = A.dueAnalyses(draft, day)
  if (draft.profile && A.notePlan(draft, day) || touched || due.length) {
    change(d => { C.refreshEvaluations(d, C.Snapshot.load(d, day)); for (const k of due) message = A.analyze(d, day, k) ?? message })
    if (message) say(message)
  }
  catchUp()
}
let seenDay = today()
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (seenDay !== today()) { seenDay = today(); view.day = null; wake() } else { refreshIfIdle(); catchUp() } } })
const refreshIfIdle = () => { if (!document.querySelector('dialog[open]') && !['TEXTAREA', 'INPUT'].includes(document.activeElement?.tagName)) refresh() }

// 斷食的時間每分鐘更新一次。
setInterval(() => { if (document.visibilityState === 'visible' && db?.profile && [0, LOGS].includes(view.tab) && !view.stack.length && B.fastState(db.fasts, Date.now()).mode !== 'none') refreshIfIdle() }, 60000)

const broken = () => app.replaceChildren(h('main', { class: 'page' }, h('h1', {}, '女神計劃'), card(para('資料打不開。\n請把這個畫面關掉，再從圖示重新打開。\n還是不行的話，用備份檔還原。'), btn('從備份還原', importFile, 'quiet'))))
history.replaceState({ depth: 0 }, '')
try { sources = (await (await fetch('knowledge.json')).json()).sources } catch { sources = [] }
try { tips = (await (await fetch('tips.json')).json()).tips } catch { tips = [] }
try { db = await S.loadState(); wake() } catch { db ??= S.emptyDB(); broken() }
navigator.storage?.persist?.().catch(() => {})
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker
  let had = !!sw.controller, fresh = false
  // 有新版就自己換上。正在填表或拍照時先等，不打斷。
  const swap = async () => { if (!fresh || document.querySelector('dialog[open], .cam')) return; fresh = false; await queue; location.reload() }
  sw.addEventListener('controllerchange', () => { if (had) { fresh = true; swap() } had = true })
  setInterval(swap, 2000)
  sw.register('sw.js').then(r => { document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') r.update().catch(() => {}) }) }).catch(() => {})
  caches.keys().then(k => { build = k.filter(x => x.startsWith('skin-')).at(-1)?.slice(5) ?? '' }).catch(() => {})
}
