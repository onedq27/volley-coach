// ოფლაინ მუშაობა: აწყობისას scripts/build-sw.mjs აქ ჩაწერს ფაილების სიას და ვერსიას.
const VERSION = "bb6f6205bf"
const PRECACHE = ["./","./apple-touch-icon.png","./assets/index-Dt6g4SzL.js","./assets/index-VwZorAeA.css","./icon-192.png","./icon-512.png","./icon.svg","./index.html","./manifest.webmanifest"]
const CACHE = `volley-coach-${VERSION}`

self.addEventListener('install', (e) => {
  self.skipWaiting()
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

// ჯერ ქსელი (რომ ახალი ვერსია მაშინვე მოვიდეს), ქსელის გარეშე — შენახული ასლი.
self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return
  e.respondWith(
    // გვერდი ყოველთვის სერვერიდან, ბრაუზერის ქეშის გვერდის ავლით — თორემ ძველი ვერსია 10 წუთამდე რჩება
    (req.mode === 'navigate' ? fetch(req.url, { cache: 'no-store' }) : fetch(req))
      .then((res) => {
        if (res.ok) {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put(req, copy))
        }
        return res
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('./index.html'))),
  )
})
