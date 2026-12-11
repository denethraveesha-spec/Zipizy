/* Zipizy service worker. Generated at build time from scripts/sw-template.js. */
const VERSION = "__VERSION__";
const BASE = __BASE__;
const PRECACHE = __PRECACHE__;
const CACHE = "zipizy-" + VERSION;
const RUNTIME = "zipizy-runtime-" + VERSION;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("zipizy-") && key !== CACHE && key !== RUNTIME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function storeShared(files) {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open("zipizy-share", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("files");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  await new Promise((resolve, reject) => {
    const tx = db.transaction("files", "readwrite");
    tx.objectStore("files").put(files, "pending");
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Files shared from another app through the system share sheet.
  if (request.method === "POST" && url.pathname === BASE + "share/") {
    event.respondWith(
      (async () => {
        const data = await request.formData();
        const files = data.getAll("files").filter((f) => f instanceof File);
        await storeShared(files);
        return Response.redirect(BASE + "share/?received=" + files.length, 303);
      })(),
    );
    return;
  }

  if (request.method !== "GET") return;

  // Pages: network first so updates show up, cache when offline.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(RUNTIME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached =
            (await caches.match(request, { ignoreSearch: true })) ||
            (await caches.match(url.pathname.replace(/\/?$/, "/"))) ||
            (await caches.match(BASE));
          return cached || new Response("You are offline.", { status: 503 });
        }),
    );
    return;
  }

  // Assets: cache first; large files are cached the first time they load.
  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response.ok && response.type === "basic") {
            const copy = response.clone();
            caches.open(RUNTIME).then((cache) => cache.put(request, copy));
          }
          return response;
        }),
    ),
  );
});
