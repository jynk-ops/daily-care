// 離線使用。先用手機裡存好的程式，換版本時在背景更新，下次打開就是新的。
const VERSION = 'bf22da48d7'
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'core.js', 'ai.js', 'body.js', 'actions.js', 'store.js', 'media.js', 'report.js', 'ui.js', 'knowledge.json', 'tips.json', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png']
const NAME = `skin-${VERSION}`
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('skin-') && x !== NAME).map(x => caches.delete(x)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin) return
  e.respondWith(caches.open(NAME).then(async c => (await c.match(e.request, { ignoreSearch: true })) ?? (e.request.mode === 'navigate' ? await c.match('./') : null) ?? fetch(e.request)))
})
