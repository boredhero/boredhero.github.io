import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import sharp from "sharp";

test("every vine pointer exists, fits what browsers allow and has its click point on the tip", async () => {
  const css = await readFile("assets/css/site.css", "utf8");
  const rules = [...css.matchAll(/cursor: (?:image-set\()?url\("\.\.\/images\/garden\/(vine-\w+)\.png"\).* (\d+) (\d+), (\w+);/g)];
  assert.deepEqual(new Set(rules.map(([, name, , , fallback]) => `${name} ${fallback}`)), new Set(["vine-rest grab", "vine-pick pointer", "vine-look grabbing"]));
  for (const [, name, x, y] of rules) for (const [suffix, scale] of [["", 1], ["@2x", 2]]) {
    const { data, info } = await sharp(`assets/images/garden/${name}${suffix}.png`).raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height], [64 * scale, 64 * scale]);
    assert.ok(info.width <= 128); // Firefox and Chromium ignore anything larger
    assert.ok(data[(y * scale * info.width + x * scale) * info.channels + 3] > 128, `${name}${suffix} is clear at its click point`);
  }
});
