// SPDX-License-Identifier: AGPL-3.0-only
const CACHE_PREFIX = "hosanna-saas-";
const CACHE_NAME = `${CACHE_PREFIX}v1`;
const PRECACHE_URLS = [
  "/",
  "/favicon.png",
  "/apple-touch-icon.png",
  "/hosanna-mark.webp",
  "/studio-logo-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => Promise.allSettled(PRECACHE_URLS.map((url) => cache.add(url))))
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
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isCacheable(response) {
  return Boolean(response) && (response.ok || response.type === "opaque");
}

function putInCache(request, response) {
  const copy = response.clone();
  void caches
    .open(CACHE_NAME)
    .then((cache) => cache.put(request, copy))
    .catch(() => undefined);
}

function offlineResponse() {
  return new Response(
    '<!doctype html><html lang="pt"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Offline | Hosanna</title><body style="font-family:system-ui,sans-serif;padding:2rem"><h1>Sem ligação</h1><p>Verifique a ligação à internet e tente novamente.</p></body></html>',
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== "GET" || !url.protocol.startsWith("http")) return;
  if (url.origin === self.location.origin && url.pathname === "/sw.js") return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.status === 200) putInCache(request, response);
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          const fallback = await caches.match("/");
          if (fallback) return fallback;
          return offlineResponse();
        }),
    );
    return;
  }

  const isSameOriginAsset =
    url.origin === self.location.origin &&
    (url.pathname.startsWith("/assets/") ||
      url.pathname.startsWith("/product-marks/") ||
      url.pathname.startsWith("/screenshots/"));
  const isFontHost =
    url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";
  const isStatic =
    isSameOriginAsset ||
    isFontHost ||
    request.destination === "font" ||
    request.destination === "image" ||
    request.destination === "script" ||
    request.destination === "style";

  if (!isStatic) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (isCacheable(response)) putInCache(request, response);
          return response;
        })
        .catch(() => cached ?? new Response("", { status: 504 }));

      return cached || network;
    }),
  );
});
