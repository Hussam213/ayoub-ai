const CORE = ["./", "./index.html", "./app.js", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];
const V = "ayoubai-v19";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V && k !== "share").map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method === "POST" && url.pathname.endsWith("/share-target")) {
    event.respondWith((async () => {
      try {
        const fd = await req.formData();
        const text = String(fd.get("text") || "");
        const title = String(fd.get("title") || "");
        const files = fd.getAll("files").filter((f) => f && f.size);
        const cache = await caches.open("share");
        const meta = { text, title, files: [] };
        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          const key = "/share-" + Date.now() + "-" + i;
          await cache.put(key, new Response(f, { headers: { "content-type": f.type || "application/octet-stream" } }));
          meta.files.push({ url: key, name: f.name || "file", type: f.type || "" });
        }
        await cache.put("/share-meta", new Response(JSON.stringify(meta), { headers: { "content-type": "application/json" } }));
      } catch (e) {}
      return Response.redirect("./?share=1", 303);
    })());
    return;
  }
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (req.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const r = await fetch(req);
        const c = await caches.open(V);
        c.put("./index.html", r.clone());
        return r;
      } catch (e) {
        return (await caches.match("./index.html")) || (await caches.match("./")) || Response.error();
      }
    })());
    return;
  }
  // Network first, cache as a fallback: a new deploy is picked up on the next load. no-store
  // matters: without it the browser's own HTTP cache can hand back the previous app.js, which is
  // exactly how a shipped fix looked like it had not shipped.
  event.respondWith((async () => {
    try {
      const r = await fetch(req, { cache: "no-store" });
      if (r && r.ok) { const c = await caches.open(V); c.put(req, r.clone()); }
      return r;
    } catch (e) {
      const hit = await caches.match(req);
      return hit || Response.error();
    }
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) { if (c.url.includes("/app/")) return c.focus(); }
    return self.clients.openWindow("./");
  })());
});
