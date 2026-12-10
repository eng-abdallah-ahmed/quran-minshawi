/* خدمة العمل — تطبيق القرآن بصوت المنشاوي */
const APP_CACHE = "quran-app-v1";
const AUDIO_CACHE = "quran-audio-v1";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(APP_CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => k !== APP_CACHE && k !== AUDIO_CACHE).map((k) => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.hostname === "cdn.mp3quran.net") {
    e.respondWith(audioResponse(req, url.href));
    return;
  }

  if (req.mode === "navigate") {
    e.respondWith((async () => {
      const cache = await caches.open(APP_CACHE);
      try {
        const fresh = await fetch(req);
        cache.put("./index.html", fresh.clone());
        return fresh;
      } catch (err) {
        return (await cache.match("./index.html")) || (await cache.match("./")) || Response.error();
      }
    })());
    return;
  }

  e.respondWith((async () => {
    const cache = await caches.open(APP_CACHE);
    const hit = await cache.match(req);
    if (hit) return hit;
    try {
      const fresh = await fetch(req);
      if (fresh && fresh.ok && url.origin === self.location.origin) cache.put(req, fresh.clone());
      return fresh;
    } catch (err) {
      return hit || Response.error();
    }
  })());
});

async function audioResponse(req, href) {
  const cache = await caches.open(AUDIO_CACHE);
  const cached = await cache.match(href, { ignoreVary: true });

  if (!cached) {
    // أول مرة: نمرّر الطلب للشبكة زي ما هو، وفي نفس الوقت نحفظ نسخة كاملة للاستماع بدون نت
    cacheWholeFile(href);
    return fetch(req);
  }

  const blob = await cached.clone().blob();
  const size = blob.size;
  const range = req.headers.get("range");
  const headers = {
    "Content-Type": "audio/mpeg",
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=31536000, immutable"
  };

  if (!range) {
    return new Response(blob, { status: 200, headers: Object.assign({ "Content-Length": String(size) }, headers) });
  }

  const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  let start = m[1] ? parseInt(m[1], 10) : 0;
  let end = m[2] ? parseInt(m[2], 10) : size - 1;
  if (!isFinite(start) || start < 0) start = 0;
  if (!isFinite(end) || end >= size) end = size - 1;
  if (start > end) start = 0;
  const chunk = blob.slice(start, end + 1);
  return new Response(chunk, {
    status: 206,
    statusText: "Partial Content",
    headers: Object.assign({
      "Content-Range": "bytes " + start + "-" + end + "/" + size,
      "Content-Length": String(chunk.size)
    }, headers)
  });
}

async function cacheWholeFile(href) {
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      if (est.quota && est.usage && est.quota - est.usage < 25 * 1024 * 1024) return;
    }
    const res = await fetch(href, { mode: "cors", credentials: "omit" });
    if (res && res.ok && res.status === 200) {
      const cache = await caches.open(AUDIO_CACHE);
      await cache.put(href, res);
    }
  } catch (err) { /* بدون نت أو مساحة مش كفاية: منكمل من الشبكة عادي */ }
}
