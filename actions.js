// 使用者的每個動作。直接改傳進來的資料，不能做的就丟出原因。
import * as C from './core.js'
import * as B from './body.js'
import { filled } from './report.js'

const snapOf = (db, day) => C.Snapshot.load(db, day)
const put = (list, x, key = 'id') => { const i = list.findIndex(y => y[key] === x[key]); if (i < 0) list.push(x); else list[i] = x }
const find = (db, id) => { const p = db.products.find(x => x.id === id); if (!p) throw new Error('這項產品已經刪除。'); return p }

/** 開始局部測試。已經有一項在測就先排隊，皮膚不舒服時才知道是哪一項。 */
export function startTest(db, day, id) {
  const p = find(db, id), other = db.products.find(x => x.id !== id && x.status === 'patchTest')
  if (C.assess(snapOf(db, day)).irritation.length) {
    Object.assign(p, { status: 'paused', pauseReason: '等皮膚穩定再測試', waiting: true })
    return '皮膚還在刺激狀態，穩定後再按「開始測試」'
  }
  Object.assign(p, other ? { status: 'paused', pauseReason: '等前一項測試完', waiting: true } : { status: 'patchTest', patchTestStart: day, pauseReason: '', waiting: false })
  return other ? `${other.name}測試完再開始，一次只測一種` : `先測試 ${C.RULE.patchTestDays} 天`
}
export const emptyLog = day => ({ day, areas: [], types: [], alarms: [], note: '', procedureNote: '' })

export function toggleStep(db, day, slot, item) {
  const id = `${day}-${slot}-${item.id}`, s = snapOf(db, day)
  const old = db.completions.find(c => c.id === id)
  if (old) {
    // 用打卡當時的產品取消，中途換過產品也不會留下舊的用量。
    db.completions = db.completions.filter(c => c.id !== id)
    if (old.productID) db.usages = db.usages.filter(u => u.id !== `${day}-${slot}-${old.productID}`)
  } else {
    db.completions.push({ id, day, slot, stepID: item.id, productID: item.productID, doneAt: C.nowStamp() })
    if (item.productID) put(db.usages, s.usage(day, slot, item.productID, item.manual ? s.product(item.productID)?.areas ?? '' : '全臉'))
  }
}
/** 把一步往前或往後移一格，之後每天都照這個順序。洗臉和防曬的位置固定。 */
export function moveStep(db, day, slot, id, by) {
  const ids = C.buildRoutine(snapOf(db, day))[slot].filter(i => !C.pinned(i)).map(i => i.id), at = ids.indexOf(id), to = ids[at + by]
  if (at < 0 || to == null) return
  const saved = [...db.settings.order?.[slot] ?? []]
  ids.forEach((x, n) => { if (!saved.includes(x)) saved.splice(n ? saved.indexOf(ids[n - 1]) + 1 : 0, 0, x) })
  saved.splice(saved.indexOf(id), 1)
  saved.splice(saved.indexOf(to) + (by > 0 ? 1 : 0), 0, id)
  db.settings.order = { ...db.settings.order, [slot]: saved }
}
/** 指定今晚要用哪一項，只管今天。 */
export const wantTonight = (db, day, id) => { db.settings.want = { day, id } }
export const resetOrder = (db, slot) => { db.settings.order = { ...db.settings.order, [slot]: [] } }
/** 一次打卡全部。酸類和杜鵑花酸一定要自己打卡。 */
export function completeAll(db, day, slot) {
  for (const i of C.buildRoutine(snapOf(db, day))[slot]) if (!i.manual && !db.completions.some(c => c.id === `${day}-${slot}-${i.id}`)) toggleStep(db, day, slot, i)
}
/** 在早晨或晚間多用了一項計畫外的產品。再按一次就取消。 */
export function toggleExtra(db, day, slot, productID) {
  const id = `${day}-${slot}-${productID}`
  if (db.usages.some(u => u.id === id)) {
    db.usages = db.usages.filter(u => u.id !== id)
    db.completions = db.completions.filter(c => !(c.day === day && c.slot === slot && c.productID === productID))
  } else db.usages.push(snapOf(db, day).usage(day, slot, productID))
}
/** 把一項產品排進早晨或晚間的每日步驟。fine 代表使用者剛確認以前用過沒有不適。 */
export function addToSlot(db, day, slot, id, fine) {
  const p = find(db, id)
  if (fine) p.toleranceConfirmed = p.usedBefore = true
  const s = snapOf(db, day)
  if (fine && C.usedIn(s, slot, p)) return
  C.applyChange(db, { title: `加入${p.name}`, reason: `你加到${C.SLOT[slot]}。`, observeDays: 14, stopCondition: '刺痛、搔癢或泛紅就停用', successCriteria: '14 天沒有刺激反應', change: { action: 'add_product', productID: id, slot, exact: true } }, s, '你', true)
}
/** 設定每天在早晨、晚間用不用。fine 代表使用者剛確認以前用過沒有不適。 */
export function setSlots(db, day, id, slots, fine) {
  if (fine) { const p = find(db, id); p.toleranceConfirmed = p.usedBefore = true }
  for (const slot of ['morning', 'evening']) {
    const s = snapOf(db, day), p = s.product(id)
    if (slots.includes(slot)) { if (!C.usedIn(s, slot, p)) addToSlot(db, day, slot, id) }
    else if (s.plan[slot].some(st => st.productIDs[0] === id)) removeFromSlot(db, day, slot, id)
  }
}
/** 先在複本上試，不成功就維持原樣並回傳原因。 */
function attempt(db, fn) {
  const t = structuredClone(db)
  try { fn(t) } catch (e) { return e.message.replace(/。$/, '') }
  Object.assign(db, t)
  return null
}
/** 一張表存一項產品。產品一定會存下來，不能排進每天時回傳原因。
    acid 是拿不到成分表時由使用者說明：no 沒有、unknown 不確定、yes 有。 */
export function saveForm(db, day, id, f) {
  const was = id ? find(db, id).status : null, pid = saveProduct(db, id, f), p = () => find(db, pid), listed = db.ingredients.some(i => i.productID === pid), done = why => ({ id: pid, why })
  const planned = snapOf(db, day).steps.some(st => st.productIDs.includes(pid)), fine = f.fine === true
  if (!listed && f.acid) p().noLabel = { acid: f.acid, on: day }
  Object.assign(p(), { toleranceConfirmed: fine, usedBefore: fine, settled: f.fine != null })
  if (['adverse', 'finished', 'expired'].includes(was)) { p().status = was; p().ingredientsConfirmed = listed ? !!f.checked : !!f.acid; return done(`目前是${C.STATUS[was]}`) }
  if (snapOf(db, day).isStrong(p())) {
    const known = listed ? !!f.checked : f.acid === 'yes'
    Object.assign(p(), { ingredientsConfirmed: known, status: 'paused', pauseReason: '還沒加入輪替' })
    if (!known) return done('成分還沒對照包裝')
    return done(fine ? join(db, day, pid) : '還沒確認用了有沒有不適')
  }
  if (f.category === 'device') { p().noLabel = { acid: 'no', on: day }; f.acid = 'no' }
  if (listed ? !f.checked : !f.acid) return done(listed ? '成分還沒對照包裝' : '還沒選有沒有酸類')
  Object.assign(p(), { ingredientsConfirmed: true, pauseReason: '', status: 'active' })
  if (f.fine === false) return done(startTest(db, day, pid))
  if (!fine) return done('還沒選以前有沒有用過')
  const why = C.usabilityIssues(p(), snapOf(db, day))[0]
  if (why || C.isOccasional(p())) return done(why ?? null)
  if (!f.slots.length && !planned) return done('還沒選什麼時候用')
  return done(attempt(db, d => setSlots(d, day, pid, f.slots)))
}
/** 從初始資料檔補上清單裡沒有的產品。原本的產品和紀錄都不動。 */
export const missingFrom = (db, seed) => { const key = t => t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''); return seed.products.filter(p => !db.products.some(x => x.id === p.id || key(x.name) === key(p.name))) }
export function addFromSeed(db, seed) {
  const list = missingFrom(db, seed), ids = list.map(p => p.id)
  db.products.push(...structuredClone(list))
  db.ingredients.push(...seed.ingredients.filter(i => ids.includes(i.productID)).map(i => ({ id: C.newID(), ...i })))
}
/** 新版資料檔：補上新產品、更新查到的成分、拿掉指定的產品。自己填過的成分和紀錄都不動。 */
export function seedNews(db, seed) {
  const own = id => db.ingredients.some(i => i.productID === id && !['label', 'official'].includes(i.source))
  return { add: missingFrom(db, seed), update: seed.products.filter(p => p.rev && db.products.some(x => x.id === p.id && (x.rev ?? 0) < p.rev && !(own(p.id) && x.ingredientsConfirmed))), drop: db.products.filter(x => (seed.retired ?? []).includes(x.id)) }
}
/** 自己停用的產品，更新資料時維持停用。 */
const stopped = p => p.status === 'paused' && (p.waiting === true || ['', '沒在用', undefined].includes(p.pauseReason))
/** 更新後會新排進每天保養的產品。 */
export function newDaily(db, day, seed) {
  const t = structuredClone(db), had = snapOf(db, day)
  updateFromSeed(t, day, seed)
  const s = snapOf(t, day)
  return ['morning', 'evening'].flatMap(k => t.products.filter(p => !p.isPlaceholder && C.usedIn(s, k, p) && !(had.product(p.id) && C.usedIn(had, k, had.product(p.id)))).map(p => ({ slot: k, name: p.name })))
}
export function updateFromSeed(db, day, seed) {
  const { update, drop } = seedNews(db, seed)
  addFromSeed(db, seed)
  for (const n of update) {
    const p = find(db, n.id), used = p.toleranceConfirmed || (p.status !== 'adverse' && n.toleranceConfirmed), keep = { toleranceConfirmed: used, usedBefore: p.usedBefore || n.usedBefore, photoFile: p.photoFile, price: p.price, openedOn: p.openedOn, expiresOn: p.expiresOn ?? n.expiresOn, remainingPercent: p.remainingPercent, asked: p.asked, settled: p.settled, nightly: p.nightly, withWash: p.withWash }
    if (['adverse', 'finished', 'expired', 'patchTest'].includes(p.status) || (p.status === 'active' && n.status !== 'active')) keep.status = p.status
    if (stopped(p)) Object.assign(keep, { status: 'paused', pauseReason: p.pauseReason, waiting: p.waiting })
    delete p.noLabel
    Object.assign(p, structuredClone(n), Object.fromEntries(Object.entries(keep).filter(([, v]) => v !== undefined)))
    db.ingredients = db.ingredients.filter(i => i.productID !== n.id)
    db.ingredients.push(...seed.ingredients.filter(i => i.productID === n.id).map(i => ({ ...i, id: C.newID() })))
  }
  for (const p of drop) dropProduct(db, day, p.id)
  // 資料檔指定每天用的，排進對應的時段。
  for (const [id, slot] of seed.daily ?? []) if (db.products.some(p => p.id === id && p.toleranceConfirmed && p.status === 'active') && !C.usedIn(snapOf(db, day), slot, find(db, id))) attempt(db, d => addToSlot(d, day, slot, id))
}
/** 刪掉產品，也從每天的步驟拿掉。用過的紀錄會留著。 */
export function dropProduct(db, day, id) {
  for (const plan of db.plans.filter(x => x.isActive)) for (const k of ['morning', 'evening']) plan[k] = plan[k].map(st => ({ ...st, productIDs: st.productIDs.filter(x => x !== id) })).filter(st => st.productIDs.length || ['cleanser', 'moisturizer', 'sunscreen'].includes(st.category))
  for (const r of db.reactions) if (r.productID === id && r.resolvedOn == null) throw new Error('這項還有沒恢復的不良反應。\n請先按「已恢復」，再刪除。')
  const s = snapOf(db, day), gone = s.product(id)
  if (gone) for (const u of db.usages) if (u.productID === id) u.kind ??= s.kindOf(gone)
  if (gone) for (const c of db.completions) if (c.productID === id) c.name = gone.name
  db.products = db.products.filter(p => p.id !== id)
  db.ingredients = db.ingredients.filter(i => i.productID !== id)
}
/** 還沒回答過「用過有沒有不適」的產品。 */
export const unsettled = s => s.products.filter(p => !(p.isPlaceholder && ['cleanser', 'sunscreen'].includes(p.category)) && p.ingredientsConfirmed && !s.isAzelaic(p) && !p.toleranceConfirmed && !p.settled && !['adverse', 'finished', 'expired', 'patchTest'].includes(p.status))
/** 一次回答：fine 用過沒有不適、new 還沒用過、stop 沒在用。回傳還缺什麼。 */
export function settle(db, day, id, answer) {
  const p = find(db, id)
  p.settled = true
  if (answer === 'stop') { Object.assign(p, { status: 'paused', pauseReason: '沒在用' }); return null }
  if (!p.ingredientsConfirmed) { delete p.settled; return '要先填有沒有酸類' }
  if (answer === 'new') { Object.assign(p, { toleranceConfirmed: false, usedBefore: false }); return startTest(db, day, id) }
  Object.assign(p, { toleranceConfirmed: true, usedBefore: true, waiting: false })
  return join(db, day, id)
}
/** 把能用的產品排進去：每天用的進步驟，酸類、面膜和儀器進輪替。 */
export function join(db, day, id) {
  const p = find(db, id), s = snapOf(db, day)
  if (s.isAzelaic(p)) { if (!p.asked) { p.status = 'paused'; p.pauseReason = '要先問過醫師或藥師'; return p.pauseReason } Object.assign(p, { status: 'active', pauseReason: '' }); return null }
  if (s.isExfoliating(p)) {
    if (p.status === 'active' && s.plan.acid?.userConfirmed) return null
    const old = [p.status, p.pauseReason]
    Object.assign(p, { status: 'paused', pauseReason: '' })
    const why = attempt(db, d => C.applyChange(d, { title: `${p.name}加入輪替`, reason: '你同意加入輪替。', observeDays: 28, stopCondition: '刺痛、脫皮、搔癢或泛紅加重就停用', successCriteria: '4 週後粉刺或痘印減少，而且沒有變乾變紅', change: { action: 'start_acid', productID: id } }, snapOf(d, day), '你', true))
    if (why) Object.assign(find(db, id), { status: 'paused', pauseReason: why || old[1] })
    return why
  }
  if (s.isStrong(p)) { p.status = 'paused'; p.pauseReason = '照醫師說的用'; return p.pauseReason }
  Object.assign(p, { status: 'active', pauseReason: '' })
  if (C.isOccasional(p)) return null
  const slots = p.category === 'sunscreen' ? ['morning'] : ['moisturizer'].includes(p.category) ? ['morning', 'evening'] : ['evening']
  return attempt(db, d => { for (const k of slots) if (!C.usedIn(snapOf(d, day), k, find(d, id))) addToSlot(d, day, k, id) })
}
/** 問過醫師或藥師才排。withWash 是能和含酸潔面同一晚用，nightly 是滿兩週後能每晚擦。 */
export function allowAzelaic(db, day, id, { withWash = false, nightly = false } = {}) { Object.assign(find(db, id), { asked: true, withWash, nightly }); return join(db, day, id) }

export function removeFromSlot(db, day, slot, id) {
  const p = find(db, id)
  C.applyChange(db, { title: `拿掉${p.name}`, reason: `你從${C.SLOT[slot]}拿掉。`, observeDays: 14, stopCondition: '', successCriteria: '膚況維持穩定', change: { action: 'remove_step', productID: id, slot } }, snapOf(db, day), '你', true)
}

/** 膚況一項都沒填就不存，免得空白也被當成回報過。 */
export function saveLog(db, log, life) {
  if (!filled(log)) throw new Error('還沒填任何一項。\n至少填一項膚況再儲存。')
  put(db.logs, { ...log, updatedAt: C.nowStamp() }, 'day')
  if (life.stress != null || life.exerciseMinutes != null || life.period != null) put(db.lifestyles, life, 'day')
  else db.lifestyles = db.lifestyles.filter(x => x.day !== life.day)
}
/** 睡眠記在起床那天。 */
export function saveSleep(db, day, hours, quality) {
  if (hours == null && quality == null) throw new Error('請選睡了幾小時。')
  put(db.sleeps, { day, hours, quality }, 'day')
}
/** 記下今天該做哪些步驟，之後才算得出那天完成多少。 */
export function notePlan(db, day) {
  const r = C.buildRoutine(snapOf(db, day)), steps = ['morning', 'evening'].flatMap(k => r[k].filter(i => !i.optional).map(i => `${k}-${i.id}`)), old = db.careDays.find(x => x.day === day)
  if (old?.steps.join() === steps.join()) return false
  put(db.careDays, { day, steps }, 'day')
  if (db.careDays.length > 400) db.careDays = db.careDays.slice(-400)
  return true
}

export const clearAlarms = db => { db.profile.alarmsClearedAt = C.nowStamp() }
export const resolveReaction = (db, day, id) => { db.reactions.find(r => r.id === id).resolvedOn = day }
export function addReaction(db, day, productID, symptoms, severity, note) {
  if (!symptoms.length) throw new Error('請先選症狀。')
  db.reactions.push({ id: C.newID(), day, productID, symptoms, severity: severity ?? 1, note })
  Object.assign(find(db, productID), { status: 'adverse', toleranceConfirmed: false })
}

// ---------- 保養品 ----------
/** 改成使用中要走安全檢核，其他狀態都能直接改。 */
export function setStatus(db, day, id, status) {
  const s = snapOf(db, day), p = find(db, id), strong = s.isStrong(p)
  if (status !== 'active' || p.status === 'active') {
    if (status === 'patchTest' && C.assess(s).irritation.length) throw new Error('皮膚還在刺激狀態，穩定後再測試。')
    if (status === 'patchTest') {
      const other = db.products.find(x => x.id !== id && x.status === 'patchTest')
      if (other) throw new Error(`${other.name}還在測試。\n一次只測一種，測完再開始。`)
      return void startTest(db, day, id)
    }
    Object.assign(p, { status, waiting: false, pauseReason: status === 'paused' ? '沒在用' : '' })
    return
  }
  if (!p.ingredientsConfirmed) throw new Error('要先核對成分表，才能改成正常使用。')
  if (s.isExfoliating(p) || s.isAzelaic(p)) throw new Error('請回到產品頁，按「加入輪替」。')
  if (strong) throw new Error('這項有刺激性成分，照醫師說的用。\nApp 不會排時間，擦了請記「今天用了」。')
  if (!p.toleranceConfirmed) throw new Error('要先完成局部測試，或打開「確認耐受」。')
  if (C.isOccasional(p) || s.steps.some(st => st.productIDs.includes(id))) { p.status = 'active'; p.pauseReason = ''; return }
  C.applyChange(db, { title: `加入${p.name}`, reason: '你手動加入這項產品。', observeDays: 14, stopCondition: '刺痛、搔癢或泛紅就停用', successCriteria: '14 天沒有刺激反應', change: { action: 'add_product', productID: id } }, s, '你', true)
}
export function confirmIngredients(db, day, id, on) {
  const p = find(db, id), s = snapOf(db, day)
  if (on && !db.ingredients.some(i => i.productID === id)) throw new Error('要先有成分，才能標成已確認。')
  p.ingredientsConfirmed = on
  if (!on) { p.status = 'needsIngredients'; return }
  if (p.status !== 'needsIngredients') return
  if (s.isStrong(p)) Object.assign(p, { status: 'paused', pauseReason: '酸類和刺激性成分要另外同意' })
  else if (p.toleranceConfirmed) setStatus(db, day, id, 'active')
  else startTest(db, day, id)
}
export function confirmTolerance(db, day, id, on) {
  const p = find(db, id)
  p.toleranceConfirmed = on
  p.usedBefore = on
  if (on && p.status === 'patchTest' && !snapOf(db, day).isStrong(p)) setStatus(db, day, id, 'active')
}
export function finishPatchTest(db, day, id) {
  const p = find(db, id)
  if (!p.patchTestStart || C.daysSince(day, p.patchTestStart) < C.RULE.patchTestDays) throw new Error(`局部測試還沒滿 ${C.RULE.patchTestDays} 天。`)
  p.toleranceConfirmed = true
  if (snapOf(db, day).isStrong(p)) Object.assign(p, { status: 'paused', pauseReason: '測試完成，可以加入輪替' })
  else setStatus(db, day, id, 'active')
}
/** 新增或更新成分。成分改過就要重新核對。回傳產品編號。 */
export function saveProduct(db, id, { name, category, text, source = 'user', english }) {
  if (!name.trim()) throw new Error('請先填品名。')
  const old = id && find(db, id)
  const p = old ?? { id: C.newID(), englishName: '', purpose: '', howToUse: '', caution: '', toleranceConfirmed: false, frequency: '', areas: '', pauseReason: '' }
  if (old?.isPlaceholder) p.caution = ''
  delete p.noLabel
  Object.assign(p, { name: name.trim(), category, isPlaceholder: false, ingredientsConfirmed: false, status: 'needsIngredients' })
  if (english && !p.englishName) p.englishName = english
  if (!old) db.products.push(p)
  db.ingredients = db.ingredients.filter(i => i.productID !== p.id)
  C.parseIngredients(text).forEach((x, order) => db.ingredients.push({ id: C.newID(), productID: p.id, name: x.name, concentration: x.concentration, order, source }))
  return p.id
}

// ---------- 分析 ----------
/** 保守調整一次最多自動執行一項。回傳要告訴使用者的話。 */
export function analyze(db, day, kind) {
  const s = snapOf(db, day), a = C.ruleAnalysis(s, kind), r = a.recommendations.find(x => C.canAutoApply(x, s))
  let message = null
  if (r) {
    try {
      C.applyChange(db, r, s, '規則自動調整', false)
      r.status = 'applied'
      message = `已自動執行保守調整：${r.title}。\n可以到「歷史策略」撤回。`
    } catch (e) { message = `有一項保守調整沒有執行成功：${e.message}` }
  }
  db.analyses.push(a)
  return message
}
/** 週六起補做每週分析，每月第一次打開時做每月分析。 */
export function dueAnalyses(db, day) {
  const s = snapOf(db, day), start = s.profile.startDay, sat = C.addDays(day, -(C.weekday(day) % 7)), first = day.slice(0, 7) + '-01', due = []
  if (s.logs.length < 3) return due
  if (day >= C.addDays(start, 7) && !db.analyses.some(a => a.kind === 'weekly' && a.day >= sat)) due.push('weekly')
  if (first > start && !db.analyses.some(a => a.kind === 'monthly' && a.day >= first)) due.push('monthly')
  return due
}
export function decide(db, day, analysisID, id, accept) {
  const r = db.analyses.find(a => a.id === analysisID)?.recommendations.find(x => x.id === id)
  if (r?.status !== 'pending') return
  // 按下同意的當下再檢查一次，分析可能是好幾天前做的。
  if (accept && r.change.action !== 'observe_only') C.applyChange(db, r, snapOf(db, day), '規則建議，你已同意', true)
  r.status = accept ? 'applied' : 'rejected'
}

// ---------- 體態 ----------
export function saveWeight(db, day, kg) {
  if (!(kg >= 25 && kg <= 250)) throw new Error('請填 25 到 250 之間的公斤數。')
  put(db.weights, { day, kg: Math.round(kg * 10) / 10 }, 'day')
}
export function saveBody(db, day, f) {
  const year = Number(day.slice(0, 4)), num = v => Number.parseFloat(v)
  const body = { sex: f.sex, birthYear: num(f.birthYear), heightCM: num(f.heightCM), targetKG: num(f.targetKG), activity: String(f.activity), deadline: f.deadline, checks: { ...f.checks } }
  if (!(body.heightCM >= 120 && body.heightCM <= 220)) throw new Error('身高請填 120 到 220 公分。')
  if (!(body.birthYear >= year - 100 && body.birthYear <= year - 10)) throw new Error('出生年請填西元年，例如 1990。')
  if (!(body.targetKG >= 25 && body.targetKG <= 250)) throw new Error('請填目標體重。')
  if (!body.deadline || C.daysSince(body.deadline, day) < 7) throw new Error('希望達成的日期，至少要在一週之後。')
  const kg = num(f.weightKG)
  if (f.weightKG !== f.oldKG || !db.weights.length) saveWeight(db, day, kg)
  db.profile.body = body
  db.profile.pregnancyRelated = f.pregnancyRelated
}
const lastFast = db => [...db.fasts].sort((a, b) => a.end - b.end).at(-1)
/** 吃完最後一餐，開始算斷食。 */
export function endEating(db, at) {
  const f = lastFast(db)
  if (f && f.start == null) f.end = at
  else if (f && at <= f.start) throw new Error('最後一餐要在第一餐之後。')
  else db.fasts.push({ id: C.newID(), end: at, start: null })
  if (db.fasts.length > 400) db.fasts = db.fasts.slice(-400)
}
export function startEating(db, at) {
  const f = lastFast(db)
  if (!f || f.start != null) return
  if (at <= f.end) throw new Error('第一餐要在上一次吃完之後。')
  f.start = at
}
/** 身體不舒服：停止這次斷食，並休息幾天。 */
export function restBody(db, day, why, at) {
  const f = lastFast(db)
  if (f && f.start == null) { if (at > f.end) f.start = at; else db.fasts = db.fasts.filter(x => x !== f) }
  db.settings.bodyRest = { until: C.addDays(day, B.LIMIT.restDays), why }
}
/** AI 估完之後補上熱量。餐點改過就不套用，自己填過的份數也不蓋掉。 */
export function setMealKcal(db, id, title, r) {
  const m = db.diets.find(x => x.id === id)
  if (!m || m.title !== title) return
  Object.assign(m, { kcalLow: r.kcalLow, kcalHigh: r.kcalHigh, proteinG: r.proteinG, assume: r.assume, factors: { ...r.factors, ...m.factors } })
}
/** 存一餐。day 由使用者選，不從時間猜。last 是那天的最後一餐，會接著算斷食。 */
export function saveMeal(db, m, now) {
  const title = m.title.trim(), at = new Date(`${m.day}T${m.at}`).getTime()
  if (!title) throw new Error('請寫吃了什麼。')
  if (!Number.isFinite(at)) throw new Error('請選日期和時間。')
  if (at > now + 6e4) throw new Error('時間不能比現在晚。')
  const old = db.diets.find(x => x.id === m.id), x = { ...old, id: m.id, day: m.day, at: m.at, title, factors: old?.factors ?? {} }
  if (m.photoFile) x.photoFile = m.photoFile
  if (!old || old.title !== title) {
    for (const k of KCAL) delete x[k]
    // 吃過一樣的，直接用上次估的，不用再問 AI。
    const same = db.diets.findLast(y => y.title === title && y.kcalHigh != null)
    if (same) { for (const k of KCAL) x[k] = same[k]; x.factors = { ...same.factors } }
  }
  put(db.diets, x)
  if (old) return
  const f = lastFast(db)
  if (f && f.start == null && at > f.end) startEating(db, at)
  if (m.last) {
    const g = lastFast(db)
    // 只填到分鐘，同一分鐘剛開始吃時往後算一點。
    endEating(db, Math.max(at, g?.start != null && Math.abs(g.start - at) < 6e4 ? g.start : 0) + 1000)
    if (!db.foodDays.some(y => y.day === m.day)) db.foodDays.push({ day: m.day, complete: true })
  }
}
const KCAL = ['kcalLow', 'kcalHigh', 'proteinG', 'assume']
export const remove = (db, key, test) => { db[key] = db[key].filter(x => !test(x)) }
export const toggleDay = (db, key, x) => { db[key] = db[key].some(y => y.day === x.day) ? db[key].filter(y => y.day !== x.day) : [...db[key], x] }

export function deletePhoto(db, id) {
  db.photos = db.photos.filter(p => p.id !== id)
  db.photoAnalyses = db.photoAnalyses.filter(a => a.photoID !== id)
}
