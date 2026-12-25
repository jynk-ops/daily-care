// 使用者的每個動作。直接改傳進來的資料，不能做的就丟出原因。
import * as C from './core.js'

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
  C.applyChange(db, { title: `加入${p.name}`, reason: `你在「今日」加到${C.SLOT[slot]}。`, observeDays: 14, stopCondition: '刺痛、搔癢或泛紅就停用', successCriteria: '14 天沒有刺激反應', change: { action: 'add_product', productID: id, slot, exact: true } }, s, '你', true)
}
/** 拿不到成分表的產品，由使用者說明。acid：no 沒有、unknown 不確定、yes 有。 */
export function confirmNoLabel(db, day, id, { acid, fine, slots = [] }) {
  if (!['no', 'unknown', 'yes'].includes(acid)) throw new Error('請先選有沒有酸類。')
  const p = find(db, id)
  const why = C.usabilityIssues({ ...p, noLabel: { acid }, status: 'active', ingredientsConfirmed: true, toleranceConfirmed: true }, snapOf(db, day))[0]
  if (why && acid !== 'yes') throw new Error(`現在還不能每天用：${why}。`)
  p.noLabel = { acid, on: day }
  p.isPlaceholder = false
  if (snapOf(db, day).isStrong(p)) { Object.assign(p, { ingredientsConfirmed: false, status: 'paused', pauseReason: '含酸類或刺激性成分' }); return }
  Object.assign(p, { ingredientsConfirmed: true, toleranceConfirmed: !!fine, usedBefore: !!fine, pauseReason: '' })
  if (!fine) { Object.assign(p, { status: 'patchTest', patchTestStart: day }); return }
  p.status = 'active'
  if (p.category !== 'mask') for (const slot of slots) if (!C.usedIn(snapOf(db, day), slot, p)) addToSlot(db, day, slot, id)
}
export function removeFromSlot(db, day, slot, id) {
  const p = find(db, id)
  C.applyChange(db, { title: `拿掉${p.name}`, reason: `你在「今日」從${C.SLOT[slot]}拿掉。`, observeDays: 14, stopCondition: '', successCriteria: '膚況維持穩定', change: { action: 'remove_step', productID: id, slot } }, snapOf(db, day), '你', true)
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
  if (strong) throw new Error('酸類和刺激性成分不能直接恢復。\n皮膚穩定後，「AI 助理」的每週分析會提出建議，再由你確認。')
  if (!p.toleranceConfirmed) throw new Error('要先完成局部測試，或打開「確認耐受」。')
  if (s.steps.some(st => st.productIDs.includes(id))) { p.status = 'active'; p.pauseReason = ''; return }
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
  const s = snapOf(db, day), q = db.chat[i].text, why = extra.byApp ? null : C.checkPasted(text, s), base = { id: C.newID(), day, at: C.nowStamp(), fromUser: false }
  db.chat.splice(i + 1, 0, why ? { ...base, ...byRule(q, s), notice: 'Gemini 的回答不符合安全規則，所以改用規則回答。' } : { ...base, text, evidence: [], model: extra.byApp ? undefined : 'Gemini', productIDs: extra.productIDs, byApp: extra.byApp })
}
/** AI 沒有回答成功時，用規則回答。 */
export function answerByRule(db, day, questionID, notice) {
  const i = db.chat.findIndex(m => m.id === questionID)
  if (i >= 0) db.chat.splice(i + 1, 0, { id: C.newID(), day, at: C.nowStamp(), fromUser: false, ...byRule(db.chat[i].text, snapOf(db, day)), notice })
}

/** 存貼回來的 AI 回答。不符合安全規則就不存。 */
export function savePasted(db, day, q, text) {
  const t = text.trim(), why = t ? C.checkPasted(t, snapOf(db, day)) : '請先貼上 AI 的回答。'
  if (why) throw new Error(why)
  const base = { day, at: C.nowStamp() }
  db.chat.push({ ...base, id: C.newID(), fromUser: true, text: q }, { ...base, id: C.newID(), fromUser: false, text: t, evidence: [], model: '貼上' })
}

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
