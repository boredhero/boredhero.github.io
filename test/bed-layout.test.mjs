import assert from "node:assert/strict";
import test from "node:test";
import { BEDS } from "../assets/js/ascii/garden/plan.js";

// nearestBedGap in the garden shader picks the closest column and row
// independently. Both bed shadow calculations rely on that pair existing.
test("every column has a raised bed in every row", () => {
  const columns = new Set(BEDS.map(([x]) => x));
  const rows = new Set(BEDS.map(([, z]) => z));
  assert.ok(BEDS.length);
  for (const x of columns) for (const z of rows) {
    assert.ok(BEDS.some(([bx, bz]) => bx === x && bz === z), `Missing bed at (${x}, ${z})`);
  }
});
