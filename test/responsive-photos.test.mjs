import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import sharp from "sharp";
import { buildFixture } from "../test-support/build-fixture.mjs";

test("portfolio photos offer smaller files with the original framing and fallback", async (t) => {
  const { dir, build } = await buildFixture(t);
  build();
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
