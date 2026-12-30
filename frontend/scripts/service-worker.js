// Lets the site open without internet: keeps a copy of every file of one build. build-web.js puts the list of files and
// the build's version in and writes the result to dist/sw.js. It never touches requests to the server (another origin).
const VERSION = "__VERSION__";
const FILES = __FILES__;

// "/" is index.html. Files in /_expo/ and /assets/ have a hash in their names, so an earlier copy is as good as a new one.
const isHashed = (path) => path.startsWith("/_expo/") || path.startsWith("/assets/");

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      await Promise.all(
        FILES.map(async (path) => {
          const known = isHashed(path) && (await caches.match(path));
          const response = known || (await fetch(path, { cache: isHashed(path) ? "default" : "reload" }));
          if (!response.ok || response.redirected) throw new Error(`${path}: ${response.status}`);
          await cache.put(path, response);
        })
      );
    })()
  );
});

// The page asks for the switch when it won't get in the user's way (src/utils/serviceWorker.web.ts).
self.addEventListener("message", (event) => {
  if (event.data === "switch") self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // The previous build stays too: another tab may still be running it.
      const others = (await caches.keys()).filter((name) => name !== VERSION);
      await Promise.all(others.slice(0, -1).map((name) => caches.delete(name)));
      await self.clients.claim();
    })()
  );
});

const answer = async (request, path) => {
  const cached = (await (await caches.open(VERSION)).match(path)) || (await caches.match(path));
  return cached || fetch(request);
};

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  // Every address of the site is the same page; the app shows the right screen itself.
  event.respondWith(answer(request, request.mode === "navigate" ? "/" : url.pathname));
});
