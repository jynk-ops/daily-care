// 照片處理和拍照畫面。全部在手機上算，不會送出去。
import { ANGLE } from './core.js'

const load = async blob => {
  const url = URL.createObjectURL(blob), img = new Image()
  img.src = url
  try { await img.decode(); return img } catch { throw new Error('這張照片無法讀取，請換一張。') } finally { setTimeout(() => URL.revokeObjectURL(url), 5000) }
}
const size = x => [x.videoWidth || x.naturalWidth || x.width, x.videoHeight || x.naturalHeight || x.height]
function draw(src, max) {
  const [w, h] = size(src), k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas')
  c.width = Math.round(w * k); c.height = Math.round(h * k)
  c.getContext('2d', { willReadFrequently: max <= 256 }).drawImage(src, 0, 0, c.width, c.height)
  return c
}
const jpeg = async (canvas, q) => {
  const b = await new Promise(ok => canvas.toBlob(ok, 'image/jpeg', q))
  if (!b) throw new Error('照片沒有存成功，請再試一次。')
  return b.arrayBuffer()
}
/** 重新編碼，順便移除位置等拍攝資訊。另外存一張小圖給清單用。 */
export async function prepare(blob, check = false) {
  const img = await load(blob)
  return { full: await jpeg(draw(img, 1800), 0.85), thumb: await jpeg(draw(img, 400), 0.8), quality: check ? quality(img) : null }
}
/** 檢查亮度和清晰度。 */
export function quality(src) {
  const c = draw(src, 256), w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data, g = new Float64Array(w * h)
  let total = 0
  for (let i = 0; i < g.length; i++) total += g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]
  let sum = 0, sq = 0, n = 0
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w]
    sum += l; sq += l * l; n++
  }
  const brightness = total / g.length / 255, sharpness = sq / n - (sum / n) ** 2, issues = []
  if (brightness < 0.22) issues.push('太暗')
  if (brightness > 0.85) issues.push('太亮')
  if (sharpness < 12) issues.push('不夠清楚')
  return { brightness, sharpness, issues }
}

/** 對準用的輪廓，讓每次的角度和距離接近。座標是 300 乘 400。 */
const GUIDE = {
  front: 'M150 48a99 132 0 1 0 .1 0M150 48V312M51 160H249',
  left: 'M132 48a90 132 0 1 0 .1 0M240 160V208',
  right: 'M168 48a90 132 0 1 0 .1 0M60 160V208',
  forehead: 'M70 112H230a40 40 0 0 1 40 40V184a40 40 0 0 1 -40 40H70a40 40 0 0 1 -40 -40V152a40 40 0 0 1 40 -40Z',
  chin: 'M40 157A114 114 0 0 0 260 157',
}
/** 打開相機，回傳照片。取消回傳 null。ghost 是上一張照片，用來對位置。 */
export function capture(angle, ghost, h, svg) {
  return new Promise(resolve => {
    let stream, front = true, busy = false, closed = false
    const video = h('video', { playsinline: true, muted: true, autoplay: true, class: 'cam-video' })
    const old = ghost && h('img', { src: ghost, alt: '', class: 'cam-ghost' })
    const text = h('p', { class: 'cam-count', 'aria-live': 'assertive' }), problem = h('p', { class: 'cam-problem' })
    const shot = h('button', { class: 'cam-shot', 'aria-label': '拍照', onclick: shoot })
    const box = h('dialog', { class: 'cam', oncancel: e => { e.preventDefault(); done(null) } },
      h('h2', {}, `${ANGLE[angle]}，臉對準線框`),
      h('div', { class: 'cam-frame' }, video, old, svg('300 400', [GUIDE[angle]], 'cam-guide'), text, problem),
      h('p', { class: 'cam-tip' }, '站在窗邊，光線要均勻，不開美肌。\n每次用同一個位置和距離。'),
      h('div', { class: 'cam-bar' }, h('button', { onclick: () => done(null) }, '取消'), shot, h('button', { onclick: () => { front = !front; start() } }, '換鏡頭')),
      old && h('label', { class: 'cam-old' }, h('input', { type: 'checkbox', checked: true, onchange: e => { old.hidden = !e.target.checked } }), '疊上次的照片來對位置'))
    const stop = () => stream?.getTracks().forEach(t => t.stop())
    function done(x) { if (closed) return; closed = true; stop(); box.close(); box.remove(); resolve(x) }
    async function start() {
      stop(); problem.textContent = ''; shot.disabled = true
      try {
        const got = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: front ? 'user' : 'environment', width: { ideal: 1920 }, height: { ideal: 1440 } } })
        if (closed) { got.getTracks().forEach(t => t.stop()); return }
        stream = got
        video.srcObject = stream
        video.classList.toggle('mirror', front)
        old?.classList.toggle('mirror', front)
        await video.play()
        shot.disabled = false
      } catch (e) {
        problem.textContent = e?.name === 'NotAllowedError' ? '沒有相機權限。\n請再試一次並選「允許」，或改從相簿選。' : '相機打不開。\n請關掉其他使用相機的 App 再試，或改從相簿選。'
      }
    }
    async function shoot() {
      if (busy) return
      busy = true
      for (let i = front ? 3 : 0; i > 0 && !closed; i--) { text.textContent = i; await new Promise(ok => setTimeout(ok, 1000)) }
      text.textContent = ''
      if (closed) return
      // 只留線框裡看得到的範圍，存的照片不左右相反。
      const vw = video.videoWidth, vh = video.videoHeight, w = Math.min(vw, vh * 3 / 4), hh = w * 4 / 3, c = document.createElement('canvas')
      c.width = Math.round(w); c.height = Math.round(hh)
      c.getContext('2d').drawImage(video, (vw - w) / 2, (vh - hh) / 2, w, hh, 0, 0, c.width, c.height)
      c.toBlob(b => { busy = false; b ? done(b) : (problem.textContent = '沒有拍成功，請再按一次。') }, 'image/jpeg', 0.95)
    }
    document.body.append(box)
    box.showModal()
    start()
  })
}
