import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, webcrypto } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import { fillPage, makeApp } from "../build/garden-app.mjs";

const ORIGIN = "https://garden.example";
const text = (path) => readFileSync(path, "utf8");
execFileSync(process.execPath, ["build.mjs"]);
const template = text("garden/index.html"), index = text("index.html");
const source = {
  page: fillPage(template, index), css: text("dist/assets/css/site.css"),
  manifest: text("dist/garden/manifest.webmanifest"), worker: text("garden/sw.js"),
};
const make = (changes = {}, read = (path) => path) => makeApp({ ...source, ...changes, read });

// Runs the real worker with a pretend network and cache.
function startWorker(code, network) {
  const handlers = {}, stores = new Map(), asked = [];
  const caches = {
    open: async (name) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return { put: async (url, response) => { store.set(url, response); }, match: async (url) => store.get(url) };
    },
    keys: async () => [...stores.keys()],
    delete: async (name) => stores.delete(name),
  };
  const self = { location: new URL(`${ORIGIN}/garden/sw.js`), skipWaiting: async () => {}, addEventListener: (type, run) => { handlers[type] = run; } };
  const fetch = async (request, options = {}) => { asked.push([request.url ?? request, options]); return network(request.url ?? request, options); };
  vm.runInNewContext(code, { self, caches, fetch, URL, setTimeout, crypto: webcrypto, btoa });
  const send = async (type, event = {}) => {
    let result;
    handlers[type]({ ...event, waitUntil: (work) => { result = work; }, respondWith: (work) => { result = work; } });
    return result;
  };
  const visit = (path, mode = "navigate") => send("fetch", { request: { url: ORIGIN + path, method: "GET", mode } });
  return { send, visit, stores, asked };
}
const reply = (url) => ({ ok: true, status: 200, url });

test("the manifest can be installed, under the garden's own name and address", () => {
  const manifest = JSON.parse(text("dist/garden/manifest.webmanifest"));
  assert.equal(manifest.name, "Percy's Garden");
  assert.equal(manifest.short_name, "Percy's Garden");
  for (const key of ["id", "start_url", "scope"]) assert.equal(manifest[key], "/garden/");
  assert.ok(["fullscreen", "standalone"].includes(manifest.display));
  assert.equal(manifest.orientation, undefined);
  for (const size of [192, 512]) assert.ok(manifest.icons.some((icon) => icon.sizes === `${size}x${size}` && icon.purpose === "any"));
  assert.ok(manifest.icons.some((icon) => icon.purpose === "maskable"));
  for (const { src, sizes } of manifest.icons) {
    const png = readFileSync(`dist${src}`);
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, sizes);
  }
});

test("everything saved for offline is in the build, with the right checksum", async () => {
  const code = text("dist/garden/sw.js");
  const files = vm.runInNewContext(`${code.split("// Keeps")[0]}; FILES`);
  for (const [path, integrity] of Object.entries(files)) {
    const file = new URL(path, `${ORIGIN}/garden/`).pathname.replace(/\/$/, "/index.html");
    assert.equal(integrity, `sha256-${createHash("sha256").update(readFileSync(`dist${file}`)).digest("base64")}`, path);
  }
  // The list has to match the addresses the browser will ask for, versions included.
  const saved = new Set(Object.keys(files).map((path) => new URL(path, `${ORIGIN}/garden/`).href));
  for (const file of ["css/site.css", "js/background.js", "js/foliage-worker.js", "fonts/ibm-plex-mono-600.woff2", "fonts/ibm-plex-mono-600-marks.woff2"]) {
    assert.ok([...saved].some((url) => url.startsWith(`${ORIGIN}/assets/${file}?v=`)), file);
  }
  const page = text("dist/garden/index.html"), css = text("dist/assets/css/site.css");
  for (const [, path] of page.matchAll(/(?:src|href|data-foliage)="(?!https:)([^"#]+)"/g)) assert.ok(saved.has(new URL(path, `${ORIGIN}/garden/`).href), path);
  const sounds = page.match(/data-sounds="([^"]+)"/)[1].split(" ");
  assert.equal(sounds.length, 10);
  for (const path of sounds) assert.ok(/\.mp3\?v=\w{16}$/.test(path) && saved.has(new URL(path, `${ORIGIN}/garden/`).href), path);
  assert.ok(!existsSync("dist/assets/sounds/README.md"));
  for (const [, path] of css.matchAll(/url\("?(\.\.[^")]+)"?\)/g)) assert.ok(saved.has(new URL(path, `${ORIGIN}/assets/css/`).href), path);
});

test("the page has the game and no way to the portfolio", () => {
  const page = text("dist/garden/index.html");
  for (const id of ["ascii", "meadow", "harvest", "pad", "scene-pause", "scene-date", "scene-time", "scene-quality", "show-fps", "scene-sound", "install-menu"]) {
    assert.equal(page.split(`id="${id}"`).length, 2, id);
  }
  const support = /<a id="scene-support"[^>]*href="https:\/\/ko-fi\.com\/[^>]*>/; // the one link out
  assert.match(page, support);
  const rest = page.replace(support, "");
  for (const gone of ["scene-switch", "scene-clear", "Noah", "noahmartino", "<main", "{{", "href=\"/\"", "href=\"../\""]) assert.ok(!rest.includes(gone), gone);
  assert.match(page, /name="robots" content="noindex"/);
  assert.throws(() => fillPage(template, index.replace('id="scene-clear"', 'id="renamed"')), /scene-clear/);
});

test("the release changes with any file, and only then", async () => {
  const { release } = await make();
  assert.equal((await make()).release, release);
  const paths = Object.keys((await make()).files).filter((path) => path !== "./");
  assert.ok(paths.length > 8);
  for (const changed of paths) assert.notEqual((await make({}, (path) => (path === changed ? "new" : path))).release, release, changed);
  assert.notEqual((await make({ worker: `${source.worker}\n` })).release, release);
  assert.notEqual((await make({ page: source.page.replace("WebGL 2", "WebGL") })).release, release);
});

test("the worker keeps out of the portfolio", async () => {
  // A worker reaches no further than its own folder unless the server sends an extra header, which GitHub Pages cannot.
  assert.ok(existsSync("dist/garden/sw.js"));
  assert.ok(!existsSync("dist/sw.js"));
  const install = text("assets/js/install.js");
  assert.equal(install.match(/serviceWorker\.register/g).length, 1); // one place, and always beside the worker itself
  assert.match(install, /register\(new URL\("sw\.js", home\), \{ scope: home\.pathname, updateViaCache: "none" \}\)/);
  const homes = [...install.matchAll(/\bregister\(new URL\(([^)]*)\)\)/g)].map((match) => match[1]);
  assert.deepEqual(homes, ['"garden/", document.baseURI', '"./", location']); // from the portfolio after installing, and from the app
  assert.equal(JSON.parse(text("garden/manifest.webmanifest")).scope, "/garden/"); // so links to the portfolio never open in the app
  assert.match(text("assets/js/install.js"), /if \(app\) keep\(\)/);
  const worker = startWorker((await make()).worker, reply);
  for (const path of ["/", "/index.html", "/roman_dinner/"]) assert.equal(await worker.visit(path), undefined);
  assert.equal(await worker.visit("/assets/css/site.css?v=18", "no-cors"), undefined);
});

test("install can reuse fresh HTTP entries and retries only the checksum mismatch", async () => {
  const app = await make(), page = `${ORIGIN}/garden/`;
  const worker = startWorker(app.worker, (url, { cache }) => {
    if (url === page && cache !== "reload") throw new Error("cached page is from the previous release");
    return reply(url);
  });
  await worker.send("install");
  for (const [path, checksum] of Object.entries(app.files)) {
    const url = new URL(path, page).href;
    const requests = worker.asked.filter(([address]) => address === url);
    assert.deepEqual(requests.map(([, options]) => options.cache ?? "default"), url === page ? ["default", "reload"] : ["default"], path);
    assert.ok(requests.every(([, options]) => options.integrity === checksum), path);
  }
  assert.equal(worker.stores.get(`percys-garden-${app.release}`).size, Object.keys(app.files).length);
});

test("an upgrade reuses only saved assets that pass the new release checksum", async () => {
  const page = `${ORIGIN}/garden/`, url = (path) => new URL(path, page).href;
  const app = await make({}, path => path === "manifest.webmanifest" ? "new manifest" : path);
  const worker = startWorker(app.worker, reply);
  const old = new Map(Object.keys(app.files).map(path => [url(path), new Response(path)]));
  worker.stores.set("percys-garden-previous", old);
  const [sound, missing, corrupt, unreadable] = Object.keys(app.files).filter(path => path.endsWith(".mp3")).map(url);
  worker.stores.set("other-app", new Map([[missing, old.get(missing)]]));
  old.delete(missing);
  old.set(corrupt, new Response("wrong recording"));
  old.set(unreadable, { status: 200, clone() { throw new Error("unreadable"); } });

  await worker.send("install");
  const updated = worker.stores.get(`percys-garden-${app.release}`);
  assert.equal(updated.size, Object.keys(app.files).length);
  assert.deepEqual(worker.asked.map(([address]) => address).sort(), [page, url("manifest.webmanifest"), missing, corrupt, unreadable].sort());
  for (const [path, integrity] of Object.entries(app.files)) {
    const request = worker.asked.find(([address]) => address === url(path));
    if (request) assert.equal(request[1].integrity, integrity);
    else assert.equal(await updated.get(url(path)).clone().text(), path);
  }
  assert.equal(old.get(sound).bodyUsed, false);
  assert.ok(worker.stores.has("percys-garden-previous"));
  await worker.send("activate");
  assert.deepEqual([...worker.stores.keys()], ["other-app", `percys-garden-${app.release}`]);
});

test("an unsuccessful upgrade leaves the previous offline release readable", async () => {
  const app = await make(), page = `${ORIGIN}/garden/`;
  const previous = new Map(Object.keys(app.files).map(path => [new URL(path, page).href, new Response(path)]));
  const worker = startWorker(app.worker, (url) => {
    if (url === page) throw new Error("new page not available");
    return reply(url);
  });
  worker.stores.set("percys-garden-previous", previous);
  await assert.rejects(worker.send("install"), /new page not available/);
  assert.deepEqual([...worker.stores.keys()], ["percys-garden-previous"]);
  for (const response of previous.values()) assert.equal(response.bodyUsed, false);
});

test("a fast update wins and an offline or failed request falls back immediately", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let network = reply;
  const app = await make(), worker = startWorker(app.worker, (...request) => network(...request));
  await worker.send("install");
  assert.equal(worker.stores.get(`percys-garden-${app.release}`).size, Object.keys(app.files).length);
  const page = `${ORIGIN}/garden/`, saved = worker.stores.get(`percys-garden-${app.release}`).get(page);
  const newest = { ok: true, status: 200 };
  const fast = Promise.withResolvers();
  network = () => fast.promise;
  const visit = worker.visit("/garden/?hour=19");
  t.mock.timers.tick(249);
  await new Promise(setImmediate);
  fast.resolve(newest);
  assert.equal(await visit, newest);
  assert.equal(worker.asked.at(-1)[1].cache, "no-cache");
  for (const bad of [() => { throw new Error("offline"); }, () => ({ ok: false, status: 503 })]) {
    network = bad;
    assert.equal(await worker.visit("/garden/"), saved);
  }
  assert.ok(await worker.visit("/assets/js/background.js", "cors"));
});

test("after 250 ms the saved page wins even if the network later fails", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const app = await make(), late = Promise.withResolvers();
  const worker = startWorker(app.worker, (url, options) => options.integrity ? reply(url) : late.promise);
  await worker.send("install");
  const saved = worker.stores.get(`percys-garden-${app.release}`).get(`${ORIGIN}/garden/`);
  const visit = worker.visit("/garden/");
  t.mock.timers.tick(250);
  // Let the cache read settle without advancing the clock or resolving the network.
  assert.equal(await Promise.race([visit, new Promise(setImmediate)]), saved);
  late.reject(new Error("connection lost"));
});

test("without a saved page a slow connection can still finish", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const late = Promise.withResolvers(), newest = reply(`${ORIGIN}/garden/`);
  const worker = startWorker((await make()).worker, () => late.promise);
  const visit = worker.visit("/garden/");
  t.mock.timers.tick(250);
  await new Promise(setImmediate);
  late.resolve(newest);
  assert.equal(await visit, newest);
});

test("a half-finished deploy is refused, and a finished one removes only the old garden", async () => {
  const app = await make(), broken = startWorker(app.worker, (url) => { if (url.includes(".css")) throw new Error("wrong checksum"); return reply(url); });
  await assert.rejects(broken.send("install"));
  assert.equal(broken.stores.size, 0);
  assert.ok(broken.asked.some(([url, { cache }]) => url.includes(".css") && cache === "reload"));
  const worker = startWorker(app.worker, reply);
  for (const name of ["percys-garden-old", "someone-else"]) worker.stores.set(name, new Map());
  await worker.send("install");
  await worker.send("activate");
  assert.deepEqual([...worker.stores.keys()].sort(), ["someone-else", `percys-garden-${app.release}`].sort());
});
