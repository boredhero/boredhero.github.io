import assert from "node:assert/strict";
import test from "node:test";
import { footprints } from "../assets/js/ascii/garden/soil.js";
import { PLANTS } from "../assets/js/ascii/garden/plan.js";
import { SLOTS } from "../assets/js/ascii/garden/draw/cards.js";

test("each stem gets one footprint, and only fruit on the ground adds more", () => {
  const rows = footprints([
    { name: "melon", slots: [[], []] },
    { name: "cherry", slots: [[], []] },
    { name: "beet", slots: [[]] },
    { name: "pumpkin", slots: [] },
    { name: "squash", slots: [[]] },
  ]);
  assert.deepEqual([...rows], [0, -1, 0, 0, 0, 1, 1, -1, 2, -1, 3, -1, 4, -1, 4, 0]);
});

test("all contact instances address valid rows and slots in the live plant table", () => {
  const rows = footprints(PLANTS), stems = [], fruit = new Set();
  for (let i = 0; i < rows.length; i += 2) {
    const id = rows[i], slot = rows[i + 1];
    if (slot === -1) stems.push(id);
    else {
      assert.ok(slot >= 0 && slot < SLOTS && PLANTS[id].slots[slot]);
      fruit.add(PLANTS[id].name);
    }
  }
  assert.deepEqual(stems, PLANTS.map((_, i) => i));
  assert.deepEqual([...fruit].sort(), ["melon", "pumpkin", "squash", "watermelon", "whitepumpkin", "zucchini"]);
});
