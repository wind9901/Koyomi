// 離線可用：程式檔先用網路最新版，沒訊號時用快取。地圖與天氣不快取。
const V = "koyomi-4", FILES = ["./", "index.html", "manifest.webmanifest", "icon-180.png", "icon-512.png", "lib/astronomy.js", "lib/leaflet.js", "lib/leaflet.css", ...["data", "astro", "calc", "draw", "app", "tools", "guide", "ar", "learn"].map(f => `js/${f}.js`)]
const PH = ["portrait", "land", "snow", "sunset", "stars", "night", "street", "arch", "food"].flatMap(t => [1, 2, 3, 4].map(i => `img/guide/${t}-${i}.webp`))
self.addEventListener("install", e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES).then(() => Promise.allSettled(PH.map(f => c.add(f))))).then(() => self.skipWaiting())))
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("koyomi-") && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())))
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url)
  if (e.request.method !== "GET" || u.origin !== location.origin) return
  e.respondWith((async () => {
    const c = await caches.open(V), hit = await c.match(e.request, { ignoreSearch: true })
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r })
    if (!hit) return net
    return Promise.race([net.catch(() => hit), new Promise(r => setTimeout(() => r(hit), 2500))])
  })())
})
