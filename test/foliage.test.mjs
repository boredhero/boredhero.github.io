import assert from "node:assert/strict";
import test from "node:test";
import { GRID, MIN, SIZE, leaves } from "../assets/js/ascii/garden/foliage.js";
import { BED, PLANTS } from "../assets/js/ascii/garden/plan.js";

test("leaf density preserves bed, overlapping canopy and sunflower profiles", () => {
  const [width, depth, height] = GRID;
  const sizes = PLANTS.map(() => 0);
  const group = [...PLANTS.filter(p => p.name === "corn").slice(0, 2), PLANTS.find(p => p.name === "sunflower")];
  for (const p of group) sizes[PLANTS.indexOf(p)] = 1;
  const map = leaves(sizes);
  assert.equal(map.length, width * depth * height);

  // Independently evaluate each cell in three columns, including overlapping leaves.
  for (const p of group) {
    const col = Math.floor((p.x + 8.5) * width / 17);
    const row = Math.floor((p.z + 14.6) * depth / 66.4);
    const x = -8.5 + (col + 0.5) * (17 / width), z = -14.6 + (row + 0.5) * (66.4 / depth);
    for (let y = 0; y < height; y++) {
      const h = (y + 0.5) * (2.72 / height);
      let density = 0;
      for (const { name, crop, x: cx, z: cz } of group) {
        const up = (h - BED.height) / crop.tall, wide = crop.wide * 0.62;
        if (up < 0 || up > 1.12 || y > Math.ceil((BED.height + crop.tall + 0.1) / (2.72 / height))) continue;
        const profile = name === "sunflower" ? 2.6 * (up > 0.85 ? 1.6 : 0.5) : 1.5 * (Math.sin(Math.min(1, up * 0.8 + 0.2) * Math.PI) * 0.6 + 0.5);
        density = Math.fround(density + profile * Math.exp(-2.2 * ((x - cx) ** 2 + (z - cz) ** 2) / wide ** 2));
      }
      const expected = h < BED.height ? 255 : Math.min(255, Math.floor(density * 255 / 8));
      assert.equal(map[(y * depth + row) * width + col], expected, p.name + " layer " + y);
    }
  }
});

test("a fresh map keeps only the soil when no canopy reaches a layer", () => {
  const [width, depth, height] = GRID, slice = width * depth;
  const bare = leaves(PLANTS.map(() => 0));
  assert.ok(bare.includes(255));
  assert.ok(bare.includes(0));
  for (let y = 0; y < height; y++) {
    const row = bare.subarray(y * slice, (y + 1) * slice);
    if (MIN[2] + (y + 0.5) * SIZE[2] / height < BED.height) assert.deepEqual(row, bare.subarray(0, slice));
    else assert.ok(row.every((value) => value === 0));
  }

  const tall = leaves(PLANTS.map(() => 1.4));
  assert.ok(tall.some((value, i) => value > bare[i]));
  tall.fill(23); // returning a map must not expose the cached soil
  assert.deepEqual(leaves(PLANTS.map(() => 0.001)), bare);
});
