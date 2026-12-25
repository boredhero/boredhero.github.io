// Keeps the garden app working offline. The build puts RELEASE and FILES (address: checksum) above this line.
// It lives in /garden/, so browsers never let it control the portfolio at /.
const PREFIX = "percys-garden-";
const CACHE = PREFIX + RELEASE;
const PAGE = new URL("./", self.location).href;
const SAVED = new Set(Object.keys(FILES).map((path) => new URL(path, self.location).href));
const PATIENCE = 3000; // milliseconds to wait for a slow connection before using the saved page

// The checksum rejects a file from another release, which a server can still hand out during a deploy.
// Unchanged files are not downloaded again, unless what the browser kept turns out to be wrong.
const download = (url, integrity) => fetch(url, { cache: "no-cache", integrity }).catch(() => fetch(url, { cache: "reload", integrity }));

// If this fails, the old worker carries on and the browser tries again at the next visit.
async function save() {
  const responses = await Promise.all(Object.entries(FILES).map(async ([path, integrity]) => {
    const url = new URL(path, self.location).href;
    const response = await download(url, integrity);
    if (!response.ok) throw new Error(`${response.status} for ${path}`);
    return [url, response];
  }));
  const cache = await caches.open(CACHE);
  await Promise.all(responses.map(([url, response]) => cache.put(url, response)));
  await self.skipWaiting(); // safe with an old page open: script and style addresses change with their content
}

async function clean() {
  const old = (await caches.keys()).filter((name) => name.startsWith(PREFIX) && name !== CACHE);
  await Promise.all(old.map((name) => caches.delete(name)));
}

const saved = async (url) => (await caches.open(CACHE)).match(url);

// The newest page when the network answers in time, otherwise the saved one.
async function page() {
  const online = fetch(PAGE, { cache: "no-cache" }).then((response) => {
    if (response.status >= 500) throw new Error(response.status);
    return response;
  });
  online.catch(() => {}); // a failure after the saved page was used is no news
  const slow = new Promise((resolve) => setTimeout(resolve, PATIENCE)).then(() => saved(PAGE));
  try {
    return (await Promise.race([online, slow])) || (await online);
  } catch (error) {
    const copy = await saved(PAGE);
    if (copy) return copy;
    throw error;
  }
}

self.addEventListener("install", (event) => event.waitUntil(save()));
self.addEventListener("activate", (event) => event.waitUntil(clean()));
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const { origin, pathname } = new URL(request.url);
  if (request.mode === "navigate") {
    if (origin + pathname === PAGE) event.respondWith(page());
  } else if (SAVED.has(request.url)) {
    event.respondWith(saved(request.url).then((copy) => copy || fetch(request)));
  } // everything else goes to the network untouched
});
