import assert from "node:assert/strict";
import test from "node:test";
import { bloomAt } from "../assets/js/ascii/garden/bloom.js";
import { BED, PLANTS } from "../assets/js/ascii/garden/plan.js";
import { pollinators } from "../assets/js/ascii/garden/pollinators.js";

globalThis.location = { search: "?month=7.5" };
const { scatter, loosePetals } = await import("../assets/js/ascii/garden/petals.js");

function frame(p, distance, bend = 0) {
  // Looking along z. Cancel the small direction bias in place().
  return { eye: [p.x + 1e-4, 1.8, p.z - distance], wind: 0, time: 0, now: 40, gust: [-1, 0, 0, 0], lean: () => bend };
}

test("a resting monarch follows a zinnia in depth through the transition to its card", () => {
  const p = PLANTS.find(p => p.name === "zinnia" && p.x > 0 && p.z > 13);
  const [dx, dy, dz] = p.slots[3];
  const state = { sky: [0, 1], time: 0 }, air = { wind: 0, rain: 0, snow: 0, fog: 0 };
  const ripe = (plant, slot) => Number(plant === p && slot === 3);
  for (const [distance, coverage] of [[1, 1], [2.8749, 0.5], [4, 0]]) {
    const view = frame(p, distance);
    const { butterflies: [[x, y, z]] } = pollinators(state, view.eye, [0, 1], air, () => ({ size: 1, ripe: 1 }), ripe, view);
    assert.ok(Math.abs(z - p.z - dz * p.scale * coverage) < 1e-6);
    assert.ok(Math.abs(y - BED.height - dy * p.scale - 0.066) < 1e-6);
    assert.ok(Math.abs(x - p.x - dx * p.scale) < 0.025);
  }
});

test("sunflower petals leave a bent head and keep their own position on release", () => {
  const p = PLANTS.find(p => p.name === "sunflower"), slot = p.slots[0];
  const still = bloomAt(p, slot, p.scale, frame(p, 1));
  const view = frame(p, 1, -0.24);
  const bent = bloomAt(p, slot, p.scale, view);
  assert.ok(bent[0] < still[0] - 0.6);
  const phase = p.x + 0.4 * p.z + 0.36 * Math.sin(1.17 * p.z);
  view.gust = [-1, 0, 13 - phase, 1];
  view.wind = 0.5;
  const swept = bloomAt(p, slot, p.scale, view);
  assert.ok(swept[0] < bent[0] - 0.35);
  const radius = slot[3] * p.scale;
  scatter(p, [1, 1, 0], [[...swept, radius]]);
  const { arrays: { uLoose: [x, z, y] } } = loosePetals({ time: 40 });
  assert.ok(Math.abs(Math.hypot(x - swept[0], z - swept[2]) - radius) < 1e-5);
  assert.ok(Math.abs(y - swept[1] - 0.012) < 1e-5);
});
