// 使用者的每個動作。直接改傳進來的資料，不能做的就丟出原因。
import * as C from './core.js'
import * as B from './body.js'

const snapOf = (db, day) => C.Snapshot.load(db, day)
const put = (list, x, key = 'id') => { const i = list.findIndex(y => y[key] === x[key]); if (i < 0) list.push(x); else list[i] = x }
const find = (db, id) => { const p = db.products.find(x => x.id === id); if (!p) throw new Error('這項產品已經刪除。'); return p }

export const emptyLog = day => ({ day, areas: [], types: [], alarms: [], note: '', procedureNote: '' })

export function toggleStep(db, day, slot, item) {
  const id = `${day}-${slot}-${item.id}`, s = snapOf(db, day)
  if (db.completions.some(c => c.id === id)) {
    db.completions = db.completions.filter(c => c.id !== id)
    if (item.productID) db.usages = db.usages.filter(u => u.id !== `${day}-${slot}-${item.productID}`)
  } else {
    db.completions.push({ id, day, slot, stepID: item.id, productID: item.productID, doneAt: C.nowStamp() })
    if (item.productID) put(db.usages, s.usage(day, slot, item.productID, item.category === 'acid' ? s.product(item.productID)?.areas ?? '' : '全臉'))
  }
}
/** 一次打卡全部。酸類一定要自己打卡。 */
export function completeAll(db, day, slot) {
  for (const i of C.buildRoutine(snapOf(db, day))[slot]) if (i.category !== 'acid' && !db.completions.some(c => c.id === `${day}-${slot}-${i.id}`)) toggleStep(db, day, slot, i)
}
/** 計畫外的使用。安全規則要看得到，才不會疊加。 */
export function toggleExtraUse(db, day, productID, hour) {
  const used = db.usages.some(u => u.day === day && u.productID === productID)
  if (used) db.usages = db.usages.filter(u => !(u.day === day && u.productID === productID))
  else db.usages.push(snapOf(db, day).usage(day, hour < 15 ? 'morning' : 'evening', productID))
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
  Object.assign(p(), { toleranceConfirmed: fine, usedBefore: fine })
  if (['adverse', 'finished', 'expired'].includes(was)) { p().status = was; p().ingredientsConfirmed = listed ? !!f.checked : !!f.acid; return done(`目前是${C.STATUS[was]}`) }
  if (snapOf(db, day).isStrong(p())) { Object.assign(p(), { ingredientsConfirmed: listed && !!f.checked, status: 'paused', pauseReason: '含酸類或刺激性成分' }); return done('含酸類或刺激性成分，不能每天用') }
  if (listed ? !f.checked : !f.acid) return done(listed ? '成分還沒對照包裝' : '還沒選有沒有酸類')
  Object.assign(p(), { ingredientsConfirmed: true, pauseReason: '', status: 'active' })
  if (f.fine === false) { Object.assign(p(), { status: 'patchTest', patchTestStart: day }); return done(`要先做 ${C.RULE.patchTestDays} 天局部測試`) }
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
export function removeFromSlot(db, day, slot, id) {
  const p = find(db, id)
  C.applyChange(db, { title: `拿掉${p.name}`, reason: `你從${C.SLOT[slot]}拿掉。`, observeDays: 14, stopCondition: '', successCriteria: '膚況維持穩定', change: { action: 'remove_step', productID: id, slot } }, snapOf(db, day), '你', true)
}

export function saveLog(db, log, life, sleep) {
  put(db.logs, { ...log, updatedAt: C.nowStamp() }, 'day')
  if (life.stress != null || life.exerciseMinutes != null || life.period != null) put(db.lifestyles, life, 'day')
  else db.lifestyles = db.lifestyles.filter(x => x.day !== life.day)
  if (sleep.hours != null || sleep.quality != null) put(db.sleeps, sleep, 'day')
  else db.sleeps = db.sleeps.filter(x => x.day !== sleep.day)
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
    if (status === 'patchTest' && strong) {
      if (day < s.acidEarliest) throw new Error(`${C.short(s.acidEarliest)} 前是修護期，酸類先不要測試。`)
      if (C.assess(s).irritation.length) throw new Error('皮膚還在刺激狀態，酸類先不要測試。')
    }
    p.status = status
    if (status === 'patchTest') p.patchTestStart = day
    if (status !== 'paused') p.pauseReason = ''
    return
  }
  if (!p.ingredientsConfirmed) throw new Error('要先核對成分表，才能改成正常使用。')
  if (strong && p.category === 'medicine') throw new Error('這項藥膏要照醫師說的用。\nApp 不會排時間，擦了請記「今天用了」。')
  if (strong) throw new Error('酸類和刺激性成分不能直接恢復。\n皮膚穩定後，「AI 助理」的每週分析會提出建議，再由你確認。')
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
  else Object.assign(p, { status: 'patchTest', patchTestStart: day })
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
  if (snapOf(db, day).isStrong(p)) Object.assign(p, { status: 'paused', pauseReason: '測試完成，等你同意恢復' })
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
export function deleteProduct(db, day, id) {
  const s = snapOf(db, day)
  if (s.reactions.some(r => r.productID === id && r.resolvedOn == null)) throw new Error('這項還有沒恢復的不良反應。\n請先按「已恢復」，再刪除。')
  if (s.steps.some(st => st.productIDs.includes(id))) throw new Error('這項還在目前的保養計畫裡。\n請先改成暫停使用，或補上實際產品。')
  db.products = db.products.filter(p => p.id !== id)
  db.ingredients = db.ingredients.filter(i => i.productID !== id)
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

// ---------- 對話 ----------
export function ask(db, day, q) {
  const a = C.answer(q, snapOf(db, day)), base = { day, at: C.nowStamp() }
  db.chat.push({ ...base, id: C.newID(), fromUser: true, text: q }, { ...base, id: C.newID(), fromUser: false, text: a.text, evidence: a.evidence })
  if (db.chat.length > 400) db.chat = db.chat.slice(-400)
}
/** 問 AI 時先存問題，回答來了再補上。 */
export function askAI(db, day, q) {
  const id = C.newID()
  db.chat.push({ id, day, at: C.nowStamp(), fromUser: true, text: q })
  if (db.chat.length > 400) db.chat = db.chat.slice(-400)
  return id
}
const byRule = (q, s) => { const r = C.answer(q, s); return r.text.startsWith(C.NEEDS_AI) ? { text: '這一題規則沒辦法回答，要等 AI 能用時再問。', evidence: [] } : r }
/** AI 的回答要先過安全規則。沒過就改用規則的答案。 */
export function answerAI(db, day, questionID, text, extra = {}) {
  const i = db.chat.findIndex(m => m.id === questionID)
  if (i < 0) return
  const s = snapOf(db, day), q = db.chat[i].text, why = extra.byApp ? null : C.checkPasted(text, s) ?? B.bodyViolation(text), base = { id: C.newID(), day, at: C.nowStamp(), fromUser: false }
  db.chat.splice(i + 1, 0, why ? { ...base, ...byRule(q, s), notice: 'Gemini 的回答不符合安全規則，所以改用規則回答。' } : { ...base, text, evidence: [], model: extra.byApp ? undefined : 'Gemini', productIDs: extra.productIDs, byApp: extra.byApp })
}
/** AI 沒有回答成功時，用規則回答。 */
export function answerByRule(db, day, questionID, notice) {
  const i = db.chat.findIndex(m => m.id === questionID)
  if (i >= 0) db.chat.splice(i + 1, 0, { id: C.newID(), day, at: C.nowStamp(), fromUser: false, ...byRule(db.chat[i].text, snapOf(db, day)), notice })
}

/** 存貼回來的 AI 回答。不符合安全規則就不存。 */
export function savePasted(db, day, q, text) {
  const t = text.trim(), unsafe = t && B.bodyViolation(t), why = t ? C.checkPasted(t, snapOf(db, day)) ?? (unsafe ? `這段內容${unsafe}，不符合安全規則，所以沒有存。` : null) : '請先貼上 AI 的回答。'
  if (why) throw new Error(why)
  const base = { day, at: C.nowStamp() }
  db.chat.push({ ...base, id: C.newID(), fromUser: true, text: q }, { ...base, id: C.newID(), fromUser: false, text: t, evidence: [], model: '貼上' })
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
export const toggleDay = (db, key, x) => { db[key] = db[key].some(y => y.day === x.day) ? db[key].filter(y => y.day !== x.day) : [...db[key], x] }

/** 自己標記照片外觀。 */
export function markPhoto(db, photo, feature, level) {
  let a = db.photoAnalyses.find(x => x.photoID === photo.id)
  if (!a) db.photoAnalyses.push(a = { id: C.newID(), day: photo.day, photoID: photo.id, engine: '自己標記', findings: [] })
  a.findings = a.findings.filter(f => f.feature !== feature)
  if (level) a.findings.push({ feature, level, note: '', correctedByUser: true })
}
export function deletePhoto(db, id) {
  db.photos = db.photos.filter(p => p.id !== id)
  db.photoAnalyses = db.photoAnalyses.filter(a => a.photoID !== id)
}
