import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { hash } from "node:crypto";
import { appendFile, cp, mkdtemp, readFile, rm, stat, utimes, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import sharp from "sharp";

const root = join(import.meta.dirname, "..");

async function fixture(t) {
  // Keep the fixture under the project so it can use its build dependencies.
  const dir = await mkdtemp(join(root, ".build-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  for (const path of ["build.mjs", "build", "index.html", "garden", "assets", "CNAME", "LICENSE.txt", "roman_dinner"]) {
    await cp(join(root, path), join(dir, path), { recursive: true });
  }

  return dir;
}

test("the Pages build versions each delivered asset independently", async (t) => {
  const dir = await fixture(t);
  const sheet = "assets/css/site.css", background = "assets/js/background.js";
  const worker = "assets/js/foliage-worker.js", site = "assets/js/site.js";
  const mono = "assets/fonts/ibm-plex-mono-600.woff2", marks = "assets/fonts/ibm-plex-mono-600-marks.woff2";
  const paths = [sheet, background, worker, site, mono, marks];
  const read = (path) => readFile(join(dir, path), "utf8");
  const source = await read("index.html");
  for (const path of paths) assert.ok(source.includes(`"${path}"`), path);
  assert.doesNotMatch(await read(sheet), /\.woff2\?/);

  async function build() {
    execFileSync(process.execPath, ["build.mjs"], { cwd: dir });
    const page = await read("dist/index.html"), css = await read("dist/" + sheet);
    const versions = {};
    for (const path of paths) {
      const bytes = await readFile(join(dir, "dist", path));
      const version = hash("sha256", bytes).slice(0, 16);
      versions[path] = version;
      // Including the closing quote catches a second, hand-written version.
      assert.ok(page.includes(`"${path}?v=${version}"`), path);
      if (path === worker) assert.ok(page.includes(`data-foliage="${worker}?v=${version}"`));
      if (path.endsWith(".woff2")) assert.ok(css.includes(path.replace("assets/", "../") + "?v=" + version + ")"));
    }
    return versions;
  }

  const archived = ["assets/images/old-page-bj.jpg", "assets/images/author_image.ico"];
  const nested = "assets/images/site/author_image.ico";
  await appendFile(join(dir, nested), "fixture");
  let previous = await build();
  for (const path of archived) {
    await assert.rejects(read("dist/" + path), { code: "ENOENT" });
    assert.deepEqual(await readFile(join(dir, path)), await readFile(join(root, path)));
  }
  assert.equal(await read("dist/" + nested), "fixture");
  assert.deepEqual(await build(), previous);
  for (const [path, change] of [
    [worker, "\nself.changed = true;"],
    [background, "\nwindow.changed = true;"],
    [site, "\nwindow.test = true;"],
    [sheet, "\nbody { color: red; }"],
    [marks, "changed"],
  ]) {
    await appendFile(join(dir, path), change);
    const current = await build();
    assert.deepEqual(paths.filter((p) => previous[p] !== current[p]), path === marks ? [sheet, marks] : [path]);
    previous = current;
  }
  assert.equal(await read("index.html"), source);
});

test("portfolio photos offer smaller files with the original framing and fallback", async (t) => {
  const dir = await fixture(t);
  execFileSync(process.execPath, ["build.mjs"], { cwd: dir });
  const page = await readFile(join(dir, "dist/index.html"), "utf8");
  const images = page.match(/<img [^>]*>/g);
  assert.equal(images.filter((tag) => tag.includes("srcset=")).length, 5);
  for (const tag of images) {
    const src = tag.match(/src="([^"]+)"/)[1];
    const original = await readFile(join(dir, src));
    assert.deepEqual(await readFile(join(dir, "dist", src)), original);
    if (/plant-camera-|pool-simulator/.test(src)) {
      assert.doesNotMatch(tag, /srcset/);
      continue;
    }
    assert.match(tag, tag.includes('loading="lazy"') ? /sizes="auto,/ : /sizes="2\.5rem"/);
    const { width, height } = await sharp(original).metadata();
    const choices = tag.match(/srcset="([^"]+)"/)[1].split(", ");
    assert.equal(choices.pop(), `${src} ${width}w`);
    assert.ok(choices.length);
    for (const choice of choices) {
      const [file, descriptor] = choice.split(" ");
      const bytes = await readFile(join(dir, "dist", file));
      const size = await sharp(bytes).metadata();
      assert.equal(descriptor, `${size.width}w`);
      assert.ok(size.width < width && bytes.length <= original.length * 0.85);
      assert.equal(size.height * width, height * size.width);
    }
  }
});

test("repeat builds reuse unchanged photos and repair stale or damaged copies", async (t) => {
  const dir = await fixture(t);
  const build = () => execFileSync(process.execPath, ["build.mjs"], { cwd: dir });
  const cache = (name) => join(dir, ".cache/photos", name);
  const output = (name) => readFile(join(dir, "dist/assets/images/site", name));
  const unchanged = "more-fuels-400.webp", damaged = "noah-wall-192.webp", changed = "pittsburgh-384.webp";
  build();
  const original = await output(unchanged), expected = await output(damaged), city = await output(changed);
  await assert.rejects(stat(join(dir, "dist/.cache")), { code: "ENOENT" });

  // Give the unchanged entry a known time so a needless rewrite is observable.
  await utimes(cache(unchanged), 1, 1);
  await writeFile(cache(damaged), "partial file");
  const site = join(dir, "assets/images/site");
  await cp(join(site, "plant-seedlings.webp"), join(site, "pittsburgh.webp"));
  build();
  assert.equal((await stat(cache(unchanged))).mtimeMs, 1000);
  assert.deepEqual(await output(unchanged), original);
  assert.deepEqual(await output(damaged), expected);
  assert.deepEqual(await readFile(cache(damaged)), expected);
  const updated = await output(changed);
  assert.notDeepEqual(updated, city);

  // A build with an unavailable cache should produce the same output.
  await rm(cache(""), { recursive: true });
  await writeFile(cache(""), "not a directory");
  build();
  assert.deepEqual(await output(changed), updated);
});
