// 判斷邏輯：安全規則、保養程序、統計、策略、規則回答。
// 只看傳進來的資料，不碰畫面，也不連網路。邏輯和 Sources/SkinCore 相同，有比對測試。

// ---------- 日期 ----------
const utc = d => { const [y, m, n] = d.split('-').map(Number); return Date.UTC(y, m - 1, n) }
const pad = (n, w = 2) => String(n).padStart(w, '0')
export const addDays = (d, n) => new Date(utc(d) + n * 864e5).toISOString().slice(0, 10)
export const daysSince = (a, b) => Math.round((utc(a) - utc(b)) / 864e5)
/** 1 是星期日，7 是星期六。 */
export const weekday = d => new Date(utc(d)).getUTCDay() + 1
export const WEEK = ['日', '一', '二', '三', '四', '五', '六']
export const short = d => { const [, m, n] = d.split('-').map(Number); return `${m}/${n}` }
export const display = d => { const [, m, n] = d.split('-').map(Number); return `${m} 月 ${n} 日 星期${WEEK[weekday(d) - 1]}` }
export const localDay = (t = new Date()) => `${pad(t.getFullYear(), 4)}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`
/** 時間一律存成 2001 年起算的秒數，和原本的格式相同。 */
export const nowStamp = () => Date.now() / 1000 - 978307200
export const newID = () => crypto.randomUUID().toUpperCase()

const maxDay = (a, b) => (a > b ? a : b)
const last = (a, f = () => true) => { for (let i = a.length - 1; i >= 0; i--) if (f(a[i])) return a[i] }
const vals = (a, f) => a.map(f).filter(x => x != null)
const sum = a => a.reduce((x, y) => x + y, 0)
const uniq = a => [...new Set(a)]
const join = a => a.join('、')
/** 剛好在中間時取偶數，和原本的格式化結果一致。 */
export function f1(x) {
  if (Math.abs((x * 4) % 2) === 1) {
    const lo = Math.floor(x * 10)
    return ((lo % 2 === 0 ? lo : lo + 1) / 10).toFixed(1)
  }
  return x.toFixed(1)
}
export const percent = x => `${Math.round(x * 100)}%`

// ---------- 名稱 ----------
export const SLOT = { morning: '早晨保養', evening: '晚間保養' }
export const CATEGORY = { cleanser: '溫和清潔', acidCleanser: '含酸清潔', toner: '化妝水', serum: '精華', moisturizer: '乳液', sunscreen: '防曬', acid: '酸類', exfoliant: '去角質', mask: '面膜', medicine: '藥膏', device: '美容儀器', other: '其他' }
/** 需要時才用，不排進每天步驟的種類。 */
export const isOccasional = p => ['mask', 'medicine', 'device'].includes(p.category)
/** 擦的先後順序，由清爽到滋潤，防曬最後。 */
const ORDER = { cleanser: 0, acidCleanser: 0, exfoliant: 1, toner: 1, serum: 2, acid: 3, other: 3, mask: 3, moisturizer: 4, device: 4.2, medicine: 4.5, sunscreen: 5 }
const rank = c => ORDER[c] ?? 3
export const STATUS = { active: '正常使用', patchTest: '局部測試', paused: '暫停使用', needsIngredients: '待確認成分', adverse: '有不良反應', finished: '已用完', expired: '已過期' }
export const SOURCE = { label: '包裝標示', official: '品牌官方', ocr: '拍照辨識，待校正', user: '手動輸入', web: '成分網站，待校正' }
export const AREA = { forehead: '額頭', nose: '鼻子', leftCheek: '左臉', rightCheek: '右臉', chin: '下巴' }
export const ACNE = { closed: '細小顆粒', black: '黑頭', inflamed: '紅腫', pustule: '有膿頭', deep: '深層硬塊' }
export const ALARM = { breathing: '呼吸困難或喉嚨緊', faceSwelling: '嘴唇、眼皮或臉部突然腫起', spreading: '紅腫快速擴散', fever: '皮膚紅腫又發燒', severePain: '劇烈疼痛', eyeInvolved: '紅腫靠近或影響眼睛', newScar: '疤痕變多', persistentPain: '疼痛持續沒有好轉' }
const EMERGENCY = ['breathing', 'faceSwelling'], URGENT = ['spreading', 'fever', 'severePain', 'eyeInvolved']
export const METRIC = { newAcne: '新生痘痘', inflamedAcne: '紅腫痘痘', texture: '顆粒感', dryness: '乾燥', redness: '泛紅', itch: '搔癢', sting: '刺痛', oiliness: '出油', marks: '痘印' }
export const METRICS = Object.keys(METRIC)
export const isCount = m => m === 'newAcne' || m === 'inflamedAcne'
export const ANGLE = { front: '正面', left: '左臉', right: '右臉', forehead: '額頭', chin: '下巴' }
export const FEATURE = { inflamed_acne: '可見紅腫痘痘', redness: '可見泛紅', marks: '可見痘印', texture: '可見肌膚紋理', peeling: '可見脫皮' }
export const LEVEL = { none: '看不到', slight: '少許', moderate: '中等', obvious: '明顯', undetermined: '無法判定' }
export const DIET = { sugary_drink: '含糖飲料', sweets: '甜食', high_gi: '高升糖飲食', dairy: '牛奶乳製品', whey: '乳清蛋白', vegetables: '蔬菜', protein: '蛋白質' }
export const VERDICT = { improved: '有改善', unchanged: '沒有明顯變化', worse: '變差', insufficient: '資料不足' }
export const CONFIDENCE = { low: '低', medium: '中', high: '高' }
export const KIND = { daily: '每日分析', weekly: '每週分析', monthly: '每月分析' }
export const MODE = { repair: '先修護', soothe: '補水舒緩', stable: '穩定保養', treat: '調理痘痘', acidNight: '代謝角質', stop: '先停用保養品' }
export const EVIDENCE = { guideline: '臨床指引', review: '系統性回顧', trial: '臨床試驗', observational: '觀察性研究', regulator: '主管機關', brand: '品牌官方' }
export const ACTION = { pause_product: '暫停產品', remove_step: '減少步驟', pause_acid: '暫停酸類', reduce_acid: '降低酸類頻率', start_acid: '加入酸類輪替', increase_acid: '提高酸類頻率', resume_product: '恢復產品', add_product: '加入產品', observe_only: '只觀察' }
export const isConservative = a => ['pause_product', 'remove_step', 'pause_acid', 'reduce_acid', 'observe_only'].includes(a)
const BASIC = ['moisturizer', 'sunscreen', 'cleanser']
/** 含酸潔面會沖掉，和溫和清潔排在同一步。 */
const stepOf = c => (c === 'acidCleanser' ? 'cleanser' : c)

// ---------- 成分 ----------
export const TAG = { aha: '果酸類 AHA', bha: '水楊酸 BHA', pha: '葡萄糖酸類 PHA', retinoid: 'A 醇或 A 酸類', benzoylPeroxide: '過氧化苯', niacinamide: '菸鹼醯胺', ceramide: '神經醯胺', humectant: '保濕劑', soothing: '舒緩成分', brightening: '亮白成分', fragrance: '香料', alcohol: '酒精', essentialOil: '精油或茶樹', exosomeClaim: '外泌體宣稱', hydroquinone: '對苯二酚', azelaic: '杜鵑花酸' }
export const needsCare = t => ['aha', 'bha', 'pha', 'retinoid', 'benzoylPeroxide', 'fragrance', 'alcohol', 'essentialOil', 'hydroquinone', 'azelaic'].includes(t)
const TAG_RULES = {
  aha: ['glycolic acid', 'glycolate', 'lactic acid', 'ammonium lactate', 'mandelic acid', 'malic acid', 'tartaric acid', 'citric acid peel', '甘醇酸', '羥基乙酸', '乙醇酸', '乳酸', '杏仁酸', '扁桃酸', '蘋果酸', '酒石酸', '果酸'],
  bha: ['salicylic acid', 'betaine salicylate', 'capryloyl salicylic', '水楊酸', '水杨酸', '柳酸'],
  pha: ['gluconolactone', 'lactobionic', 'maltobionic', '葡萄糖酸內酯', '葡萄糖酸内酯', '葡糖酸內酯', '葡糖酸内酯', '乳糖酸'],
  retinoid: ['retinol', 'retinal', 'retinyl', 'tretinoin', 'adapalene', 'hydroxypinacolone', 'a 醇', 'a醇', 'a 酸', 'a酸', '視黃醇'],
  benzoylPeroxide: ['benzoyl peroxide', '過氧化苯'],
  niacinamide: ['niacinamide', '菸鹼醯胺', '菸醯胺'],
  ceramide: ['ceramide', 'phytosphingosine', '神經醯胺'],
  humectant: ['glycerin', 'sodium hyaluronate', 'hyaluronic', 'panthenol', 'propanediol', 'methyl gluceth', '甘油', '玻尿酸', '泛醇', '維他命 b5'],
  soothing: ['madecassoside', 'centella', 'asiaticoside', 'allantoin', '積雪草'],
  brightening: ['arbutin', 'ferulic acid', 'tranexamic', 'ascorb', '阿魏酸', '熊果素', '傳明酸'],
  fragrance: ['fragrance', 'parfum', 'linalool', 'limonene', '香料', '香精'],
  alcohol: ['alcohol denat', 'sd alcohol', '變性酒精', '乙醇'],
  essentialOil: ['melaleuca', 'tea tree', 'essential oil', '茶樹', '精油'],
  exosomeClaim: ['exosome', '外泌'],
  hydroquinone: ['hydroquinone', '對苯二酚'],
  azelaic: ['azelaic', 'azeloyl', '杜鵑花酸', '壬二酸'],
}
const NOT_ACID = ['lactobacillus', 'stearoyl lactylate', 'sodium lactate', 'polylactic acid', '聚乳酸', '乳酸鈉', '乳酸桿菌', '乳酸菌', '苯氧乙醇']
const tagCache = new Map()
/** 同一個名稱只算一次。 */
export function tagsOfName(name) {
  if (!tagCache.has(name)) tagCache.set(name, classify(name))
  return tagCache.get(name)
}
function classify(name) {
  let n = name.toLowerCase().trim()
  if (n === 'ethanol' || n === 'alcohol') return ['alcohol']
  for (const w of NOT_ACID) n = n.replaceAll(w, ' ')
  n = n.replaceAll('乙醇酸', '甘醇酸')
  return Object.keys(TAG_RULES).filter(t => TAG_RULES[t].some(k => n.includes(k)))
}
export const tagsOf = names => new Set(names.flatMap(tagsOfName))
export const needsSplitting = names => names.some(n => [...n].length > 60)

const trimSet = (s, set) => {
  let a = 0, b = s.length
  while (a < b && set.includes(s[a])) a++
  while (b > a && set.includes(s[b - 1])) b--
  return s.slice(a, b)
}
/** 把文字拆成成分。只整理原文，不補任何字。 */
export function parseIngredients(text) {
  let t = text.replaceAll('\n', ' ')
  for (const m of ['ingredients:', 'ingredients：', 'ingredients', '全成分:', '全成分：', '全成分', '成分:', '成分：']) {
    const i = t.toLowerCase().indexOf(m)
    if (i >= 0) { t = t.slice(i + m.length); break }
  }
  for (const m of ['用途:', '用途：', '用法:', '用法：', '使用方法', '注意事項', '保存方法', '製造日期', 'directions', 'warning']) {
    const i = t.toLowerCase().indexOf(m)
    if (i >= 0) t = t.slice(0, i)
  }
  t = t.replace(/(\d),\s?(\d)/g, '$1\u0001$2').replace(/([a-z)])\.\s+(?=[A-Z])/g, '$1,')
  const seen = new Set(), out = []
  for (const raw of t.split(/[,，、;；•·]/)) {
    let s = trimSet(raw.replaceAll('\u0001', ','), ' .。:：\t*'), conc = null
    const r = s.match(/\(?\d+(\.\d+)?\s?%\)?/)
    if (r) {
      conc = trimSet(r[0], '() ')
      s = (s.slice(0, r.index) + s.slice(r.index + r[0].length)).trim()
    }
    const k = s.toLowerCase()
    if ([...s].length < 2 || !/\p{L}/u.test(s) || seen.has(k)) continue
    seen.add(k)
    out.push({ name: s, concentration: conc })
  }
  return out
}

// ---------- 快照 ----------
/** 某一天做判斷時需要的全部資料。陣列都由舊到新。 */
export class Snapshot {
  constructor(o) { Object.assign(this, o) }
  static load(db, day, windowDays = 180) {
    const from = addDays(day, -windowDays)
    const by = (a, k = 'day') => [...a].sort((x, y) => (x[k] < y[k] ? -1 : x[k] > y[k] ? 1 : 0))
    const win = a => by(a.filter(x => x.day >= from && x.day <= day))
    const plan = last(db.plans, p => p.isActive)
    if (!db.profile || !plan) throw new Error('還沒有匯入初始資料')
    return new Snapshot({
      day, order: db.settings?.order ?? {}, want: db.settings?.want?.day === day ? db.settings.want.id : null, profile: db.profile, plan, products: by(db.products, 'id'), ingredients: db.ingredients,
      logs: win(db.logs), usages: win(db.usages), completions: win(db.completions),
      // 回頭看以前的日子時，之後才登記的恢復還不算。
      reactions: by(db.reactions.filter(x => x.day <= day).map(x => (x.resolvedOn != null && x.resolvedOn > day ? { ...x, resolvedOn: null } : x))), diets: win(db.diets), sleeps: win(db.sleeps),
      lifestyles: win(db.lifestyles), versions: by(db.versions, 'effectiveDay'), photoAnalyses: win(db.photoAnalyses),
    })
  }
  product(id) { return id == null ? undefined : this.products.find(p => p.id === id) }
  get today() { return last(this.logs, l => l.day === this.day) }
  last(n, endingBefore = 0) {
    const end = addDays(this.day, -endingBefore), start = addDays(end, -(n - 1))
    return this.logs.filter(l => l.day >= start && l.day <= end)
  }
  tags(id) { return tagsOf(this.ingredients.filter(i => i.productID === id).map(i => i.name)) }
  hasTag(p, list) { const t = this.tags(p.id); return list.some(x => t.has(x)) }
  /** noLabel 是拿不到成分表的產品，例如美容師調配的，由使用者說明有沒有酸類。 */
  isExfoliating(p) { return !this.isWash(p) && (p.noLabel?.acid === 'yes' || ['acid', 'exfoliant'].includes(p.category) || this.hasTag(p, ['aha', 'bha', 'pha'])) }
  /** 含酸但會沖掉的潔面。能每天用，只是不和擦的酸排在同一晚。 */
  isWash(p) { return p.category === 'acidCleanser' || (p.category === 'cleanser' && (p.noLabel?.acid === 'yes' || this.hasTag(p, ['aha', 'bha', 'pha']))) }
  /** App 會自己排時間的杜鵑花酸藥膏。 */
  isAzelaic(p) { return p.category === 'medicine' && this.hasTag(p, ['azelaic']) }
  isStrong(p) { return this.isExfoliating(p) || this.hasTag(p, ['retinoid', 'benzoylPeroxide', 'azelaic']) }
  /** 這項產品當時算哪一種。跟著用量一起存，產品用完或刪掉後還查得到。 */
  kindOf(p) { return this.isWash(p) ? 'wash' : this.isExfoliating(p) ? 'acid' : this.isAzelaic(p) ? 'azelaic' : this.isStrong(p) ? 'strong' : ['mask', 'device', 'medicine'].includes(p.category) ? p.category : 'daily' }
  /** 用量是不是某一種。產品後來改過成分時，以比較刺激的為準。 */
  was(u, kind) { const p = this.product(u.productID); return u.kind === kind || (!!p && this.kindOf(p) === kind) }
  /** 產品已經刪除又沒有記下性質時，當成用過酸，寧可多等幾天。 */
  wasExfoliating(u) { const p = this.product(u.productID); if (this.was(u, 'acid')) return true; return this.was(u, 'wash') || u.kind ? false : u.exfoliating === true || (p ? false : u.exfoliating ?? true) }
  wasStrong(u) { const p = this.product(u.productID); if (['acid', 'azelaic', 'strong'].some(k => this.was(u, k))) return true; return this.was(u, 'wash') || u.kind ? false : u.strong === true || (p ? false : u.strong ?? true) }
  usage(day, slot, productID, area = '全臉') {
    const u = { id: `${day}-${slot}-${productID}`, day, slot, productID, area }, p = this.product(productID)
    if (p) { u.kind = this.kindOf(p); u.exfoliating = this.isExfoliating(p); u.strong = this.isStrong(p) }
    return u
  }
  hasUsable(category, steps) {
    return steps.some(st => st.category === category && st.productIDs.some(id => { const p = this.product(id); return !!p && !p.isPlaceholder && usabilityIssues(p, this).length === 0 }))
  }
  get steps() { return [...this.plan.morning, ...this.plan.evening] }
  /** 剛開始的幾天先觀察，之後看膚況決定，不綁日期。 */
  get acidEarliest() { return addDays(this.profile.startDay, RULE.procedureRestDays) }
}

// ---------- 安全規則 ----------
// 這些門檻寫死在程式裡，畫面、設定和貼上的 AI 文字都改不到。
export const RULE = Object.freeze({ hardMinAcidInterval: 7, startAcidInterval: 7, procedureRestDays: 7, patchTestDays: 7, alarmRepairDays: 7, alarmAcidRestDays: 14, calmLogs: 3, calmWindow: 5, azelaicStartDays: 14, maskGap: 2, maskIdleGap: 4, deviceGap: 2, extrasPerWeek: 3, spotDays: 14 })
export const CARE = Object.freeze({ none: 0, doctor: 1, urgent: 2, emergency: 3 })
const IRRITATION = ['sting', 'itch', 'dryness', 'redness']

const hasSeriousAlarm = l => l.alarms.some(a => EMERGENCY.includes(a) || URGENT.includes(a))

/** hard 只看該停用的程度。沒有 hard 時，也算比前幾天明顯變乾、變紅。 */
function signs(l, s, item, hard) {
  const when = l.day === s.day ? '今天' : `${short(l.day)} `
  if (item === 'wound') return l.wound === true ? [`${when}回報有傷口`] : []
  if (item === 'peeling') return l.peeling === true ? [`${when}回報脫皮`] : []
  const v = l[item]
  if (v == null) return []
  if (item === 'sting') return v >= 2 ? [`${when}刺痛 ${v} 級`] : []
  if (item === 'itch') return v >= 3 ? [`${when}搔癢 ${v} 級`] : []
  if (v >= 4) return [`${when}${METRIC[item]} ${v} 級`]
  if (hard) return []
  const from = addDays(l.day, -7), past = vals(s.logs.filter(x => x.day < l.day && x.day >= from), x => x[item])
  return past.length >= 2 && v >= 2 && v - sum(past) / past.length >= 1.5 ? [`${when}${METRIC[item]} ${v} 級，比前 7 天明顯加重`] : []
}
const allSigns = (l, s) => ['wound', 'peeling', ...IRRITATION].flatMap(i => signs(l, s, i))

/** 還不到停用，但比前幾天明顯變乾或變紅。 */
const worsened = s => ['dryness', 'redness', 'itch'].flatMap(i => { const l = last(s.last(3), x => x[i] != null); return l ? signs(l, s, i) : [] })

/** 每個項目各自找三天內最近一次有填的值，只填一項不會蓋掉昨天的傷口。 */
function irritationOf(s) {
  const recent = s.last(3), out = []
  for (const i of ['wound', 'peeling', ...IRRITATION]) {
    const l = last(recent, x => x[i] != null)
    if (l) out.push(...signs(l, s, i, true))
  }
  const p = last(s.last(RULE.procedureRestDays), l => l.procedure === true)
  if (p) out.push(`${short(p.day)} 做過美容或療程，還在 ${RULE.procedureRestDays} 天恢復期`)
  const a = last(s.last(RULE.alarmRepairDays), hasSeriousAlarm)
  if (a) out.push(`${short(a.day)} 有需要就醫的狀況，先維持修護`)
  for (const r of s.reactions) if (r.resolvedOn == null) out.push(`${short(r.day)} 的不良反應還沒恢復`)
  return out
}

const PREGNANCY = '懷孕、備孕或哺乳時，用酸前要先問醫師'
const PREGNANCY_MISSING = '還沒填有沒有懷孕、備孕或哺乳，請到「個人資料」填寫'
const PRESCRIPTION = '正在用醫師處方，要先問醫師能不能同時用酸'
/** 酸類至少隔幾天。舊計畫沒寫或寫太短，都用 7 天。 */
const acidGap = a => Math.max(Number(a?.minIntervalDays) || 0, RULE.hardMinAcidInterval)
function personalBlockers(u) {
  const b = []
  if (u.pregnancyRelated === true) b.push(PREGNANCY)
  if (u.pregnancyRelated == null) b.push(PREGNANCY_MISSING)
  if ((u.prescriptions ?? '').trim() && u.acidWithPrescriptionOK !== true) b.push(PRESCRIPTION)
  return b
}

/** 最近的膚況夠不夠穩定，可以開始或增加酸類。 */
export function unstable(s) {
  const two = s.last(14), week = s.last(7), few = '的紀錄不夠，最近 14 天要有 7 天，其中最近 7 天要有 4 天'
  for (const [m, limit] of [['dryness', 2], ['redness', 2], ['itch', 1], ['sting', 0]]) {
    const w = vals(week, l => l[m])
    if (vals(two, l => l[m]).length < 7 || w.length < 4) return METRIC[m] + few
    const top = Math.max(...w)
    if (top > limit) return `最近 7 天${METRIC[m]}到過 ${top} 級，還不夠穩定`
  }
  for (const [name, k] of [['傷口', 'wound'], ['脫皮', 'peeling']]) {
    if (vals(two, l => l[k]).length < 7 || vals(week, l => l[k]).length < 4) return name + few
    if (week.some(l => l[k] === true)) return `最近 7 天有${name}，還不夠穩定`
  }
  return null
}

export function missingForAcid(l) {
  return [['dryness', '乾燥'], ['redness', '泛紅'], ['itch', '搔癢'], ['sting', '刺痛'], ['wound', '傷口'], ['peeling', '脫皮'], ['procedure', '有沒有做過療程']].filter(([k]) => l[k] == null).map(x => x[1])
}

/** 最近幾天裡，每一項都有填而且平穩的有幾天。有一天不穩就從那天之後重算。 */
export function calmLogs(s) {
  let n = 0
  for (const l of [...s.last(RULE.calmWindow)].reverse()) {
    if ((l.dryness ?? 0) > 2 || (l.redness ?? 0) > 2 || (l.itch ?? 0) > 1 || (l.sting ?? 0) > 0 || l.wound === true || l.peeling === true || l.procedure === true) break
    if (missingForAcid(l).length) continue
    n++
  }
  return n
}

/** 前三天還有刺激反應的那一天。 */
function nearSigns(s) { const l = last(s.last(4), x => x.day !== s.day && allSigns(x, s).length > 0); return l ? `${short(l.day)} 還有刺激反應，恢復不到 3 天` : null }

function acidBlockersOf(s, irritation, care) {
  const acid = s.plan.acid
  if (!acid) return ['目前的計畫沒有安排酸類']
  const b = []
  if (care >= CARE.doctor) b.push('目前的狀況要先給醫師看')
  if (s.day < s.acidEarliest) b.push(`${short(s.acidEarliest)} 前先觀察`)
  if (!acid.userConfirmed) b.push('還沒把酸類加入輪替')
  b.push(...irritation, ...worsened(s).filter(x => !irritation.includes(x)))
  const t = s.today
  if (t) {
    const miss = missingForAcid(t)
    if (miss.length) b.push('今天還沒填' + join(miss))
    if (t.dryness === 3) b.push('今天乾燥 3 級')
    if (t.redness === 3) b.push('今天泛紅 3 級')
    if (t.itch === 2) b.push('今天搔癢 2 級')
    if (t.sting === 1) b.push('今天有輕微刺痛')
  } else b.push('今天還沒回報膚況')
  // 前三天的每一筆都要看，不能因為今天填平穩就當成恢復。
  const near = nearSigns(s)
  if (near) b.push(near)
  const alarm = last(s.last(RULE.alarmAcidRestDays), hasSeriousAlarm)
  if (alarm) b.push(`${short(alarm.day)} 有需要就醫的狀況，${RULE.alarmAcidRestDays} 天內不用酸`)
  if (t && calmLogs(s) < RULE.calmLogs) b.push(`最近 ${RULE.calmWindow} 天要有 ${RULE.calmLogs} 天填齊而且膚況平穩`)
  const mine = s.products.filter(x => s.isExfoliating(x)), why = mine.map(x => [x, usabilityIssues(x, s)])
  if (!why.some(([, x]) => !x.length)) b.push(why.length ? `${why[0][0].name}：${why[0][1][0]}` : '沒有可以用的酸類')
  const interval = acidGap(acid)
  const used = last(s.usages, u => u.day < s.day && s.wasExfoliating(u))
  if (used && daysSince(s.day, used.day) < interval) b.push(`${short(used.day)} 才用過酸類或去角質，至少間隔 ${interval} 天`)
  // 今晚這一次打卡本身不算疊加。
  const mineTonight = s.completions.find(c => c.day === s.day && c.slot === 'evening' && c.stepID === 'acid')?.productID
  const other = s.usages.find(u => u.day === s.day && !(mineTonight && u.productID === mineTonight && u.slot === 'evening') && s.wasStrong(u))
  const wash = s.usages.find(u => u.day === s.day && s.was(u, 'wash'))
  if (wash) b.push(`今天洗臉已經用了${s.product(wash.productID)?.name ?? '含酸潔面'}，不疊加`)
  if (other) b.push(`今天已經用過${s.product(other.productID)?.name ?? '其他酸類或刺激性產品'}，不疊加`)
  if (!s.hasUsable('moisturizer', s.plan.evening)) b.push('晚上沒有可用的乳液，用酸後要能保濕')
  if (!s.products.some(x => x.category === 'sunscreen' && !x.isPlaceholder && usabilityIssues(x, s).length === 0)) b.push('還沒有確認可用的防曬，用酸後要確實防曬')
  const unsure = unsureInUse(s)
  if (unsure) b.push(`不確定${unsure.name}有沒有酸類，要先問清楚`)
  return [...b, ...personalBlockers(s.profile)]
}
/** 正在用、但不確定有沒有酸類的產品。問清楚前不恢復酸類，避免疊加。 */
function unsureInUse(s) {
  const from = addDays(s.day, -RULE.procedureRestDays)
  return s.products.find(p => p.noLabel?.acid === 'unknown' && ((p.status === 'active' && s.steps.some(st => st.productIDs.includes(p.id))) || s.usages.some(u => u.productID === p.id && u.day >= from)))
}

/** 產品現在能不能用。空的代表可以。 */
export function usabilityIssues(p, s) {
  const out = []
  if (p.status === 'patchTest') out.push('還在局部測試')
  if (p.status === 'paused') out.push('暫停使用' + (p.pauseReason ? `，${p.pauseReason}` : ''))
  if (p.status === 'needsIngredients') out.push('成分還沒確認')
  if (p.status === 'adverse') out.push('有不良反應紀錄')
  if (p.status === 'finished') out.push('已用完')
  if (p.status === 'expired') out.push('已過期')
  if (p.status === 'active') {
    if (!p.ingredientsConfirmed) out.push('成分還沒確認')
    if (p.expiresOn && p.expiresOn < s.day) out.push('已過期')
    if (!p.toleranceConfirmed) out.push('還沒確認用了沒有不適')
  }
  if (p.noLabel?.acid === 'unknown' && s.profile.pregnancyRelated === true) out.push('不確定成分，要先問醫師能不能用')
  if (p.status !== 'adverse' && s.reactions.some(r => r.productID === p.id && r.resolvedOn == null)) out.push('有還沒恢復的不良反應')
  if (s.profile.pregnancyRelated === true && s.hasTag(p, ['retinoid', 'hydroquinone'])) out.push('懷孕、備孕或哺乳時不使用這類成分')
  return out
}

/** 就醫提醒。警訊要由使用者確認解除，不會因為隔天沒勾就消失。 */
function careOf(s) {
  const cleared = s.profile.alarmsClearedAt
  const recent = s.last(30).filter(l => cleared == null || l.updatedAt > cleared).flatMap(l => l.alarms)
  const severe = s.reactions.filter(r => r.resolvedOn == null && r.severity >= 5)
  if (recent.some(a => EMERGENCY.includes(a))) return [CARE.emergency, '這可能是嚴重過敏反應。\n請立刻撥打 119 或前往急診，不要等待，也先停用所有保養品。']
  if (recent.some(a => URGENT.includes(a)) || severe.some(r => daysSince(s.day, r.day) <= 2)) return [CARE.urgent, '這些狀況可能是感染或嚴重刺激反應，今天就要就醫。\n先停用所有保養品，只用清水輕輕清潔。']
  const why = [], near = s.last(2).flatMap(l => l.alarms), two = s.last(14)
  if (near.includes('newScar')) why.push('疤痕變多')
  if (near.includes('persistentPain')) why.push('疼痛持續')
  if (severe.length) why.push('嚴重的不良反應還沒恢復')
  if (two.filter(l => (l.itch ?? 0) >= 4).length >= 3) why.push('最近 14 天有 3 天以上搔癢達 4 級')
  if (two.filter(l => (l.redness ?? 0) >= 4).length >= 5) why.push('最近 14 天有 5 天以上泛紅達 4 級')
  if (two.filter(l => l.types.includes('deep')).length >= 3) why.push('深層硬塊反覆出現')
  const now = vals(s.last(28), l => l.inflamedAcne), old = vals(s.last(28, 28), l => l.inflamedAcne)
  if (now.length >= 12 && old.length >= 12) {
    const a = sum(now) / now.length, b = sum(old) / old.length
    if (a >= 2 && a >= b * 0.9) why.push('紅腫痘痘持續 8 週沒有減少')
  }
  return why.length ? [CARE.doctor, join(why) + '。\n建議預約皮膚科專科醫師評估，這個 App 不能代替診斷。'] : [CARE.none, '']
}

export function assess(s) {
  const [care, careMessage] = careOf(s), irritation = irritationOf(s)
  const acidBlockers = acidBlockersOf(s, irritation, care), n = acidBlockers.length
  return { care, careMessage, irritation, acidBlockers, acidAllowed: n === 0, acidReason: join(acidBlockers.slice(0, 3)) + (n > 3 ? `，另外還有 ${n - 3} 項` : '') }
}

/** 任何計畫生效前都要檢查。空的代表通過。 */
export function violations(plan, s) {
  const v = []
  if (!plan.morning.length || !plan.evening.length) v.push('早晚都至少要有一個步驟')
  if (!plan.morning.some(x => x.category === 'sunscreen')) v.push('早上一定要有防曬')
  for (const slot of [plan.morning, plan.evening]) if (!slot.some(x => x.category === 'moisturizer')) v.push('早晚都要有乳液')
  for (const step of [...plan.morning, ...plan.evening]) for (const id of step.productIDs) {
    const p = s.product(id)
    if (!p) { v.push('步驟裡有不存在的產品'); continue }
    if (s.isStrong(p)) v.push(`${p.name}含酸類或刺激性成分，不能放進每天的步驟`)
    if (!p.isPlaceholder && !p.ingredientsConfirmed) v.push(`${p.name}的成分還沒確認`)
  }
  const a = plan.acid
  if (a) {
    if (a.minIntervalDays < RULE.hardMinAcidInterval) v.push(`酸類至少間隔 ${RULE.hardMinAcidInterval} 天`)
    const p = s.product(a.productID)
    if (p) {
      if (!s.isExfoliating(p)) v.push(`${p.name}不是酸類`)
      if (!p.ingredientsConfirmed) v.push(`${p.name}的成分還沒確認`)
    } else v.push('找不到酸類產品')
  }
  return uniq(v)
}

const inPlan = (s, p) => s.steps.some(st => st.productIDs.includes(p.id))
/** 這一段保養現在實際會用到這項產品。 */
export const usedIn = (s, slot, p) => s.plan[slot].some(st => st.productIDs.find(id => { const x = s.product(id); return !!x && usabilityIssues(x, s).length === 0 }) === p.id)

/** 檢查一項變更能不能提出。回傳擋下的原因，null 代表通過。 */
export function blockReason(c, s) {
  if (c.productID != null && !s.product(c.productID)) return '找不到這個產品'
  const report = assess(s), acid = s.plan.acid
  if (c.action === 'remove_step' && c.productID != null && c.productID === acid?.productID) return blockReason({ action: 'pause_acid' }, s)
  let p = s.product(c.productID)
  switch (c.action) {
    case 'observe_only': return null
    case 'pause_acid': return acid?.userConfirmed === true ? null : '酸類本來就暫停中'
    case 'pause_product':
      if (!p) return '沒有指定產品'
      return p.status === 'active' ? null : `${p.name}本來就沒有在用`
    case 'remove_step':
      if (!p) return '沒有指定產品'
      if (BASIC.includes(p.category)) return '清潔、乳液和防曬是基本步驟，不能拿掉'
      return inPlan(s, p) ? null : `${p.name}本來就不在步驟裡`
    case 'reduce_acid':
      if (!acid) return '目前沒有安排酸類'
      return (c.intervalDays ?? 0) > acidGap(acid) ? null : '新的間隔沒有比較長，不算降低'
    case 'start_acid': case 'increase_acid': {
      const personal = personalBlockers(s.profile)[0]
      if (personal) return personal
      p = s.product(c.productID ?? acid?.productID)
      if (!p) return '找不到酸類產品'
      if (!s.isExfoliating(p)) return `${p.name}不是擦的酸類產品`
      if (!p.ingredientsConfirmed) return `${p.name}的成分還沒確認`
      if (['adverse', 'expired', 'finished', 'needsIngredients'].includes(p.status)) return `${p.name}目前是${STATUS[p.status]}`
      if (p.expiresOn && p.expiresOn < s.day) return `${p.name}已過期`
      if (s.reactions.some(r => r.productID === p.id && (r.severity >= 3 || r.resolvedOn == null))) return `${p.name}有不良反應紀錄`
      if (!p.toleranceConfirmed) return `${p.name}要先完成局部測試，或確認以前用過沒有不適`
      if (p.status === 'patchTest' && !(p.patchTestStart && daysSince(s.day, p.patchTestStart) >= RULE.patchTestDays)) return `${p.name}的局部測試還沒滿 ${RULE.patchTestDays} 天`
      if (c.action === 'increase_acid') return '酸類固定一週最多擦一次，不再增加'
      const interval = c.intervalDays ?? RULE.startAcidInterval
      {
        if (acid?.userConfirmed === true && p.status === 'active') return `${p.name}已經在輪替裡`
        return interval < RULE.startAcidInterval ? `剛恢復時至少間隔 ${RULE.startAcidInterval} 天` : null
      }
    }
    case 'add_product': case 'resume_product': {
      if (!p) return '沒有指定產品'
      // exact 是使用者在「今日」指定要加在早晨或晚間。
      if (c.exact && usedIn(s, c.slot, p)) return `${p.name}已經在${SLOT[c.slot]}裡`
      if (c.exact && p.category === 'sunscreen' && c.slot === 'evening') return '防曬只排在早上'
      if (!c.exact && p.status === 'active' && inPlan(s, p)) return `${p.name}已經在計畫裡`
      if (isOccasional(p) && usabilityIssues(p, s).length === 0) return `${p.name}已經可以使用`
      // 乳液、防曬、清潔用完或停用時，換上可用的一款不算加產品。
      const steps = p.category === 'sunscreen' ? s.plan.morning : s.plan.evening
      const replacing = BASIC.includes(p.category) && !s.hasUsable(p.category, steps)
      if (report.care >= CARE.urgent || (report.care === CARE.doctor && !replacing)) return '要先給醫師看'
      // 以前就在用的可以先排好，刺激的那天會自動省略。乳液這類基本步驟不會省略，所以照樣擋。
      const waits = c.exact && p.usedBefore && !BASIC.includes(p.category)
      if (!replacing && !waits && report.irritation.length) return `皮膚還在刺激狀態，先不加產品：${report.irritation[0]}`
      if (!p.ingredientsConfirmed) return `${p.name}的成分還沒確認`
      if (s.isStrong(p)) return '酸類和刺激性成分只能用「恢復酸類」安排'
      if (p.status === 'adverse' || s.reactions.some(r => r.productID === p.id && r.severity >= 3)) return `${p.name}有不良反應紀錄`
      if (['expired', 'finished'].includes(p.status)) return `${p.name}目前是${STATUS[p.status]}`
      if (!p.toleranceConfirmed) return `${p.name}要先完成局部測試`
      // 已經在另一段保養用的產品，不算新加的。
      if (replacing || (c.exact && p.status === 'active' && inPlan(s, p))) return null
      // 以前就在用、沒有不適的產品不算新產品，不受一次只加一種的限制。
      if (p.usedBefore) return null
      const v = last(s.versions, x => ['add_product', 'resume_product', 'start_acid'].includes(x.change?.action) && x.withdrawnOn == null && !s.product(x.change.productID)?.usedBefore)
      return v && daysSince(s.day, v.effectiveDay) < 7 ? '7 天內才加過產品，一次只加一種' : null
    }
  }
  return '不認得這項調整'
}

// ---------- 文字檢核 ----------
const MEDICINE = String.raw`(異維\s?A\s?酸|維\s?A\s?酸|維生素\s?A\s?酸|(?<![A-Za-z])A\s?酸|阿達帕林|四環黴素|去氧羥四環素|多西環素|米諾環素|克林黴素|紅黴素|類固醇|螺內酯|避孕藥|isotretinoin|tretinoin|adapalene|doxycycline|minocycline|clindamycin|spironolactone|抗生素)`
const DISEASE = '(酒糟|玫瑰痤瘡|脂漏性|皮膚炎|濕疹|毛囊炎|蕁麻疹|蜂窩性組織炎|疥瘡|癬|細菌感染|黴菌感染|荷爾蒙失調|多囊)'
const RX = '(處方|醫師開|醫生開|口服藥|抗生素|藥膏)'
const STOP = '(停用|停掉|停止|停一|先停|暫停|可以停|停藥|減少|減量|中斷|不要再|不用再|不必再)'
const re = p => new RegExp(p, 'i')
const FORBIDDEN = [
  [re(`(${STOP}.{0,8}${RX}|${RX}.{0,8}${STOP})`), '建議停用醫師處方', re('(不要|不可|不能|不應|不建議|請勿|勿|別|避免).{0,3}(自行|自己|任意|隨意|擅自|突然)?.{0,2}(停|減|中斷)')],
  [re('(建議|可以|試試|改用|使用|服用|塗抹|擦|吃).{0,10}' + MEDICINE), '建議藥物', re('(不(?!妨|錯|只|然)|別|勿|避免).{0,3}(建議|可以|能|要|使用|服用|塗抹|擦|吃|自行)')],
  [re('(你|您|妳)(得了|患有|罹患|確診)|(診斷|確診)為'), '下診斷'],
  [re('(看起來|好像|像是|像|應該是|可能是|疑似|屬於|就是|這是|有的是|是).{0,4}' + DISEASE), '下診斷', re('(無法|不能|沒辦法|不會).{0,3}(判斷|診斷|確定)')],
  [re('(保證|一定會|必定)(改善|好轉|有效|痊癒|根治)'), '保證療效'],
  [re(String.raw`(屏障|含水量).{0,8}([0-9０-９]+\s?(%|％|成|倍)|[一二三四五六七八九十兩]+(成|倍))`), '捏造無法測量的數據'],
]
const clauses = t => t.replace(/但是|可是|只是|而且|然後|(?<![喘吸])不過/g, '，').split(/[。\n，,！!？?；;、]/).filter(Boolean)

/** 回傳違規原因，null 代表通過。逐句判斷，前一句的「不要」不會放過後一句。 */
export function textViolation(text) {
  for (const line of clauses(text)) for (const [pattern, why, excuse] of FORBIDDEN) {
    if (pattern.test(line) && !(excuse && excuse.test(line))) return why
  }
  return null
}

const ACID_WORD = /(酸|杏仁|抗痘凝膠|去角質|煥膚|(?<![A-Za-z])(BHA|AHA|PHA)(?![A-Za-z]))/i
/** 今晚沒有排酸類，文字卻叫人用酸。 */
export function acidContradiction(text, s) {
  const tonight = buildRoutine(s).evening.some(i => i.category === 'acid')
  let t = text
  for (const w of ['玻尿酸', '透明質酸', '胺基酸', '氨基酸', '脂肪酸', '酸鹼', '痠', '核酸', '泛酸']) t = t.replaceAll(w, '')
  for (const w of ['不錯', '不少', '差不多', '不只', '不妨', '不用擔心', '沒問題', '不大', '不多']) t = t.replaceAll(w, '可以')
  for (const line of clauses(t)) {
    if (!ACID_WORD.test(line)) continue
    if (/(每天|天天|每晚|每日|連續).{0,8}(擦|用|使用|敷)/.test(line) && !/(不|別|勿|避免)/.test(line)) return true
    if (tonight) continue
    if (!/(擦|用|敷|塗|刷|加|試|恢復|上)/.test(line)) continue
    if (/(不|別|勿|暫停|停用|停酸|停掉|先停|避免|取消|減少|降低|沒有|還沒|前提|風險|才能|才可)/.test(line)) continue
    const allows = /(可以|適合|建議|能|不妨|今天|今晚|現在|明天|就|吧)/.test(line)
    if (!allows && /(期間|用過|擦過|之後|以後|後|曾|上次)/.test(line)) continue
    if (/(穩定|修護期|醫師|1\/9|1 月 9 日).{0,8}(再|才|考慮|評估|討論)/.test(line)) continue
    return true
  }
  return false
}

// ---------- 每日保養程序 ----------
/** 每一項用最近幾天最後一次填的值，沒填就是 null。 */
export function skinNow(s) {
  const near = s.last(3), wide = s.last(14), get = (k, a = near) => last(a, l => l[k] != null)?.[k] ?? null
  const spots = Math.max(get('newAcne') ?? 0, get('inflamedAcne') ?? 0), types = last(wide, l => l.types.length)?.types ?? []
  return { known: near.some(l => ['dryness', 'redness', 'itch', 'sting'].some(k => l[k] != null)), dryness: get('dryness'), redness: get('redness'), itch: get('itch'), sting: get('sting'), spots, texture: get('texture', wide), marks: get('marks', wide), comedones: (get('texture', wide) ?? 0) >= 2 || types.includes('closed') || types.includes('black') }
}
const lastUse = (s, test) => last(s.usages, u => u.day < s.day && test(u))
const usesOf = (s, id) => s.usages.filter(u => u.productID === id && u.day < s.day)
const ready = (s, p) => usabilityIssues(p, s).length === 0
const sinceUse = (s, id) => { const u = usesOf(s, id).at(-1); return u ? daysSince(s.day, u.day) : 999 }
/** 連續用到昨天為止幾天。 */
function runOf(s, id) { const d = new Set(usesOf(s, id).map(u => u.day)); let n = 0; while (d.has(addDays(s.day, -1 - n))) n++; return n }

/** 第一次擦杜鵑花酸是哪天。換了一條或用完了也算。 */
const azelaicStart = s => s.usages.find(u => u.day < s.day && s.was(u, 'azelaic'))?.day
/** 杜鵑花酸今晚能不能擦。先隔一天擦，滿兩週而且醫師說可以，才每晚擦。 */
function azelaicBlock(p, s) {
  if (p.asked !== true) return '要先問過醫師或藥師'
  if (!ready(s, p)) return usabilityIssues(p, s)[0]
  if (s.profile.pregnancyRelated == null) return '還沒填有沒有懷孕、備孕或哺乳'
  if (!s.today) return '回報膚況後才會安排'
  const miss = missingForAcid(s.today), near = nearSigns(s), start = azelaicStart(s), used = last(s.usages, u => u.day < s.day && s.was(u, 'azelaic'))
  if (miss.length) return '今天還沒填' + join(miss)
  if (near) return near
  if (p.withWash !== true && s.usages.some(u => u.day === s.day && u.slot === 'evening' && s.was(u, 'wash'))) return '今晚已經用含酸潔面洗過臉，不疊加'
  const every = p.nightly === true && start && daysSince(s.day, start) >= RULE.azelaicStartDays
  if (used && !every && daysSince(s.day, used.day) < 2) return '隔一天擦一次，昨晚擦過了'
  return null
}
/** H 軟膏這類痘痘藥膏，痘痘消掉前一共擦了幾天。中間空一天不會重算，新生和紅腫痘痘都填 0 才算消掉。 */
function spotRun(s, id) {
  const from = addDays(s.day, -RULE.spotDays), clear = last(s.logs, l => l.day < s.day && l.newAcne === 0 && l.inflamedAcne === 0)?.day ?? ''
  return Math.max(runOf(s, id), new Set(usesOf(s, id).filter(u => u.day >= from && u.day > clear).map(u => u.day)).size)
}
const hits = (s, p, list) => list.reduce((n, [tag, w]) => n + (s.hasTag(p, [tag]) ? w : 0), 0)
/** 分數最高的優先，同分就挑比較久沒用的。 */
const best = (s, list, score) => [...list].sort((a, b) => score(b) - score(a) || sinceUse(s, b.id) - sinceUse(s, a.id) || (a.id < b.id ? -1 : 1))[0]
/** 有粉刺挑水楊酸，有痘印挑亮白的酸。擦拭棉片會多一層摩擦，分數扣一點。 */
const acidScore = (s, k) => p => (k.comedones ? hits(s, p, [['bha', 3], ['pha', 1]]) : 0) + ((k.marks ?? 0) >= 2 ? hits(s, p, [['brightening', 2], ['aha', 1]]) : 0) - (p.category === 'exfoliant' ? 2 : 0)
const calmingFirst = k => (k.redness ?? 0) >= 2 || (k.itch ?? 0) >= 1 || k.spots > 0
const waterScore = (s, k) => p => (calmingFirst(k) ? hits(s, p, [['soothing', 3], ['ceramide', 1], ['humectant', 1]]) : hits(s, p, [['ceramide', 3], ['humectant', 2], ['soothing', 1]])) - (p.partial ? 2 : 0)

/** 今晚只挑一項重點：酸類、杜鵑花酸、面膜或儀器。回傳挑到的和其他沒挑的原因。 */
function pickFocus(s, safety, k, level) {
  const why = new Map(), own = s.products.filter(p => !p.isPlaceholder && !['finished', 'expired', 'adverse'].includes(p.status))
  const acids = own.filter(p => s.isExfoliating(p)), azelaic = own.filter(p => s.isAzelaic(p)), masks = own.filter(p => p.category === 'mask' && !s.isStrong(p)), devices = own.filter(p => p.category === 'device')
  const usable = l => l.filter(p => ready(s, p)), all = [...acids, ...azelaic, ...masks, ...devices]
  for (const p of all) if (!ready(s, p)) why.set(p.id, usabilityIssues(p, s)[0])
  const done = s.completions.find(c => c.day === s.day && c.slot === 'evening' && ['acid', 'azelaic', 'mask', 'device'].includes(c.stepID) && s.product(c.productID))
  // 打卡和另外記的都算，早上用過也算。比較刺激的優先。
  const now = s.usages.filter(u => u.day === s.day), used = ['acid', 'azelaic', 'strong', 'mask', 'device'].map(t => now.find(u => (t === 'strong' ? s.wasStrong(u) : s.was(u, t)))).find(Boolean)
  const hot = (k.redness ?? 0) >= 2 || (k.itch ?? 0) >= 2 || (k.sting ?? 0) >= 1 || k.spots > 0
  const rest = t => { for (const p of all) if (!why.has(p.id)) why.set(p.id, t) }
  const give = (kind, p, text) => { for (const x of all) if (x.id !== p.id && !why.has(x.id)) why.set(x.id, '今晚已經挑了' + p.name + '，一晚只加一項'); return { kind, p, text, why } }
  if (level === 'repair') { rest('皮膚在刺激狀態，先停'); return used ? { why, head: `今天已經用了${s.product(used.productID)?.name ?? '別項產品'}，還覺得不舒服就用清水洗掉。` } : { why } }
  const spotted = now.find(u => s.was(u, 'medicine')), spotWhy = spotted ? `今天已經擦了${s.product(spotted.productID)?.name ?? '痘痘藥膏'}，不疊在一起` : null
  if (used) {
    const p = s.product(used.productID), name = p?.name ?? '已刪除的產品', kind = done?.stepID, strong = s.wasStrong(used)
    // 用完才覺得不舒服，就不再叫人繼續用，也不補排別的。
    const hurt = strong ? level !== 'calm' && level !== 'unknown' : s.was(used, 'device') && hot
    for (const x of all) if (x.id !== p?.id && !why.has(x.id)) why.set(x.id, `今天已經用了${name}，一天只加一項`)
    const said = { used: true, strong, why, head: `今天已經用了${name}。` }
    if (hurt) return { ...said, text: s.was(used, 'device') ? '皮膚有反應，今晚不要再加熱，擦乳液就好。' : '皮膚有反應，先用清水洗掉，今晚擦乳液就好。' }
    return kind && done.productID === p?.id ? { ...said, kind, p, text: '今晚不再加別的。' } : { ...said, text: '今晚不再加別的。' }
  }
  if (level === 'unknown') { rest('回報膚況後才會安排'); return { why } }
  // 照用的當天是哪一種來算，換一台或換一款也一起計次。
  const week = kind => s.usages.filter(u => u.day < s.day && u.day >= addDays(s.day, -6) && s.was(u, kind)), count = kind => new Set(week(kind).map(u => u.day)).size
  const since = kind => { const u = last(s.usages, x => x.day < s.day && s.was(x, kind)); return u ? daysSince(s.day, u.day) : 999 }, sinceMask = since('mask')
  const need = (k.dryness ?? 0) >= 2 || (k.redness ?? 0) >= 2 || (k.itch ?? 0) >= 1
  const maskWhy = count('mask') >= RULE.extrasPerWeek ? `這 7 天已經敷了 ${RULE.extrasPerWeek} 次` : sinceMask < (need ? RULE.maskGap : RULE.maskIdleGap) ? (need ? '昨晚敷過，隔一天再敷' : '膚況穩定，不用這麼常敷') : null
  const mask = () => { const p = !maskWhy && (usable(masks).find(x => x.id === s.want) ?? best(s, usable(masks), waterScore(s, k))); return p ? give('mask', p, calmingFirst(k) ? '有泛紅、發癢或痘痘，挑舒緩的面膜。' : need ? '有點乾，敷面膜補水。' : '膚況穩定，敷一次保養。') : null }
  const last_ = since('device')
  const deviceWhy = hot ? '有泛紅、刺痛或痘痘，加熱可能更紅' : count('device') >= RULE.extrasPerWeek ? `這 7 天已經用了 ${RULE.extrasPerWeek} 次` : last_ < RULE.deviceGap ? '昨晚用過，隔一天再用' : null
  const device = () => { const p = !deviceWhy && usable(devices)[0]; return p ? give('device', p, '沒有泛紅和痘痘，可以開溫熱幫助保濕。') : null }
  const note = (list, t) => { if (t) for (const p of list) if (!why.has(p.id)) why.set(p.id, t) }
  const strongWhy = level === 'soothe' ? '有點刺激，今晚先不擦' : level === 'dry' ? '太乾了，今晚先補水' : null
  if (strongWhy) {
    note([...acids, ...azelaic], strongWhy)
    note(devices, deviceWhy ?? '有點不穩，先不加熱')
    const got = mask()
    if (got) return got
    note(masks, maskWhy)
    return { why }
  }
  // 膚況平穩：需要時一週最多擦一次酸，剛開始用杜鵑花酸的兩週內不加酸。
  const started = azelaicStart(s), adapting = started && daysSince(s.day, started) < RULE.azelaicStartDays
  const needAcid = k.comedones || (k.marks ?? 0) >= 2
  const acidWhy = spotWhy ? spotWhy : !safety.acidAllowed ? safety.acidBlockers[0] : adapting ? '杜鵑花酸剛開始用，兩週內不加酸' : !needAcid ? '現在沒有明顯粉刺或痘印，不用擦酸' : null
  // 使用者指定今晚要用的優先，但每一項自己的限制照樣檢查。
  const want = [...acids, ...azelaic, ...masks, ...devices].find(p => p.id === s.want && ready(s, p))
  if (want) {
    const kind = acids.includes(want) ? 'acid' : azelaic.includes(want) ? 'azelaic' : want.category
    const no = { acid: acidWhy, azelaic: azelaicBlock(want, s) ?? spotWhy, mask: maskWhy, device: deviceWhy }[kind]
    if (!no) return give(kind, want, '這是你指定今晚要用的。')
    why.set(want.id, no)
  }
  if (!acidWhy) { const p = best(s, usable(acids), acidScore(s, k)); if (p) return give('acid', p, k.comedones ? '膚況平穩，而且有粉刺或顆粒感。' : '膚況平穩，而且有痘印。') }
  note(acids, acidWhy)
  if ((k.dryness ?? 0) >= 2) { const got = mask(); if (got) return got }
  for (const p of azelaic) { const t = azelaicBlock(p, s) ?? spotWhy; if (!t) return give('azelaic', p, '膚況平穩，擦杜鵑花酸顧痘痘和痘印。'); note([p], t) }
  note(devices, deviceWhy)
  const got = mask() ?? device()
  if (got) return got
  note(masks, maskWhy)
  return { why }
}
const FOCUS = {
  acid: ['acid', '等臉全乾，薄擦在需要的地方，避開眼周、嘴角和破皮處。\n持續刺痛就立刻洗掉。'],
  azelaic: ['medicine', '等臉全乾，薄擦在長痘和有痘印的地方。\n剛開始可能有點刺癢，太刺激就洗掉。'],
  mask: ['mask', '照包裝寫的時間拿掉。\n覺得癢、灼熱或刺痛就拿掉，用清水洗掉。'],
  device: ['device', '先擦保濕再開，用最低溫，避開眼周和痘痘。\n時間照說明書，覺得燙就停。'],
}
/** 洗臉固定第一步，防曬固定最後一步，其他的能自己排。 */
export const pinned = i => (stepOf(i.category) === 'cleanser' ? 'first' : i.category === 'sunscreen' ? 'last' : null)
/** 照使用者排的順序放。沒排過的步驟，跟在建議順序的前一步後面。 */
function arrange(items, saved) {
  const mid = items.filter(i => !pinned(i)), known = Array.isArray(saved) ? saved : [], out = mid.filter(i => known.includes(i.id)).sort((a, b) => known.indexOf(a.id) - known.indexOf(b.id))
  mid.forEach((x, n) => { if (!known.includes(x.id)) out.splice(n ? out.indexOf(mid[n - 1]) + 1 : 0, 0, x) })
  return [...items.filter(i => pinned(i) === 'first'), ...out, ...items.filter(i => pinned(i) === 'last')]
}
const FOCUS_RANK = { azelaic: 3, acid: 3, mask: 2, device: 4.2 }

const LATER = { mask: '面膜', acid: '酸類', azelaic: '杜鵑花酸', device: '美容儀器', spot: '痘痘藥膏' }
/** 這一段所有能排的步驟，今天沒輪到的也列出來，才能一次排好順序。 */
export function orderList(s, slot) {
  const today = buildRoutine(s)[slot], has = id => today.some(i => i.id === id), own = s.products.filter(p => !p.isPlaceholder && !['finished', 'expired', 'adverse'].includes(p.status) && p.pauseReason !== '沒在用')
  const rest = s.plan[slot].filter(st => !has(st.id) && !BASIC.includes(stepOf(st.category)) && s.product(st.productIDs[0])).map(st => ({ id: st.id, category: st.category, name: s.product(st.productIDs[0]).name, later: true }))
  const kinds = slot === 'morning' ? [] : [['mask', p => p.category === 'mask' && !s.isStrong(p)], ['acid', p => s.isExfoliating(p)], ['azelaic', p => s.isAzelaic(p)], ['device', p => p.category === 'device'], ['spot', p => p.forSpots && !s.isStrong(p)]]
  for (const [id, test] of kinds) if (!has(id) && own.some(test)) rest.push({ id, category: 'other', at: FOCUS_RANK[id] ?? 4.5, name: LATER[id], later: true })
  const at = i => i.at ?? rank(i.category)
  return arrange([...today, ...rest].sort((a, b) => at(a) - at(b)), s.order?.[slot])
}
/** 指定今晚用這一項，排不排得進去。排不進去就回傳原因。 */
export function tonight(s, id) {
  const r = buildRoutine(new Snapshot({ ...s, want: id }))
  return r.evening.some(i => i.productID === id) ? null : r.skipped.find(x => x.productID === id)?.reason ?? '今天的膚況先不適合'
}
export function buildRoutine(s) {
  const safety = assess(s)
  const r = { day: s.day, mode: 'stable', planVersion: s.plan.version, morning: [], evening: [], skipped: [], reasons: [], safety }
  if (safety.care >= CARE.urgent) {
    const water = { id: 'water', category: 'cleanser', productID: null, name: '清水', instruction: '只用微溫的清水輕輕沖洗，不要搓揉。', optional: false }
    return { ...r, mode: 'stop', morning: [water], evening: [water], reasons: ['你回報了需要就醫的狀況，看診前先停用所有保養品。'] }
  }
  const k = skinNow(s), repair = safety.irritation.length > 0 || safety.care === CARE.doctor
  const worse = worsened(s), red = worse.some(x => x.includes('泛紅') || x.includes('搔癢'))
  const level = repair ? 'repair' : !k.known ? 'unknown' : k.redness === 3 || k.itch === 2 || k.sting === 1 || red ? 'soothe' : k.dryness === 3 || worse.length ? 'dry' : 'calm'
  const focus = pickFocus(s, safety, k, level), strong = focus.strong ?? ['acid', 'azelaic'].includes(focus.kind)
  r.mode = repair ? 'repair' : focus.kind === 'acid' ? 'acidNight' : focus.kind === 'azelaic' ? 'treat' : ['soothe', 'dry'].includes(level) ? 'soothe' : 'stable'
  // 擦酸和杜鵑花酸那晚，洗臉都改用無酸的。醫師說杜鵑花酸能和含酸潔面同一晚用才例外。
  const soft = strong && !(focus.kind === 'azelaic' && focus.p.withWash === true), named = focus.kind === 'azelaic' ? '杜鵑花酸' : focus.kind === 'acid' ? '酸' : '刺激性產品'
  const o = { k, repair, washWhy: `今晚擦${named}，不疊加` }
  r.morning = resolveSteps(s.plan.morning, 'morning', s, { ...o, noWash: repair }, r.skipped)
  r.evening = resolveSteps(s.plan.evening, 'evening', s, { ...o, noWash: repair || soft, noSerum: strong ? `今晚擦${named}，精華先省略` : focus.kind === 'mask' ? '今晚用面膜代替' : '' }, r.skipped)
  const add = (id, p, category, instruction, at, more) => { const i = r.evening.findIndex(x => (x.at ?? rank(x.category)) > at); r.evening.splice(i < 0 ? r.evening.length : i, 0, { id, category, productID: p.id, name: p.name, instruction, optional: !strong || id === 'spot', picked: true, at, ...more }) }
  if (focus.p) {
    const [category, how] = FOCUS[focus.kind]
    add(focus.kind, focus.p, category, how, FOCUS_RANK[focus.kind], { manual: strong })
  }
  // 痘痘局部用的藥膏，只有標明給痘痘用的才會排。
  for (const p of s.products.filter(x => x.forSpots && !s.isStrong(x) && ready(s, x))) {
    const t = !k.spots ? '現在沒有回報痘痘' : repair ? '皮膚在刺激狀態，先停' : strong ? `今晚擦${named}，不疊在一起` : p.stopAfterDays && spotRun(s, p.id) >= p.stopAfterDays ? `已經擦了 ${spotRun(s, p.id)} 天，痘痘還在就先停，問醫師或藥師` : null
    if (t) focus.why.set(p.id, t)
    else add('spot', p, 'medicine', p.howToUse || '只擦在痘痘上。', 4.5)
  }
  for (const [id, reason] of focus.why) r.skipped.push({ slot: 'evening', productID: id, name: s.product(id).name, reason })
  r.level = level
  r.morning = arrange(r.morning, s.order?.morning)
  r.evening = arrange(r.evening, s.order?.evening)
  const nth = r.evening.findIndex(i => i.id === focus.kind) + 1
  if (repair && focus.head) r.reasons.push(focus.head)
  if (safety.irritation.length) r.reasons.push('因為' + join(safety.irritation) + '，今天先修護。', '只留洗臉、乳液和防曬，穩定後會自動加回來。')
  else if (repair) r.reasons.push('先維持基本保養，建議給醫師看。')
  else if (level === 'unknown') r.reasons.push('還沒回報膚況，先排基本的。', '回報後，會從你有的保養品裡挑今晚要加哪一項。')
  else r.reasons.push(focus.head ?? (focus.p ? `今晚加${focus.p.name}，排在第 ${nth} 步。` : '今晚不用多加，基本保養就好。'), focus.text ?? (level === 'calm' ? '膚況平穩，該用的這幾天都用過了。' : '有點刺激，先讓皮膚休息。'))
  const washed = s.usages.some(u => u.day === s.day && s.was(u, 'wash'))
  if (strong && soft && !washed && !repair) r.reasons.push('今晚洗臉改用無酸的，不要再用含酸潔面。')
  if (washed && s.usages.some(u => u.day === s.day && s.wasStrong(u) && s.product(u.productID)?.withWash !== true && (!s.was(u, 'azelaic') || s.usages.some(x => x.day === s.day && x.slot === 'evening' && s.was(x, 'wash'))))) r.reasons.push('今天刺激性產品和含酸潔面都用了，接下來幾天先只做基本保養。')
  if (!s.today && level !== 'unknown') r.reasons.push('今天還沒回報，先照最近一次的膚況排。')
  const y = lastUse(s, u => s.wasStrong(u))
  if (y && y.day === addDays(s.day, -1) && !repair) r.reasons.push('昨晚擦過刺激性產品，今天防曬要擦足。')
  return r
}

function resolveSteps(steps, slot, s, o, skipped) {
  const out = [], { k } = o
  // 同一段有好幾瓶精華時，只挑一瓶最適合今天的。
  const serums = steps.filter(st => st.optional && st.category === 'serum').flatMap(st => st.productIDs.slice(0, 1)).map(id => s.product(id)).filter(p => p && ready(s, p)), ticked = id => { const x = s.completions.find(c => c.day === s.day && c.slot === slot && c.stepID === id && c.productID != null); return x && (s.product(x.productID) ?? { id: x.productID, name: x.name ?? '已刪除的產品', gone: true }) }
  const pick = steps.filter(st => st.category === 'serum').map(st => ticked(st.id)).find(Boolean) ?? best(s, serums, waterScore(s, k))
  for (const step of steps) {
    const first = step.productIDs[0], p1 = s.product(first), name = p1?.name ?? CATEGORY[step.category], serum = step.category === 'serum'
    const skip = (reason, p = p1) => skipped.push({ slot, productID: p?.id ?? null, name: p?.name ?? name, reason })
    const item = (productID, n, optional, instruction = step.instruction) => out.push({ id: step.id, category: step.category, productID, name: n, instruction, optional })
    // 已經打卡的就照實留著，不會因為後來改了膚況換成另一瓶。
    const did = ticked(step.id)
    if (did) { const acidic = s.usages.some(u => u.day === s.day && u.productID === did.id && s.was(u, 'wash')); item(did.id, did.name, step.optional && !did.gone, o.noWash && acidic ? '已經洗過了，今天不用再洗。\n下次先改用無酸的。' : step.instruction); continue }
    if (o.repair && (step.optional || !BASIC.includes(stepOf(step.category)))) { skip('今天先省略，減少刺激'); continue }
    if ((step.optional || serum) && o.noSerum) { skip(o.noSerum); continue }
    let why = '', ok = null, washed = null
    for (const id of step.productIDs) {
      const p = s.product(id)
      if (!p) continue
      if (o.noWash && s.isWash(p)) { washed = p; continue }
      const issues = usabilityIssues(p, s)
      if (!issues.length) { ok = p; break }
      why ||= issues[0]
    }
    if (washed) skip(o.repair ? '含酸，皮膚刺激時先不用' : o.washWhy, washed)
    if (ok && serum && step.optional && pick && ok.id !== pick.id) { skip(`今天挑了${pick.name}，一次一瓶就好`); continue }
    if (ok && serum && step.optional && k.known && k.dryness === 0) { skip('今天不乾，可以省一瓶'); continue }
    if (ok) item(ok.id, ok.name, step.optional, s.isWash(ok) ? '起泡後輕輕帶過，不要停留太久就沖掉。' : step.instruction)
    else if (['cleanser', 'sunscreen'].includes(step.category)) {
      // 清潔和防曬是必要步驟，還沒確認產品時給類別提醒，不指定產品。
      const holder = step.productIDs.map(id => s.product(id)).find(p => p?.isPlaceholder)
      item(holder?.id ?? null, step.category === 'sunscreen' ? '廣效防曬' : '清水或溫和無酸潔膚產品', false, step.category === 'cleanser' && slot === 'evening' ? '還沒有無酸潔面乳的話，用微溫的水多沖幾次。\n擦過防曬的地方要洗乾淨。' : undefined)
    } else skip(why || '沒有可用的產品')
  }
  return out.sort((a, b) => rank(a.category) - rank(b.category))
}

// ---------- 統計 ----------
export function stat(m, logs) {
  const v = vals(logs, l => l[m])
  return v.length ? { mean: sum(v) / v.length, sum: sum(v), n: v.length } : null
}
/** 變化夠大才算有變化，避免把每天的起伏當成趨勢。 */
export function compare(m, now, before, minDays = 4) {
  const a = stat(m, now), b = stat(m, before)
  if (!a || !b || a.n < minDays || b.n < minDays) return null
  const change = a.mean - b.mean, bar = isCount(m) ? Math.max(0.35, b.mean * 0.25) : 0.6
  return { metric: m, now: a, before: b, change, direction: change <= -bar ? 'improved' : change >= bar ? 'worse' : 'unchanged' }
}
const compareAll = (metrics, now, before, minDays) => metrics.map(m => compare(m, now, before, minDays)).filter(Boolean)

/** 執行率只算開始使用後、已經過完的日子。 */
export function adherence(s, n) {
  const first = maxDay(s.profile.startDay, addDays(s.day, -n)), days = daysSince(s.day, first)
  if (days < 1) return null
  const normal = new Set([...s.plan.morning.filter(x => !x.optional).map(x => 'morning' + x.id), ...s.plan.evening.filter(x => !x.optional).map(x => 'evening' + x.id)])
  if (!normal.size) return null
  // 就醫警訊期間只安排清水，照做就算完成。
  const stopped = new Set(['morningwater', 'eveningwater'])
  let need = 0, done = 0
  for (let i = 0; i < days; i++) {
    const d = addDays(first, i), prev = addDays(d, -1)
    const c = new Set(s.completions.filter(x => x.day === d).map(x => x.slot + x.stepID))
    const alarm = s.logs.some(l => l.day <= d && l.day >= prev && hasSeriousAlarm(l))
    const required = alarm || [...c].some(x => stopped.has(x)) ? stopped : normal
    need += required.size
    done += [...required].filter(x => c.has(x)).length
  }
  return done / need
}

export const areaCounts = logs => Object.keys(AREA).map(a => ({ area: a, days: logs.filter(l => l.areas.includes(a)).length })).sort((x, y) => y.days - x.days)

/** 每週新生痘痘。沒有紀錄的週是 null，不當成零。 */
export const weeklyNewAcne = (s, weeks) => Array.from({ length: weeks }, (_, i) => weeks - 1 - i).map(w => {
  const v = vals(s.last(7, w * 7), l => l.newAcne)
  return { start: addDays(s.day, -(w * 7 + 6)), total: v.length ? sum(v) : null, days: v.length }
})

/** 比較「前一到三天有接觸」和「沒有接觸」的日子。只是同時出現，不是因果。 */
export function factorObservations(s, n = 90) {
  const logs = s.last(n).filter(l => l.newAcne != null)
  if (logs.length < 21) return []
  const exposure = []
  for (const f of Object.keys(DIET)) {
    if (f === 'vegetables' || f === 'protein') continue
    const map = {}
    for (const d of s.diets) if (d.factors[f] != null) map[d.day] = (map[d.day] ?? false) || d.factors[f] > 0
    exposure.push([DIET[f], map])
  }
  const table = (rows, key, test) => Object.fromEntries(rows.filter(x => x[key] != null).map(x => [x.day, test(x[key])]))
  exposure.push(['睡不到 6 小時', table(s.sleeps, 'hours', v => v < 6)])
  exposure.push(['壓力 4 級以上', table(s.lifestyles, 'stress', v => v >= 4)])
  if (s.profile.trackCycle) exposure.push(['生理期', table(s.lifestyles, 'period', v => v)])
  return exposure.flatMap(([name, map]) => {
    const yes = [], no = []
    for (const l of logs) {
      const prior = [1, 2, 3].map(i => map[addDays(l.day, -i)]).filter(x => x != null)
      if (prior.length >= 2) (prior.includes(true) ? yes : no).push(l.newAcne)
    }
    if (yes.length < 7 || no.length < 7) return []
    const a = sum(yes) / yes.length, b = sum(no) / no.length
    return [{ name, exposedMean: a, otherMean: b, exposedDays: yes.length, otherDays: no.length, difference: a - b }]
  }).sort((x, y) => Math.abs(y.difference) - Math.abs(x.difference))
}

/** 開始用某產品前後 14 天的比較。 */
export function productEffect(p, s) {
  const days = s.usages.filter(u => u.productID === p.id).map(u => u.day).sort(), first = days[0]
  if (!first || days.length < 4 || daysSince(s.day, first) < 7) return []
  const end = addDays(first, 14), start = addDays(first, -14)
  return compareAll(['newAcne', 'inflamedAcne', 'dryness', 'redness', 'itch', 'sting'], s.logs.filter(l => l.day > first && l.day <= end), s.logs.filter(l => l.day <= first && l.day > start))
}

// ---------- 事實清單 ----------
export function buildFacts(s) {
  const out = [], add = (topic, text) => out.push({ id: `F${out.length + 1}`, topic, text })
  for (const w of [7, 14, 30, 90]) {
    const now = s.last(w)
    if (!now.length) continue
    if (now[0].day > addDays(s.day, -w + 1) && w > 14 && out.some(f => f.topic === '膚況') && (s.logs[0]?.day ?? s.day) > addDays(s.day, -Math.trunc(w / 2))) continue
    const parts = METRICS.flatMap(m => { const x = stat(m, now); return x ? [isCount(m) ? `${METRIC[m]}共 ${x.sum} 顆（${x.n} 天）` : `${METRIC[m]}平均 ${f1(x.mean)} 級（${x.n} 天）`] : [] })
    if (parts.length) add('膚況', `最近 ${w} 天，有 ${now.length} 天紀錄：` + join(parts))
  }
  for (const [label, w] of [['這 7 天和前 7 天', 7], ['這 30 天和前 30 天', 30]]) {
    for (const x of compareAll(METRICS, s.last(w), s.last(w, w), w === 7 ? 4 : 10)) {
      if (x.direction !== 'unchanged' || isCount(x.metric)) add('變化', `${label}比，${METRIC[x.metric]}每天平均從 ${f1(x.before.mean)} 變成 ${f1(x.now.mean)}，${VERDICT[x.direction]}`)
    }
  }
  const areas = areaCounts(s.last(30)).filter(a => a.days > 0)
  if (areas.length) add('位置', '最近 30 天長痘位置：' + join(areas.map(a => `${AREA[a.area]} ${a.days} 天`)))
  for (const l of s.last(7).reverse()) {
    const p = METRICS.filter(m => l[m] != null).map(m => `${METRIC[m]} ${l[m]}`)
    if (l.wound === true) p.push('有傷口')
    if (l.peeling === true) p.push('有脫皮')
    if (l.procedure === true) p.push(`做過療程${l.procedureNote ? `，${l.procedureNote}` : ''}`)
    if (p.length) add('每日', `${short(l.day)}：` + join(p))
  }
  const ad = adherence(s, 14)
  if (ad != null) add('執行', `最近 14 天保養執行率 ${percent(ad)}`)
  const month = addDays(s.day, -30), fortnight = addDays(s.day, -14)
  for (const p of s.products) {
    const used = s.usages.filter(u => u.productID === p.id && u.day > month).length, issues = usabilityIssues(p, s)
    const tags = [...s.tags(p.id)].filter(needsCare).map(t => TAG[t]).sort()
    add('產品', `${p.id} ${p.name}，${CATEGORY[p.category]}，${STATUS[p.status]}，30 天內用 ${used} 次` + (tags.length ? `，含${join(tags)}` : '') + (issues.length ? `，目前不能用：${issues[0]}` : ''))
    for (const c of productEffect(p, s)) if (c.direction !== 'unchanged') add('產品成效', `開始用 ${p.id} ${p.name}後 14 天，${METRIC[c.metric]}從 ${f1(c.before.mean)} 變成 ${f1(c.now.mean)}，${VERDICT[c.direction]}`)
  }
  for (const a of s.reactions.slice(-5)) add('不良反應', `${short(a.day)} ${s.product(a.productID)?.name ?? '未指定產品'}：${join(a.symptoms)}，${a.severity} 級，` + (a.resolvedOn == null ? '還沒恢復' : '已恢復'))
  for (const f of factorObservations(s).slice(0, 6)) add('生活', `${f.name}之後 1 到 3 天，新生痘痘平均 ${f1(f.exposedMean)} 顆（${f.exposedDays} 天），其他日子 ${f1(f.otherMean)} 顆（${f.otherDays} 天），只是同時出現，不是因果`)
  const sl = vals(s.sleeps.filter(x => x.day > fortnight), x => x.hours)
  if (sl.length) add('睡眠', `最近 14 天平均睡 ${f1(sum(sl) / sl.length)} 小時（${sl.length} 天紀錄）`)
  const st = vals(s.lifestyles.filter(x => x.day > fortnight), x => x.stress)
  if (st.length) add('壓力', `最近 14 天壓力平均 ${f1(sum(st) / st.length)} 級（${st.length} 天紀錄）`)
  for (const f of Object.keys(DIET)) {
    const v = vals(s.diets.filter(x => x.day > fortnight), x => x.factors[f])
    if (v.length) add('飲食', `最近 14 天${DIET[f]} ${sum(v)} 份（${v.length} 筆紀錄）`)
  }
  for (const v of s.versions.slice(-6)) add('策略', `第 ${v.version} 版，${short(v.effectiveDay)} 起：${v.newSummary}。結果：` + (v.withdrawnOn != null ? '已撤回' : VERDICT[v.verdict] ?? '觀察中') + (v.observedResult ? `，${v.observedResult}` : ''))
  for (const a of s.photoAnalyses.slice(-4)) {
    const f = a.findings.filter(x => x.level !== 'undetermined').map(x => FEATURE[x.feature] + LEVEL[x.level])
    if (f.length) add('照片', `${short(a.day)} 照片：` + join(f))
  }
  return out
}

/** 資料缺口。分析時一定要說明。 */
export function dataGaps(s) {
  const g = [], week = s.last(7).length, month = s.last(30).length, from = addDays(s.day, -14)
  if (week < 4) g.push(`最近 7 天只有 ${week} 天膚況紀錄，還不能比較每週變化`)
  if (s.last(7, 7).length < 4) g.push('前一週的膚況紀錄不足，沒有可以比較的對象')
  if (month < 21) g.push(`最近 30 天只有 ${month} 天紀錄，還看不出飲食、睡眠和膚況的關係`)
  if (!s.diets.some(x => x.day > from)) g.push('最近 14 天沒有飲食紀錄')
  if (!s.sleeps.some(x => x.day > from)) g.push('最近 14 天沒有睡眠紀錄')
  return g
}

// ---------- 策略 ----------
const copy = x => structuredClone(x)
const nextVersion = (s, base) => (s.versions.length ? Math.max(...s.versions.map(v => v.version)) : base) + 1

/** 依一項變更產生新計畫。沒有通過安全檢核會丟出錯誤。 */
export function newPlan(change, s) {
  const why = blockReason(change, s)
  if (why) throw new Error(why)
  // 拿掉的步驟就是計畫裡的酸類時，等於暫停酸類。
  const c = change.action === 'remove_step' && change.productID != null && change.productID === s.plan.acid?.productID ? { action: 'pause_acid' } : change
  const plan = copy(s.plan), changed = []
  if (plan.acid) plan.acid.minIntervalDays = acidGap(plan.acid)
  plan.id = newID()
  plan.version = nextVersion(s, s.plan.version)
  plan.effectiveDay = s.day
  const p = s.product(c.productID), set = (x, e) => { const y = { ...copy(x), ...e }; changed.push(y); return y }
  const drop = id => {
    for (const k of ['morning', 'evening']) plan[k] = plan[k].map(st => ({ ...st, productIDs: st.productIDs.filter(x => x !== id) })).filter(st => st.productIDs.length || BASIC.includes(st.category))
  }
  switch (c.action) {
    case 'pause_product':
      set(p, { status: 'paused', pauseReason: '策略調整' })
      if (!BASIC.includes(p.category)) drop(p.id)
      if (plan.acid?.productID === p.id) plan.acid.userConfirmed = false
      plan.title = `暫停${p.name}`
      break
    case 'remove_step':
      if (c.slot) plan[c.slot] = plan[c.slot].filter(st => st.productIDs[0] !== p.id)
      else drop(p.id)
      plan.title = `減少步驟：${p.name}`
      break
    case 'pause_acid': {
      plan.acid.userConfirmed = false
      const x = s.product(plan.acid.productID)
      if (x?.status === 'active') set(x, { status: 'paused', pauseReason: '策略調整' })
      plan.title = '暫停酸類'
      break
    }
    case 'reduce_acid': case 'increase_acid':
      plan.acid.minIntervalDays = c.intervalDays
      plan.title = `酸類改成至少間隔 ${c.intervalDays} 天`
      break
    case 'start_acid': {
      const x = set(p ?? s.product(plan.acid?.productID), { status: 'active', pauseReason: '' })
      plan.acid = { productID: x.id, weekday: plan.acid?.weekday ?? 7, minIntervalDays: c.intervalDays ?? (plan.acid?.userConfirmed ? plan.acid.minIntervalDays : RULE.startAcidInterval), earliest: maxDay(s.day, s.acidEarliest), userConfirmed: true }
      plan.title = `${x.name}加入輪替`
      break
    }
    case 'add_product': case 'resume_product': {
      const x = set(p, { status: 'active', pauseReason: '' })
      plan.title = `加入${x.name}`
      if (isOccasional(x)) break // 面膜和藥膏需要時才用，不放進每天的步驟。
      const put = slot => {
        const steps = plan[slot], same = BASIC.includes(stepOf(x.category)) && steps.find(st => st.category === stepOf(x.category))
        if (c.exact && same) same.productIDs = same.productIDs.filter(id => id !== x.id)
        if (steps.some(st => st.productIDs.includes(x.id))) return
        if (same) { same.productIDs.unshift(x.id); return }
        const at = steps.findIndex(st => rank(st.category) > rank(x.category))
        steps.splice(at < 0 ? steps.length : at, 0, { id: `${slot}-${x.id}`, category: x.category, productIDs: [x.id], optional: true, instruction: x.howToUse || '取少量使用，有不適就停用。' })
      }
      if (x.category === 'sunscreen') put('morning')
      else {
        if (c.slot !== 'evening') put('morning')
        if (c.slot !== 'morning') put('evening')
      }
    }
  }
  const after = new Snapshot({ ...s, products: s.products.map(x => changed.find(y => y.id === x.id) ?? x), plan })
  // 暫停和減少只看這次有沒有造成新問題，不能被原本就有的問題擋住。
  const old = isConservative(c.action) || c.exact ? violations(s.plan, s) : []
  const bad = violations(plan, after).find(x => !old.includes(x))
  if (bad) throw new Error(bad)
  return { plan, products: changed }
}

const upsert = (list, x) => { const i = list.findIndex(y => y.id === x.id); if (i < 0) list.push(x); else list[i] = x }

/** 套用一項建議，直接寫進 db。 */
export function applyChange(db, r, s, author, confirmed) {
  if (!isConservative(r.change.action) && !confirmed) throw new Error('這項調整要你確認後才能執行')
  const { plan, products } = newPlan(r.change, s)
  const v = { id: newID(), version: plan.version, previousPlanID: s.plan.id, planID: plan.id, previousSummary: s.plan.title, newSummary: plan.title, reason: r.reason, effectiveDay: s.day, expected: r.successCriteria, observeDays: r.observeDays, stopCondition: r.stopCondition, change: r.change, author, observedResult: '' }
  db.plans.forEach(x => { x.isActive = false })
  db.plans.push(plan)
  for (const p of products) upsert(db.products, p)
  db.versions.push(v)
  return v
}

/** 撤回：把前一版的內容存成新的一版，舊紀錄都保留。 */
export function withdrawVersion(db, v, s) {
  const old = db.plans.find(p => p.id === v.previousPlanID)
  if (!old) throw new Error('第一版沒有前一版可以恢復')
  const plan = { ...copy(old), id: newID(), version: nextVersion(s, 0), effectiveDay: s.day, isActive: true }, now = s.plan.acid
  // 恢復舊計畫不能順便恢復酸類，要重新確認。
  if (plan.acid) {
    plan.acid.minIntervalDays = acidGap(plan.acid)
    if (now?.userConfirmed !== true || v.change?.action === 'pause_acid') plan.acid.userConfirmed = false
    if (now && plan.acid.minIntervalDays < now.minIntervalDays) plan.acid.minIntervalDays = now.minIntervalDays
  }
  const known = violations(s.plan, s), bad = violations(plan, s).find(x => !known.includes(x))
  if (bad) throw new Error(`前一版現在不安全：${bad}`)
  db.plans.forEach(x => { x.isActive = false })
  db.plans.push(plan)
  db.versions.find(x => x.id === v.id).withdrawnOn = s.day
  db.versions.push({ id: newID(), version: plan.version, previousPlanID: s.plan.id, planID: plan.id, previousSummary: s.plan.title, newSummary: `恢復成：${plan.title}`, reason: `撤回第 ${v.version} 版`, effectiveDay: s.day, expected: v.expected, observeDays: 14, stopCondition: v.stopCondition, author: '你', observedResult: '' })
}

/** 比較生效前後。痘痘至少看 28 天，刺激反應 7 天就能看。 */
export function evaluateVersion(v, s) {
  const elapsed = daysSince(s.day, v.effectiveDay), from = addDays(s.day, -Math.min(Math.max(elapsed, 1), 28)), start = addDays(v.effectiveDay, -28)
  const after = s.logs.filter(l => l.day > v.effectiveDay && l.day <= s.day && l.day > from), before = s.logs.filter(l => l.day <= v.effectiveDay && l.day > start)
  const irritation = compareAll(['dryness', 'redness', 'itch', 'sting'], after, before, 5), acne = compareAll(['newAcne', 'inflamedAcne', 'texture'], after, before, 5)
  const details = [...irritation, ...acne].map(c => `${METRIC[c.metric]}從 ${f1(c.before.mean)} 變成 ${f1(c.now.mean)}，${VERDICT[c.direction]}`)
  const rate = adherence(s, Math.min(elapsed, 28)), done = (verdict, ...extra) => ({ verdict, details: [...details, ...extra], adherence: rate })
  if (elapsed < 7 || !details.length) return done('insufficient', `生效 ${Math.max(0, elapsed)} 天，前後紀錄還不夠比較`)
  if (irritation.some(c => c.direction === 'worse')) return done('worse')
  if (rate != null && rate < 0.5) return done('insufficient', `執行率只有 ${percent(rate)}，還不能判斷策略有沒有效`)
  if (elapsed < 28) return irritation.some(c => c.direction === 'improved') ? done('improved', '刺激反應下降，痘痘要滿 4 週才判斷') : done('insufficient', '痘痘的變化要滿 4 週才判斷')
  const better = [...acne, ...irritation].filter(c => c.direction === 'improved').length, worse = acne.filter(c => c.direction === 'worse').length
  return done(worse > 0 && better === 0 ? 'worse' : better > worse ? 'improved' : 'unchanged')
}

/** 更新所有還沒定案的版本。回傳有沒有改到。 */
export function refreshEvaluations(db, s) {
  const live = s.versions.filter(v => v.withdrawnOn == null)
  let touched = false
  live.forEach((v, i) => {
    // 被下一版取代後，成效看到被取代那天為止。
    const end = live[i + 1]?.effectiveDay ?? s.day
    if (end < addDays(s.day, -1) && v.verdict != null) return
    const e = evaluateVersion(v, new Snapshot({ ...s, day: maxDay(end, v.effectiveDay) })), x = db.versions.find(y => y.id === v.id), text = join(e.details)
    if (x.verdict === e.verdict && x.observedResult === text) return
    x.verdict = e.verdict
    x.observedResult = text
    touched = true
  })
  return touched
}

/** 以前試過同樣的調整，結果不好。 */
export function pastFailure(c, s) {
  if (isConservative(c.action)) return null
  return last(s.versions, v => {
    const o = v.change
    if (!o) return false
    const same = (o.action === c.action && (o.productID ?? '') === (c.productID ?? '')) || (c.productID != null && o.productID === c.productID && !isConservative(o.action))
    return same && (v.verdict === 'worse' || v.withdrawnOn != null) && daysSince(s.day, v.effectiveDay) <= 365
  }) ?? null
}

/** 建議在顯示前都要走這一關：安全規則、過去成效、內容完整。 */
export function screen(list, s) {
  const hide = (r, blockedReason, reason) => Object.assign(r, { status: 'blocked', blockedReason, title: '已擋下一項建議', reason, risk: '未顯示', stopCondition: '未顯示', successCriteria: '未顯示', change: { action: 'observe_only' } })
  return list.flatMap(x => {
    const r = { ...x }, texts = [r.title, r.reason, r.risk, r.stopCondition, r.successCriteria]
    if (texts.some(t => !t.trim()) || !r.evidence.length) return []
    r.observeDays = Math.min(Math.max(r.observeDays, 7), 84)
    const aboutAcid = ['start_acid', 'increase_acid', 'reduce_acid'].includes(r.change.action)
    const text = textViolation(texts.join('\n'))
    if (text) return [hide(r, `內容${text}，已擋下`, '這項建議不符合安全規則，所以不顯示內容。')]
    if (texts.some(t => acidContradiction(t, s) && (!aboutAcid || /今天|今晚|現在|馬上|立刻擦|每天|天天|每晚/.test(t)))) return [hide(r, '和今天的安全計畫不一致', '內容叫你用酸，和今天的安全計畫不一致，所以不顯示。')]
    const why = blockReason(r.change, s), f = why ? null : pastFailure(r.change, s)
    if (why) Object.assign(r, { status: 'blocked', blockedReason: why })
    else if (f) Object.assign(r, { status: 'blocked', blockedReason: `${short(f.effectiveDay)} 試過類似的調整，結果是${f.withdrawnOn != null ? '已撤回' : VERDICT[f.verdict] ?? '不好'}` })
    return [r]
  })
}

/** 保守調整能不能自動執行。一定要有紀錄支持。 */
export function canAutoApply(r, s) {
  const a = r.change.action
  if (r.status !== 'pending' || !isConservative(a) || a === 'observe_only') return false
  const irritated = assess(s).irritation.length > 0
  if (a === 'pause_acid' || a === 'reduce_acid') return irritated && s.plan.acid?.userConfirmed === true
  if (a !== 'pause_product') return false
  const p = s.product(r.change.productID)
  if (p?.status !== 'active') return false
  const reaction = s.reactions.some(x => x.productID === p.id && x.resolvedOn == null)
  return BASIC.includes(p.category) ? reaction : reaction || (irritated && productEffect(p, s).some(c => c.direction === 'worse'))
}

// ---------- 規則整理 ----------
export function changeLines(s, kind) {
  const w = kind === 'monthly' ? 30 : 7, cmp = compareAll(METRICS, s.last(w), s.last(w, w), w === 7 ? 4 : 10), lines = []
  const pick = d => cmp.filter(c => c.direction === d).map(c => METRIC[c.metric]), good = pick('improved'), bad = pick('worse')
  if (!cmp.length) lines.push('紀錄還不夠比較前後變化，先維持目前的安全計畫。')
  else {
    if (good.length) lines.push(`和前 ${w} 天比，${join(good)}有改善。`)
    if (bad.length) lines.push(`和前 ${w} 天比，${join(bad)}變差，要留意。`)
    if (!good.length && !bad.length) lines.push(`和前 ${w} 天比，各項指標沒有明顯變化。`)
  }
  const a = adherence(s, w)
  if (a != null) lines.push(`這段期間的保養執行率是 ${percent(a)}。`)
  return { lines, watch: uniq([...bad, '新生痘痘', '乾燥', '泛紅']).slice(0, 3) }
}

export function ruleAnalysis(s, kind) {
  const { lines, watch } = changeLines(s, kind)
  return { id: newID(), day: s.day, createdAt: nowStamp(), kind, summary: lines.join('\n'), limits: dataGaps(s), watchNext: watch, recommendations: screen(ruleRecommendations(s, buildFacts(s)), s) }
}

function ruleRecommendations(s, facts) {
  const out = [], safety = assess(s)
  const ev = (topic, key) => facts.filter(f => f.topic === topic && (!key || f.text.includes(key))).map(f => f.text).slice(0, 3)
  const add = (title, reason, evidence, confidence, risk, observeDays, stopCondition, successCriteria, change) => out.push({ id: newID(), title, reason, evidence, confidence, risk, observeDays, stopCondition, successCriteria, change, status: 'pending', blockedReason: '' })
  // 1. 用了之後變差的產品
  for (const p of s.products) {
    if (p.status !== 'active') continue
    const worse = productEffect(p, s).filter(c => c.direction === 'worse'), open = s.reactions.some(r => r.productID === p.id && r.resolvedOn == null)
    if (!open && !worse.some(c => ['itch', 'sting', 'redness', 'dryness'].includes(c.metric))) continue
    add(`暫停${p.name}`, open ? '這個產品有還沒恢復的不良反應。' : `開始用之後，${join(worse.map(c => METRIC[c.metric]))}變差。\n這只是時間上接近，暫停觀察才能確認。`,
      ev(open ? '不良反應' : '產品成效', p.name), open ? 'medium' : 'low', '暫停期間保濕可能不夠，乾燥時多補一層乳液。', 14, '暫停後症狀反而加重，就恢復原本做法並考慮就醫', '14 天內搔癢、刺痛和泛紅下降', { action: 'pause_product', productID: p.id })
  }
  // 2. 正在用酸又變乾、變紅
  const a = s.plan.acid, acid = a && s.product(a.productID)
  if (a?.userConfirmed && acid?.status === 'active') {
    const c = compareAll(['dryness', 'redness', 'sting', 'itch'], s.last(7), s.last(7, 7), 4).filter(x => x.direction === 'worse')
    if (c.length) add('暫停酸類', `使用酸類期間，${join(c.map(x => METRIC[x.metric]))}加重。`, ev('變化'), 'medium', '粉刺和顆粒感可能暫時變多。', 14, '刺激反應沒有下降就考慮就醫', '14 天內乾燥和泛紅回到原本程度', { action: 'pause_acid' })
  } else if (acid && s.day >= s.acidEarliest && !safety.irritation.length && safety.care < CARE.doctor && unstable(s) === null && acid.status !== 'adverse') {
    // 3. 穩定後才提出恢復酸類。還沒確認耐受時，先請使用者測試。
    if (!acid.toleranceConfirmed) add(`先確認${acid.name}的耐受`, '最近膚況穩定，可以開始準備。\n以前用過沒有不適，就到產品頁打開「確認耐受」，沒用過就先做 7 天局部測試。', ev('膚況'), 'medium', '測試的位置可能發紅或刺痛。', 7, '測試處刺痛、發紅或脫皮就停止', '測試 7 天沒有不適', { action: 'observe_only' })
    else add(`把${acid.name}加入輪替`, '最近一週乾燥和泛紅都在 2 級以下，也沒有刺痛，可以一週用一次。', ev('膚況'), 'low', '可能乾燥、脫皮或刺痛，白天也更容易曬傷。', 28, '出現傷口、脫皮、刺痛、搔癢或泛紅加重，就立刻停用', '4 週後顆粒感下降，而且乾燥和泛紅沒有加重', { action: 'start_acid', productID: a.productID, intervalDays: RULE.startAcidInterval })
  }
  // 4. 執行率太低
  const rate = adherence(s, 14), serum = s.plan.evening.find(x => x.optional)?.productIDs[0]
  if (rate != null && daysSince(s.day, s.profile.startDay) >= 7 && rate < 0.5 && serum) add('先減少步驟', '執行率不到一半，先把可省略的精華拿掉，比較容易每天做到。', ev('執行'), 'medium', '保濕可能略減，乾燥時多補一層乳液。', 14, '乾燥加重就恢復精華', '執行率提高到 70% 以上', { action: 'remove_step', productID: serum })
  // 5. 生活因素，只觀察
  const f = factorObservations(s).find(x => x.difference >= 0.4)
  if (f) add(`觀察${f.name}`, '有這個情況之後的幾天，新生痘痘比較多。\n這只是同時出現，不代表是原因，所以先記錄，不需要完全戒掉。', ev('生活', f.name), 'low', '不要因此整類食物都不吃，避免營養不足。', 28, '造成壓力或飲食不均衡，就停止觀察', '多記 4 週後，兩組差距仍然存在', { action: 'observe_only' })
  // 6. 還沒確認防曬
  if (!s.products.some(p => p.category === 'sunscreen' && !p.isPlaceholder)) add('先補上防曬產品', '產品庫還沒有確認過的防曬。\n防曬能減少痘印變深，也是恢復酸類的前提。', ev('產品', '防曬'), 'high', '新防曬也可能刺激，先在下顎試用 7 天。', 7, '試用處發紅或發癢就換一款', '試用 7 天沒有不適', { action: 'observe_only' })
  return out
}

// ---------- CSV ----------
export function toCSV(db) {
  const by = k => Object.fromEntries(db[k].map(x => [x.day, x])), sleep = by('sleeps'), life = by('lifestyles'), yn = b => (b == null ? '' : b ? '是' : '否')
  // 開頭是公式符號時加單引號，避免 Excel 當成公式執行。
  const esc = v => { const t = String(v ?? ''); return `"${(/^[=+\-@\t]/.test(t) ? `'${t}` : t).replaceAll('"', '""')}"` }
  const rows = [['日期', ...Object.values(METRIC), '位置', '類型', '傷口', '脫皮', '療程', '睡眠時數', '壓力', '備註']]
  for (const l of [...db.logs].sort((a, b) => (a.day < b.day ? -1 : 1))) rows.push([l.day, ...METRICS.map(m => l[m] ?? ''), join(l.areas.map(a => AREA[a])), join(l.types.map(a => ACNE[a])), yn(l.wound), yn(l.peeling), yn(l.procedure), sleep[l.day]?.hours != null ? f1(sleep[l.day].hours) : '', life[l.day]?.stress ?? '', l.note])
  return '\ufeff' + rows.map(r => r.map(esc).join(',')).join('\r\n')
}
