// 資料存在這支手機的瀏覽器資料庫。這個檔案沒有任何連網程式。
import { newID, nowStamp, localDay } from './core.js'

const DB = 'skin-assistant', KEYS = ['products', 'ingredients', 'plans', 'logs', 'usages', 'completions', 'reactions', 'diets', 'sleeps', 'lifestyles', 'versions', 'photos', 'photoAnalyses', 'analyses', 'chat', 'copies', 'weights', 'fasts', 'foodDays', 'tipDone', 'careDays']
const MAGIC = new TextEncoder().encode('SKINWEB1'), ROUNDS = 600000

export const emptyDB = () => ({ format: 1, profile: null, settings: { onboarded: false }, ...Object.fromEntries(KEYS.map(k => [k, []])) })

let conn
const open = () => (conn ??= new Promise((ok, no) => {
  const r = indexedDB.open(DB, 1)
  r.onupgradeneeded = () => { r.result.createObjectStore('state'); r.result.createObjectStore('photos') }
  r.onsuccess = () => {
    r.result.onclose = () => { conn = null }
    r.result.onversionchange = () => { r.result.close(); conn = null }
    ok(r.result)
  }
  r.onerror = () => { conn = null; no(r.error) }
}))
/** 一次交易。全部成功才算成功。 */
async function tx(stores, mode, work) {
  const d = await open()
  return new Promise((ok, no) => {
    const t = d.transaction(stores, mode), out = work(...stores.map(s => t.objectStore(s)))
    t.oncomplete = () => ok(out?.result)
    t.onerror = t.onabort = () => no(t.error ?? new Error('沒有存成功'))
  })
}

/** 舊版存的資料沒有新欄位，讀進來時補上空的。 */
export const loadState = async () => ({ ...emptyDB(), ...await tx(['state'], 'readonly', s => s.get('db')) })
export const saveState = db => tx(['state'], 'readwrite', s => s.put(db, 'db'))
/** 照片和紀錄同時寫入，不會只存到一半。 */
export const saveWithPhotos = (db, put = {}, remove = []) => tx(['state', 'photos'], 'readwrite', (s, p) => {
  for (const [k, v] of Object.entries(put)) p.put(v, k)
  for (const k of remove) if (k) p.delete(k)
  s.put(db, 'db')
})
export const loadPhoto = name => tx(['photos'], 'readonly', (p) => p.get(name))
export const photoNames = () => tx(['photos'], 'readonly', p => p.getAllKeys())
export const eraseAll = () => tx(['state', 'photos'], 'readwrite', (s, p) => { s.clear(); p.clear() })

// ---------- 初始資料 ----------
/** 只檢查形狀，不改內容。 */
export function checkSeed(o) {
  if (o?.kind !== 'skin-seed' || !o.profile || !Array.isArray(o.products) || !Array.isArray(o.ingredients) || !o.plan) throw new Error('這不是女神計劃的初始資料。\n請選「初始資料.json」。')
  return o
}
export function fromSeed(o) {
  checkSeed(o)
  const db = emptyDB(), plan = { ...o.plan, isActive: true }
  db.profile = { id: 'me', prescriptions: '', trackCycle: false, ...o.profile }
  db.products = o.products
  db.ingredients = o.ingredients.map(i => ({ id: newID(), ...i }))
  db.plans = [plan]
  db.versions = [{ ...o.version, planID: plan.id }]
  return db
}

// ---------- 加密備份 ----------
async function key(password, salt) {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUNDS }, raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}
/** 檔案內容：識別字、亂數、加密後的紀錄和照片。備份密碼和 AI 金鑰不在裡面。 */
export async function makeBackup(db, password) {
  if ([...password].length < 8) throw new Error('密碼至少要 8 個字。')
  const files = [], blobs = []
  for (const n of await photoNames()) { const b = new Uint8Array(await loadPhoto(n)); files.push([n, b.length]); blobs.push(b) }
  const { backupPassword, ai, ...settings } = db.settings
  const head = new TextEncoder().encode(JSON.stringify({ format: 1, createdAt: nowStamp(), db: { ...db, settings }, files }))
  const size = new Uint8Array(4)
  new DataView(size.buffer).setUint32(0, head.length)
  const plain = new Uint8Array(await new Blob([size, head, ...blobs]).arrayBuffer())
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12))
  const box = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: MAGIC }, await key(password, salt), plain)
  return new Blob([MAGIC, salt, iv, box], { type: 'application/octet-stream' })
}
export const isBackup = b => b.length > 8 && MAGIC.every((x, i) => b[i] === x)
export async function readBackup(bytes, password) {
  if (!isBackup(bytes)) throw new Error('這不是女神計劃的備份檔。')
  let plain
  try {
    plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(24, 36), additionalData: MAGIC }, await key(password, bytes.slice(8, 24)), bytes.slice(36)))
  } catch { throw new Error('密碼不對，或檔案已經損壞。') }
  const n = new DataView(plain.buffer).getUint32(0), head = JSON.parse(new TextDecoder().decode(plain.slice(4, 4 + n)))
  if (head.format !== 1) throw new Error('這份備份來自較新的版本。\n請先更新再還原。')
  const photos = {}
  let at = 4 + n
  for (const [name, size] of head.files) { photos[name] = plain.slice(at, at + size).buffer; at += size }
  const db = { ...emptyDB(), ...head.db }
  // 恢復酸類的同意要重新確認。
  for (const p of db.plans) if (p.isActive && p.acid) p.acid.userConfirmed = false
  db.settings = { ...db.settings, onboarded: true, lastBackup: localDay() }
  return { db, photos }
}
/** 還原會整份取代。照片和紀錄在同一次交易寫入，失敗就維持原樣。 */
export async function replaceAll(db, photos) {
  const old = await photoNames()
  await saveWithPhotos(db, photos, old.filter(n => !(n in photos)))
}
