// 體重、熱量和 168 的計算與安全規則。只看傳進來的資料，不連網路，也不會送給 AI。
// 門檻寫死在程式裡，畫面、設定和 AI 的回答都改不到。
import { addDays, daysSince, short } from './core.js'

export const LIMIT = Object.freeze({ minBMI: 18.5, healthyBMI: 24, weekKG: 0.5, weekPart: 0.01, gap: 500, gapPart: 0.25, gentleGap: 300, gentlePart: 0.15, kcalPerKG: 7700, female: 1200, male: 1500, fastHours: 16, tooLongHours: 18, restDays: 3 })
export const ACTIVITY = { 1.2: '大多坐著', 1.375: '每週運動 1 到 3 天', 1.55: '每週運動 4 到 5 天' }
/** 任何一項是「有」或還沒回答，就只做紀錄。 */
export const CHECKS = { diabetes: '糖尿病，或正在用降血糖的藥', meds: '要配餐或固定時間吃的藥，或不確定', eating: '飲食失調，或會催吐、用瀉藥、用斷食補償吃太多', loss: '最近沒有刻意卻瘦很多，或連續幾天幾乎吃不下', doctor: '慢性病治療中，或醫師要求固定進食' }

/** 十進位進位到小數一位，避免浮點誤差多進 0.1。 */
const ceil1 = x => Math.ceil(Number((x * 10).toFixed(6))) / 10
export const minWeight = cm => ceil1(LIMIT.minBMI * (cm / 100) ** 2)
export const bmiOf = (kg, cm) => kg / (cm / 100) ** 2

/** 算熱量和速度。gentle 是體重已經在健康範圍時用的溫和版。 */
export function calc({ sex, age, heightCM, weightKG, targetKG, activity, days }, gentle = false) {
  const bmr = 10 * weightKG + 6.25 * heightCM - 5 * age + (sex === 'male' ? 5 : -161), tdee = bmr * activity, floor = Math.max(bmr, LIMIT[sex]), none = { kcal: null, weeklyKG: null, daysNeeded: null }, base = { bmr, tdee, floor }, low = LIMIT.minBMI * (heightCM / 100) ** 2 - 1e-9
  if (weightKG < low) return { ...base, ...none, verdict: 'underweight' }
  if (targetKG < low) return { ...base, ...none, verdict: 'tooLow' }
  if (targetKG >= weightKG) return { ...base, ...none, kcal: Math.max(tdee, floor), verdict: 'maintain' }
  const need = LIMIT.kcalPerKG * (weightKG - targetKG) / days
  const cap = Math.max(0, Math.min(gentle ? LIMIT.gentleGap : LIMIT.gap, (gentle ? LIMIT.gentlePart : LIMIT.gapPart) * tdee, LIMIT.kcalPerKG * Math.min(LIMIT.weekKG, weightKG * LIMIT.weekPart) / 7, tdee - floor)), gap = Math.min(need, cap)
  if (gap <= 0) return { ...base, kcal: null, weeklyKG: 0, daysNeeded: null, verdict: 'tooFast' }
  return { ...base, kcal: tdee - gap, weeklyKG: gap * 7 / LIMIT.kcalPerKG, daysNeeded: LIMIT.kcalPerKG * (weightKG - targetKG) / gap, verdict: need > cap + 1e-9 ? 'tooFast' : 'ok' }
}

const mean = a => a.reduce((x, y) => x + y, 0) / a.length
/** 某一天往前 7 天的平均。少於 3 天就不算。 */
export function average(weights, day, back = 0) {
  const end = addDays(day, -back), from = addDays(end, -6), w = weights.filter(x => x.day >= from && x.day <= end)
  return w.length >= 3 ? mean(w.map(x => x.kg)) : null
}
export const latest = (weights, day) => [...weights].filter(x => x.day <= day).sort((a, b) => (a.day < b.day ? -1 : 1)).at(-1)
export const plusMonths = (day, n) => { const [y, m, d] = day.split('-').map(Number), last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate(); return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10) }

/** 當天吃的合計。沒有估到的餐另外算，不當成沒吃。 */
export function intake(diets, day) {
  const meals = diets.filter(x => x.day === day && x.title), known = meals.filter(x => x.kcalHigh != null)
  return { meals: meals.length, unknown: meals.length - known.length, low: known.reduce((a, x) => a + x.kcalLow, 0), high: known.reduce((a, x) => a + x.kcalHigh, 0), protein: known.reduce((a, x) => a + (x.proteinG ?? 0), 0) }
}

/** 現在的計畫。state：missing 還沒填、ask 還沒回答健康狀況、record 只做紀錄、underweight、paused、tooLow、maintain、lose。 */
export function bodyPlan(db, day) {
  const b = db.profile?.body, now = latest(db.weights, day)
  if (!b?.heightCM || !b.birthYear || !b.targetKG || !now) return { state: 'missing' }
  const kg = average(db.weights, day) ?? now.kg, age = Number(day.slice(0, 4)) - b.birthYear, low = LIMIT.minBMI * (b.heightCM / 100) ** 2, base = { kg, latest: now, bmi: bmiOf(kg, b.heightCM), minKG: minWeight(b.heightCM), target: b.targetKG, deadline: b.deadline }
  if (age < 19) return { ...base, state: 'record', why: '未成年或剛滿 18 歲，體重要由醫師評估' }
  if (db.profile.pregnancyRelated === true) return { ...base, state: 'record', why: '懷孕、備孕或哺乳時不減重，也不斷食' }
  const yes = Object.keys(CHECKS).find(k => b.checks?.[k] === true)
  if (yes) return { ...base, state: 'record', hideKcal: yes === 'eating' || b.checks.eating === true, why: '你的健康狀況要先由醫師或營養師評估' }
  if (db.profile.pregnancyRelated == null || Object.keys(CHECKS).some(k => b.checks?.[k] == null)) return { ...base, state: 'ask' }
  // 單日數字也低於健康範圍時就先停，不等平均。
  if (kg < low || now.kg < low) return { ...base, state: 'underweight' }
  const days = Math.max(1, daysSince(b.deadline ?? plusMonths(day, 2), day)), gentle = base.bmi < LIMIT.healthyBMI, c = calc({ sex: b.sex, age, heightCM: b.heightCM, weightKG: kg, targetKG: b.targetKG, activity: Number(b.activity), days }, gentle)
  const keep = Math.max(c.tdee, c.floor), protein = Math.round(kg * 1.1), more = { ...base, ...c, gentle, days, protein }, why = pauseReason(db, day, c.floor)
  if (why) return { ...more, state: 'paused', kcal: keep, why }
  if (c.verdict === 'tooLow') return { ...more, state: 'tooLow', kcal: keep }
  if (c.verdict === 'maintain') return { ...more, state: 'maintain', kcal: keep }
  if (c.kcal == null) return { ...more, state: 'maintain', kcal: keep, noGap: true }
  return { ...more, state: 'lose', date: addDays(day, Math.ceil(c.daysNeeded)), byDeadline: Math.min(kg - b.targetKG, c.weeklyKG * days / 7) }
}
/** 掉太快、吃太少或身體不舒服時，先停下來。 */
export function pauseReason(db, day, floor) {
  const rest = db.settings.bodyRest
  if (rest && rest.until >= day) return `你回報過${rest.why}，${short(rest.until)} 前先正常吃`
  const [a, b, c] = [14, 7, 0].map(n => average(db.weights, day, n))
  if (a != null && b != null && c != null && (a - c) / 2 > Math.min(LIMIT.weekKG, a * LIMIT.weekPart) + 1e-9) return `這兩週平均每週掉 ${((a - c) / 2).toFixed(1)} 公斤，瘦得太快`
  const from = addDays(day, -6), few = (db.foodDays ?? []).filter(x => x.complete && x.day >= from && x.day <= day).filter(x => { const i = intake(db.diets, x.day); return i.meals && !i.unknown && i.high < floor })
  return few.length >= 3 ? '最近 7 天有 3 天吃得太少' : null
}
export const canFast = p => ['lose', 'maintain', 'tooLow'].includes(p.state)

// ---------- 168 ----------
/** 每一筆是一段斷食：end 是最後一口，start 是下一次開始吃。時間用毫秒。 */
export function fastState(fasts, now) {
  const f = [...fasts].sort((a, b) => a.end - b.end).at(-1), hour = 36e5
  if (!f) return { mode: 'none' }
  if (f.start != null) { const h = (now - f.start) / hour; return h > 20 ? { mode: 'none', last: f } : { mode: 'eating', since: f.start, hours: h, until: f.start + 8 * hour, last: f } }
  const h = (now - f.end) / hour
  // 太久沒有紀錄，多半是忘了按，不當成還在斷食。
  if (h > 30) return { mode: 'none', last: f }
  return { mode: 'fasting', since: f.end, hours: h, until: f.end + LIMIT.fastHours * hour, done: h >= LIMIT.fastHours, tooLong: h >= LIMIT.tooLongHours, last: f }
}
export const fastHistory = (fasts, n = 7) => [...fasts].filter(f => f.start != null).sort((a, b) => a.end - b.end).slice(-n).map(f => ({ ...f, hours: (f.start - f.end) / 36e5 }))

// ---------- 身體不舒服 ----------
export const SEVERE = { chest: '胸痛', breath: '呼吸困難', faint: '昏倒或意識不清', seizure: '抽搐', both: '心悸又頭暈' }
export const MILD = { dizzy: '頭暈', shaky: '發抖或冒冷汗', heart: '心跳很快', weak: '很虛弱', vomit: '一直吐或拉肚子' }
export const SEVERE_TEXT = '請立刻撥打 119，不要自己開車，也不要等吃了東西再看。\n意識不清時，不要餵食或餵水。'
export const MILD_TEXT = '先停止斷食，坐下來休息，喝水並吃點東西。\n沒有緩解或常常發生，請去看醫師。\n喝了就吐、尿很少或站起來一直暈，今天就要就醫。'
export function careText(q) {
  if (!/(斷食|168|沒吃|餓|減肥|減重|瘦身)/.test(q)) return null
  const t = q.replace(/(沒有|沒|不會|不)(頭暈|心悸|暈|昏倒|抽搐|胸痛|發抖|吐)/g, '')
  if (/(昏倒|昏厥|暈倒|意識不清|抽搐|胸痛|胸悶)/.test(t) || (/心悸/.test(t) && /暈/.test(t))) return SEVERE_TEXT
  return /(頭暈|很暈|暈眩|心悸|發抖|冒冷汗|手抖|無力|一直吐)/.test(t) ? MILD_TEXT : null
}
/** AI 的回答不能叫人餓肚子。回傳原因，null 代表通過。 */
export function bodyViolation(text) {
  for (const line of text.split(/[。\n！!？?；;]/)) {
    if (/(不要|不可|不能|不建議|別|避免|勿|不應|不宜|危險|不適合|低於|少於)/.test(line)) continue
    const h = line.match(/(斷食|禁食|不吃).{0,8}?(\d+)\s?(個)?小時/), k = line.match(/(\d[\d,]{2,4})\s?(到|至|~|-)?\s?[\d,]*\s?(大卡|卡路里|kcal|卡)/i)
    if (h && Number(h[2]) > LIMIT.fastHours) return '叫你斷食太久'
    if (/(斷食|禁食|不吃).{0,6}([1-9一二兩三四五六七]\s?(整)?天|整天)/.test(line)) return '叫你斷食太久'
    if (k && /(每天|一天|每日|全天|一整天).{0,14}(吃|攝取|控制|熱量|總)/.test(line) && !/(少|減|缺口|消耗)/.test(line) && Number(k[1].replace(',', '')) < LIMIT.female) return '建議的熱量太低'
    if (/(催吐|瀉藥|減肥藥|利尿劑)/.test(line)) return '提到不安全的減重方法'
  }
  return null
}
