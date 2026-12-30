import assert from "node:assert/strict";
import { hash } from "node:crypto";
import { appendFile, readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { buildFixture } from "../test-support/build-fixture.mjs";

test("the Pages build versions each delivered asset independently", async (t) => {
  const { root, dir, build: runBuild } = await buildFixture(t);
  const sheet = "assets/css/site.css", background = "assets/js/background.js";
  const worker = "assets/js/foliage-worker.js", site = "assets/js/site.js";
  const benchmark = "assets/js/benchmark.js";
  const mono = "assets/fonts/ibm-plex-mono-600.woff2", marks = "assets/fonts/ibm-plex-mono-600-marks.woff2";
  const paths = [sheet, background, worker, site, benchmark, mono, marks];
  const read = (path) => readFile(join(dir, path), "utf8");
  const source = await read("index.html");
  for (const path of paths) assert.ok(source.includes(`"${path}"`), path);
  assert.doesNotMatch(await read(sheet), /\.woff2\?/);

  async function build() {
    runBuild();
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
    const module = `assets/js/benchmark.js?v=${versions[benchmark]}`;
    assert.ok(page.includes(`data-benchmark="${module}"`));
    assert.ok((await read("dist/garden/index.html")).includes(`data-benchmark="../${module}"`));
    assert.ok(!(await read("dist/garden/sw.js")).includes(module), "no automatic benchmark download");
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
    [benchmark, "\nwindow.changed = true;"],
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
