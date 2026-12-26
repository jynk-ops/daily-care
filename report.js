// 每天的狀態和差異報告。只看傳進來的資料，不連網路。
// 只說數字差多少。瘦得多、吃得少、斷食久都不算進步，只有膚況的週比和月比會說改善或加重。
import { addDays, METRIC, METRICS, isCount } from './core.js'

const EPS = 1e-9, sum = a => a.reduce((x, y) => x + y, 0), num = v => typeof v === 'number' && Number.isFinite(v)
/** 兩邊各要幾天有填，才能比。 */
export const NEED = { 1: 1, 7: 4, 30: 21 }
export const NAMES = { weight: '體重', sleepMinutes: '睡眠', kcal: '熱量', fastMinutes: '斷食', carePct: '保養完成率', ...METRIC }
export const GROUPS = { 身體: ['weight', 'sleepMinutes', 'kcal', 'fastMinutes'], 膚況: METRICS, 保養: ['carePct'] }

/** 膚況有填任何一項才算回報過。 */
export const filled = l => !!l && (METRICS.some(m => l[m] != null) || ['wound', 'peeling', 'procedure'].some(k => l[k] != null) || !!(l.areas?.length || l.types?.length || l.alarms?.length || l.note?.trim()))

/** 某一天某一項的值，沒有就是 null。斷食算在重新開始吃的那天。 */
export function valueOn(db, metric, day, localDay) {
  switch (metric) {
    case 'weight': return db.weights.find(x => x.day === day)?.kg ?? null
    case 'sleepMinutes': { const h = db.sleeps.find(x => x.day === day)?.hours; return h == null ? null : h * 60 }
    case 'fastMinutes': return db.fasts.filter(f => f.start != null && f.start > f.end && localDay(new Date(f.start)) === day).map(f => Math.round((f.start - f.end) / 6e4))
    case 'kcal': return { complete: db.foodDays.some(x => x.day === day && x.complete), meals: db.diets.filter(x => x.day === day && x.title).map(x => (num(x.kcalLow) && num(x.kcalHigh) ? [x.kcalLow, x.kcalHigh] : null)) }
    case 'carePct': { const p = db.careDays.find(x => x.day === day); if (!p) return null; const did = new Set(db.completions.filter(c => c.day === day).map(c => `${c.slot}-${c.stepID}`)); return [p.steps.filter(s => did.has(s)).length, p.steps.length] }
    default: return db.logs.find(x => x.day === day)?.[metric] ?? null
  }
}

/** 整理成可以計算的一天。不能用的回 null。 */
function usable(metric, v) {
  if (v == null) return null
  if (metric === 'fastMinutes') { const a = v.filter(x => num(x) && x > 0); return a.length ? Math.max(...a) : null }
  if (metric === 'kcal') return v.complete && v.meals.length && v.meals.every(m => m && num(m[0]) && num(m[1]) && m[0] >= 0 && m[0] <= m[1]) ? [sum(v.meals.map(m => m[0])), sum(v.meals.map(m => m[1]))] : null
  if (metric === 'carePct') return v[1] > 0 ? v : null
  return num(v) ? v : null
}
const mean = a => sum(a) / a.length
/** 比較兩段時間。get(day) 回傳那天的值。 */
export function compare(metric, span, endDay, get) {
  const part = back => Array.from({ length: span }, (_, i) => usable(metric, get(addDays(endDay, -back - i)))).filter(x => x != null)
  const now = part(0), before = part(span), validDays = [before.length, now.length], out = (status, delta, a = null, b = null) => ({ metric, status, delta, before: a, now: b, validDays })
  const total = a => (metric === 'kcal' ? [mean(a.map(x => x[0])), mean(a.map(x => x[1]))] : metric === 'carePct' ? sum(a.map(x => x[0])) / sum(a.map(x => x[1])) * 100 : mean(a))
  const a = before.length ? total(before) : null, b = now.length ? total(now) : null
  if (validDays.some(n => n < NEED[span])) return out('資料不足', null, a, b)
  if (metric === 'kcal') {
    if (a[0] <= b[1] && b[0] <= a[1]) return out('範圍重疊', null, a, b)
    const up = b[0] > a[1], gap = up ? b[0] - a[1] : a[0] - b[1], delta = (b[0] + b[1] - a[0] - a[1]) / 2
    return out(gap < 100 - EPS ? '接近' : up ? '較高' : '較低', delta, a, b)
  }
  const delta = Number((b - a).toFixed(9)), bar = { weight: 0.3, sleepMinutes: 30, fastMinutes: 30, carePct: 10 }[metric] ?? (isCount(metric) ? Math.max(0.35, a * 0.25) : 0.6)
  if (Math.abs(delta) < bar - EPS) return out('接近', delta, a, b)
  if (metric === 'carePct') return out(delta > 0 ? '完成率提高' : '完成率降低', delta, a, b)
  const judged = span > 1 && metric in METRIC && metric !== 'oiliness'
  return out(judged ? (delta < 0 ? '改善' : '加重') : delta > 0 ? '較高' : '較低', delta, a, b)
}

/** 一整份報告。partial 是還沒過完的今天，保養完成率先不比。 */
export function report(db, span, endDay, localDay, { today, hideKcal } = {}) {
  return Object.values(GROUPS).flat().filter(m => !(m === 'kcal' && hideKcal)).map(m => {
    if (m === 'carePct' && endDay === today) {
      if (span === 1) return { metric: m, status: '今日進行中', delta: null, before: null, now: null, validDays: [0, 0] }
      return compare(m, span, addDays(endDay, -1), d => valueOn(db, m, d, localDay))
    }
    return compare(m, span, endDay, d => valueOn(db, m, d, localDay))
  })
}

/** 有任何紀錄的日子，新的在前面。 */
export function daysWithRecords(db, localDay) {
  return [...new Set([...db.logs.filter(filled), ...db.weights, ...db.sleeps, ...db.diets.filter(x => x.title), ...db.photos, ...db.completions].map(x => x.day).concat(db.fasts.map(f => localDay(new Date(f.start ?? f.end)))))].sort().reverse()
}
