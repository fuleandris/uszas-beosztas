// ============================================================================
//  Service Worker – csak az "app shell" (statikus fájlok) cache-elésére.
//  A Google API hívások (Sheets, Calendar, bejelentkezés) mindig közvetlenül,
//  a hálózaton keresztül mennek, ezeket a service worker nem cache-eli.
// ============================================================================

const CACHE_NAME = "uszas-beosztas-v2";

const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./config.js",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = event.request.url;

  // Google API / bejelentkezés hívásokat sosem cache-eljük, mindig a hálózat felel
  if (
    url.includes("googleapis.com") ||
    url.includes("accounts.google.com") ||
    url.includes("google.com")
  ) {
    return; // hagyjuk, hogy a böngésző normálisan kezelje
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).catch(() => {
        // Ha offline vagyunk és nincs cache-elt verzió, adjuk vissza az index.html-t
        // (egyszerű fallback, hogy legalább az app shell betöltődjön)
        return caches.match("./index.html");
      });
    })
  );
});
