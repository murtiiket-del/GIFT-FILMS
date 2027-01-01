```javascript
const CACHE = "gift-films-v13";

const FILES = [
  "./",
  "./index.html",
  "./style.css?v=13",
  "./app.js?v=13",
  "./manifest.json?v=13",
  "./icons/NEW%20LOGO%2012.png?v=13"
];

self.addEventListener("install", event => {

  event.waitUntil(
    caches.open(CACHE).then(cache => {
      return cache.addAll(FILES);
    })
  );

  self.skipWaiting();

});

self.addEventListener("activate", event => {

  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys
          .filter(key => key.startsWith("gift-films-") && key !== CACHE)
          .map(key => caches.delete(key))
      );
    })
  );

  self.clients.claim();

});

self.addEventListener("fetch", event => {

  if (event.request.method !== "GET") return;

  event.respondWith(

    caches.match(event.request).then(cached => {

      if (cached) return cached;

      return fetch(event.request).then(response => {

        if (
          response &&
          response.status === 200 &&
          response.type === "basic"
        ) {
          const copy = response.clone();

          caches.open(CACHE).then(cache => {
            cache.put(event.request, copy);
          });
        }

        return response;

      });

    })

  );

});
```
