import assert from "node:assert/strict";
import test from "node:test";
import { bloomAt } from "../assets/js/ascii/garden/bloom.js";
import { BED, PLANTS } from "../assets/js/ascii/garden/plan.js";
import { MARIGOLD_PARTS } from "../assets/js/ascii/garden/draw/marigold.js";
import { pollinators } from "../assets/js/ascii/garden/pollinators.js";

globalThis.location = { search: "?month=6.5" };
const { cards, press } = await import("../assets/js/ascii/garden/play.js");
const id = PLANTS.findIndex(p => p.name === "marigold");
const p = PLANTS[id];

test("marigold landing points keep the bush tilt and match the depth of each head", () => {
  const air = { wind: 0, rain: 0, snow: 0, fog: 0 };
  const state = { sky: [0, 1], time: 2 }; // the first monarch is resting
  for (const [distance, coverage] of [[1, 1], [2.875, 0.5], [4, 0]]) {
    const eye = [p.x + 1e-4, 1.8, p.z - distance + 1e-4];
    const frame = { eye, wind: 0, time: 0, now: 40, gust: [-1, 0, 0, 0], lean: () => 0 };
    const tilt = Math.min(0.35, 0.45 * Math.max(0, Math.atan2(eye[1] - BED.height, distance) - 0.21));
    for (const [i, slot] of p.slots.entries()) {
      const point = bloomAt(p, slot, p.scale, frame);
      const ripe = (plant, j) => Number(plant === p && i === j);
      const { butterflies: [[x, y, z]] } = pollinators(state, eye, [0, 1], air, () => ({ size: 1, ripe: 1 }), ripe, frame);
      assert.ok(Math.abs(x - point[0]) < 1e-6);
      assert.ok(Math.abs(y - BED.height - p.scale * slot[1] * Math.cos(tilt) - 0.066) < 1e-6);
      assert.ok(Math.abs(z - p.z - p.scale * (slot[1] * Math.sin(tilt) + slot[2] * coverage)) < 1e-6);
    }
  }
});

test("all five marigolds can be picked separately and regrow in the same slots", t => {
  let time = 100;
  t.mock.method(performance, "now", () => time * 1000);
  const move = distance => cards.update({ roam: { x: p.x, z: p.z - distance, yaw: 0 }, pitch: -0.85 });
  move(1);
  assert.equal(MARIGOLD_PARTS, 1 + p.slots.length * 2);
  assert.equal(cards.close.parts[cards.close.group(id)], MARIGOLD_PARTS);
  for (let part = 1; part <= p.slots.length; part++) {
    assert.equal(press([{ id, part }]).picked, "marigold");
    assert.equal(press([{ id, part }]).shaken, true);
  }
  move(4);
  assert.equal(cards.close.group(id), -1);
  move(1);
  assert.equal(press([{ id, part: 1 }]).shaken, true);
  time += cards.regrow;
  assert.equal(press([{ id, part: 1 }]).picked, "marigold");
});
