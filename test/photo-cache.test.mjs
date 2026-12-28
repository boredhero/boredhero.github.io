import assert from "node:assert/strict";
import { cp, readFile, rm, stat, utimes, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { buildFixture } from "../test-support/build-fixture.mjs";

test("repeat builds reuse unchanged photos and repair stale or damaged copies", async (t) => {
  const { dir, build } = await buildFixture(t);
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
