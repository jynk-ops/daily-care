// 畫面元件。文字一律當純文字放進畫面。
const NS = 'http://www.w3.org/2000/svg'
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue
    if (k === 'class') el.className = v
    else if (k === 'style') Object.assign(el.style, v)
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v)
    else if (['value', 'checked', 'muted', 'disabled', 'srcObject'].includes(k)) el[k] = v
    else el.setAttribute(k, v === true ? '' : v)
  }
  el.append(...kids.flat(9).filter(x => x != null && x !== false))
  return el
}
export function s(tag, props = {}, ...kids) {
  const el = document.createElementNS(NS, tag)
  for (const [k, v] of Object.entries(props)) if (v != null) el.setAttribute(k, v)
  el.append(...kids.flat(9).filter(Boolean))
  return el
}
export const svg = (box, paths, cls, fill = 'none') => s('svg', { viewBox: `0 0 ${box}`, class: cls, 'aria-hidden': 'true', fill }, paths.map(d => s('path', { d })))

const ICON = {
  today: ['M12 4V2M5 7 3.6 5.6M19 7l1.4-1.4M3 14H1.5M22.5 14H21M7 14a5 5 0 0 1 10 0M2 18H22M7 22H17'],
  skin: ['M3 3V21H21', 'M7 15l4-5 3 3 5-7'],
  list: ['M9 6H20M9 12H20M9 18H20M4.500 6V6.100M4.500 12V12.100M4.500 18V18.100'], gear: ['M4 7H12M17 7H20M4 17H7M12 17H20', 'M14.500 9.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z', 'M9.500 19.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z'],
  weight: ['M4 5H20V20H4Z', 'M8 11a5.500 5.500 0 0 1 8 0L12.500 14.500'], food: ['M7 3V21M4 3V8a3 3 0 0 0 6 0V3M17 21V3c-2.500 1.500-3.500 5-3.500 10H17'], clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M12 7V12L15.500 14'],
  drop: ['M12 3C8 8 6 11 6 14.5a6 6 0 0 0 12 0C18 11 16 8 12 3Z'],
  me: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z', 'M4 21c0-4.5 3.5-7 8-7s8 2.500 8 7'],
  back: ['M15 4 7 12l8 8'], next: ['M9 5l7 7-7 7'], check: ['M5 12.500l4.500 4.500L19 7.500'], sun: ['M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z', 'M12 2V4M12 20V22M2 12H4M20 12H22M5 5 6.400 6.400M17.600 17.600 19 19M5 19 6.400 17.600M17.600 6.400 19 5'],
  moon: ['M20 14.500A8.500 8.500 0 1 1 9.500 4 7 7 0 0 0 20 14.500Z'], leaf: ['M5 19C4 10 10 4 20 4c0 10-6 16-13 14M5 21c1-6 4-9 9-11'], alert: ['M12 3 2 20.500H22Z', 'M12 9.500V14M12 17.200V17.300'],
  body: ['M12 20.500S4 15.500 4 9.500A4.300 4.300 0 0 1 12 7.200 4.300 4.300 0 0 1 20 9.500C20 15.500 12 20.500 12 20.500Z'],
  tube: ['M8 3H16M10 3V9L4.800 18.500A1.700 1.700 0 0 0 6.300 21H17.700A1.700 1.700 0 0 0 19.200 18.500L14 9V3M7.500 15H16.500'], ring: ['M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z', 'M12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z'], mask: ['M5 5C8 3.500 16 3.500 19 5V12C19 17 16 20.500 12 20.500S5 17 5 12Z', 'M8.500 10H9.500M14.500 10H15.500M9.500 15.500H14.500'], box: ['M4 8 12 4 20 8V16L12 20 4 16Z', 'M4 8 12 12 20 8M12 12V20'], share: ['M12 15V3M8 6.500 12 3 16 6.500', 'M7 10H5V21H19V10H17'],
}
export const icon = (name, cls = 'icon') => svg('24 24', ICON[name], cls)
export const catIcon = c => ({ sunscreen: 'sun', acid: 'tube', exfoliant: 'ring', mask: 'mask', medicine: 'tube', device: 'gear', other: 'box' })[c] ?? 'drop'

export const card = (...k) => h('section', { class: 'card' }, ...k)
export const tint = (cls, ...k) => h('section', { class: `card ${cls}` }, ...k)
export const head = (t, ...right) => h('div', { class: 'head' }, h('h2', {}, t), ...right)
export const note = t => h('p', { class: 'note' }, t)
/** 中文和英文、數字之間補半形空格。 */
export const spaced = t => t.replace(/([\u4e00-\u9fff])([0-9A-Za-z])/g, '$1 $2').replace(/([0-9A-Za-z%])([\u4e00-\u9fff])/g, '$1 $2')
export const para = t => h('p', { class: 'text' }, spaced(t))
export const tag = (t, cls = '') => h('span', { class: `tag ${cls}` }, t)
export const flow = (...k) => h('div', { class: 'flow' }, ...k)
export const btn = (t, onclick, cls = '', disabled = false) => h('button', { class: `btn ${cls}`, onclick, disabled, type: 'button' }, t)
export const link = (t, onclick, cls = '') => h('button', { class: `link ${cls}`, onclick, type: 'button' }, t)
export const pair = (...k) => h('div', { class: 'pair' }, ...k)
export const info = (t, v) => h('div', { class: 'info' }, h('span', { class: 'note' }, t), h('span', { class: 'text' }, v))
export const chip = (t, on, onclick, label) => h('button', { class: 'chip' + (on ? ' on' : ''), 'aria-pressed': String(!!on), 'aria-label': label, onclick, type: 'button' }, t)
export const more = (title, open, onToggle, ...k) => h('details', { open, ontoggle: e => onToggle?.(e.target.open) }, h('summary', {}, title), ...k)
export const segment = (names, now, set) => h('div', { class: 'segment', role: 'group' }, names.map((n, i) => h('button', { type: 'button', 'aria-pressed': String(i === now), class: i === now ? 'on' : '', onclick: () => set(i) }, n)))
export const toggle = (t, on, set, disabled) => h('label', { class: 'toggle' }, h('span', {}, t), h('input', { type: 'checkbox', role: 'switch', checked: !!on, disabled, onchange: e => set(e.target.checked) }))
export const field = (t, value, set, o = {}) => h('label', { class: 'field' }, h('span', { class: 'note' }, t), h(o.rows ? 'textarea' : 'input', { value: value ?? '', rows: o.rows, type: o.rows ? null : o.type ?? 'text', inputmode: o.mode, placeholder: o.hint, autocomplete: o.auto ?? 'off', max: o.max, 'aria-label': t, oninput: e => set(e.target.value) }))
export const select = (t, now, options, set) => h('label', { class: 'field' }, h('span', { class: 'note' }, t), h('select', { onchange: e => set(e.target.value) }, Object.entries(options).map(([k, v]) => h('option', { value: k, selected: k === now }, v))))

/** 0 到 5 級。再點一次同一格會清除，回到「沒有填」。 */
export const level = (t, v, set) => h('div', { class: 'level' }, h('div', { class: 'head' }, h('span', {}, t), h('span', { class: v == null ? 'note' : 'note strong' }, v == null ? '沒有填' : `${v} 級`)),
  h('div', { class: 'bar' }, [0, 1, 2, 3, 4, 5].map(i => h('button', { type: 'button', class: v == null || i > v ? '' : i === v ? 'on' : 'under', 'aria-label': `${t} ${i} 級`, 'aria-pressed': String(v === i), onclick: () => set(v === i ? null : i) }, String(i)))))
export const stepper = (t, v, set, { unit = '顆', step = 1, min = 0, max = 30, first = min, show = x => `${x} ${unit}` } = {}) => h('div', { class: 'row' }, h('span', { class: 'grow' }, t),
  h('button', { type: 'button', class: 'round', 'aria-label': `${t}減少`, onclick: () => set(v == null ? first : v <= min ? null : Math.max(min, v - step)) }, '−'),
  h('span', { class: 'count' + (v == null ? ' soft' : ''), 'aria-live': 'polite' }, v == null ? '沒有填' : show(v)),
  h('button', { type: 'button', class: 'round', 'aria-label': `${t}增加`, onclick: () => set(v == null ? first : Math.min(max, v + step)) }, '+'))
export const yesNo = (t, v, set) => h('div', { class: 'row' }, h('span', { class: 'grow' }, t), chip('沒有', v === false, () => set(v === false ? null : false), `${t}沒有`), chip('有', v === true, () => set(v === true ? null : true), `${t}有`))

// ---------- 對話框 ----------
export function modal(title, body, buttons, extra) {
  return new Promise(resolve => {
    const end = v => { box.close(); box.remove(); resolve(v) }
    const box = h('dialog', { class: 'modal', 'aria-label': title, oncancel: e => { e.preventDefault(); end(null) } }, h('h2', {}, title), body && para(body), extra, h('div', { class: buttons.length > 2 ? 'stack' : 'pair' }, buttons.map(([t, v, cls]) => btn(t, () => end(typeof v === 'function' ? v() : v), cls))))
    document.body.append(box)
    box.showModal()
  })
}
export const say = (body, title = '提醒') => modal(title, body, [['知道了', true]])
export const confirmBox = (title, body, ok, danger) => modal(title, body, [['取消', false, 'quiet'], [ok, true, danger ? 'danger' : '']])
export function askPassword(title, body, twice) {
  let a = '', b = ''
  const err = h('p', { class: 'note warm', role: 'alert' })
  return new Promise(resolve => {
    const end = v => { box.close(); box.remove(); resolve(v) }
    const go = () => {
      if (twice && [...a].length < 8) err.textContent = '密碼至少要 8 個字。'
      else if (twice && a !== b) err.textContent = '兩次打的密碼不一樣，請再看一次。'
      else if (!a) err.textContent = '請輸入密碼。'
      else end(a)
    }
    const box = h('dialog', { class: 'modal', 'aria-label': title, oncancel: e => { e.preventDefault(); end(null) } }, h('h2', {}, title), para(body), field('密碼', '', v => { a = v }, { type: 'password' }), twice && field('再打一次', '', v => { b = v }, { type: 'password' }), err, pair(btn('取消', () => end(null), 'quiet'), btn('確定', go)))
    document.body.append(box)
    box.showModal()
  })
}
/** 整頁的填寫畫面。build 每次重畫都會呼叫；save 丟出錯誤時不關閉。 */
export function sheet(title, subtitle, build, save, saveText = '儲存') {
  return new Promise(resolve => {
    const main = h('div', { class: 'page', tabindex: '-1', autofocus: true }), end = v => { box.close(); box.remove(); resolve(v) }
    const draw = () => { const y = main.scrollTop; main.replaceChildren(h('header', { class: 'title' }, h('h1', {}, title), subtitle && h('p', { class: 'note' }, subtitle)), ...build(draw, end).flat(9).filter(Boolean)); main.scrollTop = y }
    const go = btn(saveText, async () => { go.disabled = true; try { if (await save() !== false) end(true) } catch (e) { await say(e.message) } finally { go.disabled = false } })
    const box = h('dialog', { class: 'sheet', 'aria-label': title, oncancel: e => { e.preventDefault(); end(false) } }, 
      // 上下都有儲存，鍵盤打開或畫面被擋住時也按得到。
      h('div', { class: 'sheet-top' }, link(save ? '取消' : '關閉', () => end(false)), save && link(saveText, () => go.click(), 'strong')), main, save && h('footer', {}, go))
    draw()
    document.body.append(box)
    box.showModal()
    main.scrollTop = 0
  })
}

// ---------- 圖表 ----------
/** 圓環進度，part 是 0 到 1。 */
export const ring = (part, big, small, label) => h('div', { class: 'ring', role: 'img', 'aria-label': label ?? `${big}，${small}` }, s('svg', { viewBox: '0 0 120 120', 'aria-hidden': 'true' }, s('circle', { cx: 60, cy: 60, r: 52, class: 'ring-base' }), part > 0 && s('circle', { cx: 60, cy: 60, r: 52, class: 'ring-on', pathLength: 100, 'stroke-dasharray': '100 100', 'stroke-dashoffset': 100 - Math.min(1, part) * 100, transform: 'rotate(-90 60 60)' })), h('div', {}, h('b', {}, big), h('span', { class: 'note' }, small)))
export const meter = (part, label) => h('div', { class: 'meter', role: 'img', 'aria-label': label }, h('i', { style: { width: `${Math.round(Math.max(0, Math.min(1, part)) * 100)}%` } }))
/** 做完一段時灑一點花瓣。手機設定減少動態效果時不出現。 */
export function celebrate() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const box = h('div', { class: 'burst', 'aria-hidden': 'true' }, Array.from({ length: 18 }, (_, i) => { const e = h('i', { class: `p${i % 3}` }); e.style.left = `${6 + Math.random() * 88}%`; e.style.animationDelay = `${Math.random() * .35}s`; e.style.setProperty('--x', `${Math.random() * 80 - 40}px`); return e }))
  document.body.append(box)
  setTimeout(() => box.remove(), 2200)
}
const W = 340
/** 折線圖。沒有填的日子不補值。 */
export function lineChart(points, from, to, max, label, min = 0) {
  const H = 190, L = 24 + (min > 0 ? 10 : 0), B = 24, span = Math.max(1, (to.t - from.t)), x = t => L + (t - from.t) / span * (W - L - 14), y = v => 10 + (1 - (v - min) / (max - min)) * (H - B - 10), step = max - min <= 6 ? 1 : Math.ceil((max - min) / 5), ticks = []
  for (let v = min; v <= max; v += step) ticks.push(v)
  const mid = [0, 1, 2, 3].map(i => from.t + span * i / 3)
  return s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': label },
    ticks.map(v => [s('line', { x1: L, x2: W - 14, y1: y(v), y2: y(v), class: 'grid' }), s('text', { x: L - 8, y: y(v) + 5, 'text-anchor': 'end' }, String(v))]),
    mid.map((t, i) => s('text', { x: x(t), y: H - 3, 'text-anchor': i === 0 ? 'start' : i === 3 ? 'end' : 'middle' }, from.name(t))),
    s('polyline', { points: points.map(p => `${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(' '), class: 'line' }),
    points.map(p => s('circle', { cx: x(p.t).toFixed(1), cy: y(p.v).toFixed(1), r: points.length > 45 ? 2 : 3.5, class: 'dot' }, s('title', {}, `${from.name(p.t)}：${p.v}`))))
}
export function barChart(items, label) {
  const H = 160, top = Math.max(1, ...items.map(i => i.v ?? 0)), w = W / items.length
  return s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': label }, items.map((i, k) => {
    const cx = w * k + w / 2, hh = (i.v ?? 0) / top * (H - 56), y = H - 26 - hh
    return [i.v ? s('rect', { x: cx - 13, y, width: 26, height: hh, rx: 4, class: 'fill' }) : null, s('text', { x: cx, y: (i.v == null ? H - 34 : y - 7), 'text-anchor': 'middle', class: i.v == null ? '' : 'ink' }, i.v == null ? '沒填' : String(i.v)), s('text', { x: cx, y: H - 5, 'text-anchor': 'middle' }, i.name)]
  }))
}
