// Service Worker أساسي: بيخلي البرنامج يتثبت على الشاشة الرئيسية
// ويفتح بسرعة، وبيحدّث نفسه لما تنزل نسخة جديدة.
const CACHE = "msryyn-v44";
const ASSETS = [
  ".",
  "index.html",
  "styles.css?v=44",
  "share-links.js?v=44",
  "app.js?v=44",
  "gov-themes.js?v=44",
  "update.js?v=44",
  "i18n.js?v=44",
  "i18n-dict.js?v=44",
  "hero-image.js?v=44",
  "config.js",
  "manifest.webmanifest",
  "icons/icon.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  // طلبات Supabase وأي طلب خارجي: من الشبكة على طول، من غير تخزين
  if (url.origin !== self.location.origin || event.request.method !== "GET") return;
  // الملفات المرقّمة بنسخة (?v=44) من الكاش على طول، رقمها بيتغير كل إصدار
  if (/[?&]v=\d+/.test(url.search)) {
    event.respondWith(
      caches.match(event.request).then((hit) => hit || fetch(event.request).then((response) => {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        return response;
      }))
    );
    return;
  }
  event.respondWith(
    fetch(event.request, { cache: "no-store" })
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request).then((hit) => hit || caches.match("index.html")))
  );
});
