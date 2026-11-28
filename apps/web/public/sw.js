/* SpeakBook service worker. Hand-written, no library.
   Registered as /sw.js?v=<build id>, so every deploy installs a fresh worker
   and drops the old caches. /api is never cached. */
const VERSION = new URL(self.location.href).searchParams.get("v") || "dev";
const SHELL = `speakbook-shell-${VERSION}`;
const ROUTES = ["/", "/ask", "/customers", "/bills", "/settings"];
const EXTRA = [
  "/manifest.webmanifest",
  "/icons/icon-96.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/favicon.ico",
];
const ASSET_RE = /\/_next\/static\/[^"'\s\\)<>]+/g;

async function precache() {
  const cache = await caches.open(SHELL);
  const assets = new Set(EXTRA);
  for (const route of ROUTES) {
    try {
      const res = await fetch(route, { cache: "reload" });
      if (!res.ok) continue;
      const html = await res.clone().text();
      await cache.put(route, res);
      for (const m of html.match(ASSET_RE) || []) assets.add(m);
    } catch {}
  }
  await Promise.all(
    [...assets].map(async (url) => {
      try {
        const res = await fetch(url);
        if (res.ok) await cache.put(url, res);
      } catch {}
    }),
  );
}

self.addEventListener("install", (e) => {
  e.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("speakbook-shell-") && k !== SHELL)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(req, fallbackUrl) {
  const cache = await caches.open(SHELL);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit =
      (await cache.match(req, { ignoreSearch: true })) ||
      (fallbackUrl && (await cache.match(fallbackUrl)));
    if (hit) return hit;
    throw err;
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(SHELL);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname === "/sw.js") return;
  if (req.headers.get("RSC") || url.searchParams.has("_rsc")) return;
  if (req.mode === "navigate") {
    e.respondWith(networkFirst(req, "/"));
  } else if (url.pathname.startsWith("/_next/static/")) {
    e.respondWith(cacheFirst(req));
  } else {
    e.respondWith(networkFirst(req));
  }
});
