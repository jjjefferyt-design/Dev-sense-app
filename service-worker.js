const CACHE = "devsense-v1.2.1";
const BASE = new URL("./", self.registration.scope);
const ASSETS = [
  new URL("./", BASE).href,
  new URL("./index.html", BASE).href,
  new URL("./style.css", BASE).href,
  new URL("./app.js", BASE).href,
  new URL("./manifest.json", BASE).href,
  new URL("./icon-192.png", BASE).href,
  new URL("./icon-default.png", BASE).href,
  new URL("./icon-minimal.svg", BASE).href,
  new URL("./icon-emerald.svg", BASE).href,
  new URL("./icon-solar.svg", BASE).href,
  new URL("./icon-obsidian.svg", BASE).href,
  new URL("./manifest-classic.json", BASE).href,
  new URL("./manifest-minimal.json", BASE).href,
  new URL("./manifest-emerald.json", BASE).href,
  new URL("./manifest-solar.json", BASE).href,
  new URL("./manifest-obsidian.json", BASE).href
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Cache the required shell first. Optional icon previews must not block installation.
    await cache.addAll(ASSETS.slice(0, 7));
    await Promise.allSettled(ASSETS.slice(7).map(url => cache.add(url)));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith("devsense-") && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.includes("/api/")) return;
  if (request.destination === "document") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const cache = await caches.open(CACHE);
          cache.put(request, response.clone()).catch(() => {});
        }
        return response;
      } catch (error) {
        const cached = await caches.match(request) || await caches.match(new URL("./index.html", BASE).href);
        if (cached) return cached;
        throw error;
      }
    })());
    return;
  }
  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response && response.ok) {
      const cache = await caches.open(CACHE);
      cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  })());
});
