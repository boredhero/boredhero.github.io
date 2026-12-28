import assert from "node:assert/strict";
import test from "node:test";
import { BED, BEDS, FENCE, GLASS, PLANTS } from "../assets/js/ascii/garden/plan.js";

globalThis.location = { search: "?month=6.5" };
const { camera, cards, startRoam, walk } = await import("../assets/js/ascii/garden/play.js");

function player(x = 0, z = 0) {
  const start = startRoam({ scroll: 0, time: 0, pointer: [0, 0], pointerOn: 0 });
  return { ...start, x, z, yaw: 0 };
}

test("one hop lasts half a second, even with another press at its apex", () => {
  for (const hz of [10, 30, 60, 90, 120, 144]) {
    const r = player();
    let high = 0;
    for (let i = 0; i < hz / 2; i++) {
      walk(r, [0, 0, 0, i === 0 || i === Math.round(hz / 4)], 1 / hz);
      high = Math.max(high, r.y);
      assert.equal(camera({ roam: r }).eye[1], 1.42 + r.y);
    }
    assert.ok(Math.abs(high - 0.55) < 0.023);
    assert.equal(r.y, 0);
    assert.equal(r.vy, null);
  }
});

test("every bed blocks walking, supports a jump and lets the player step back down", () => {
  for (const hz of [10, 30, 60, 90, 120, 144]) for (const [x, z] of BEDS) {
    // Approach from the path for inner beds, the perimeter for outer beds.
    const side = Math.sign(x) * (Math.abs(x) < GLASS.half ? 1 : -1);
    const r = player(x - side * 1.6, z);
    const move = (direction, seconds, jump = false) => {
      for (let i = 0; i < hz * seconds; i++) walk(r, [direction, 0, 0, jump && i === 0], 1 / hz);
    };
    move(side, 0.4);
    assert.ok(Math.abs(x - r.x) > BED.width);
    assert.equal(r.y, 0);
    move(side, 0.7, true);
    assert.equal(r.y, BED.height);
    assert.equal(r.vy, null);
    assert.ok(Math.abs(x - r.x) < BED.width);
    move(-side, 1.3);
    assert.equal(r.y, 0);
    assert.equal(r.vy, null);
    assert.ok(Math.abs(x - r.x) > BED.width);
  }
});

test("jumping from a bed cannot cross glass and running jumps cannot cross the fence", () => {
  for (const hz of [10, 30, 60, 90, 120, 144]) {
    const r = player(3.2, 24);
    r.y = BED.height;
    const s = player(7.25, 2);
    for (let i = 0; i < hz; i++) {
      for (const p of [r, s]) walk(p, [1, 0, 0, i === 0], 1 / hz, true);
      assert.ok(r.x <= GLASS.half - 0.28);
      assert.ok(s.x <= FENCE.half - 0.7);
    }
    assert.equal(r.y, 0);
    assert.equal(s.y, 0);
  }
});

test("airborne reach is still 2.5 metres along the ground", () => {
  const id = PLANTS.findIndex(p => p.inside && p.crop.whole);
  const { x, z } = PLANTS[id];
  const roam = player(x, z - 2.5);
  for (let i = 0; i < 15; i++) walk(roam, [0, 0, 0, i === 0], 1 / 60);
  assert.ok(roam.y > 0.54);
  assert.equal(cards.update({ roam }).ids.includes(id), true);
  assert.equal(cards.inReach(id), true);
  roam.z -= 0.001;
  cards.update({ roam });
  assert.equal(cards.inReach(id), false);
});
