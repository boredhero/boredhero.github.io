import assert from "node:assert/strict";
import test from "node:test";
import { BED, BEDS, FENCE, GLASS } from "../assets/js/ascii/garden/plan.js";

globalThis.location ??= { search: "" };
const { autumnFox } = await import("../assets/js/ascii/garden/fox.js");
const { air } = await import("../assets/js/ascii/garden/weather.js");
const { FOCAL } = await import("../assets/js/ascii/garden/play.js");

function see(fox, time, { x = 0, z = 31, hour = 17, cat = [0, 0, 0], autumn = 1, calm = false, turn = 1 } = {}) {
  const uniforms = { uSeason: [0, 0, autumn, 1 - autumn], uPercy: cat };
  fox.update({ time, hour, calm, halfWidth: FOCAL }, { eye: [x, 1.42, z], target: [x, 1, z + 6 * turn] }, uniforms);
  assert.equal(uniforms.uFox[3] > 0, fox.count === 1, "contact shadow follows visibility");
  if (!fox.count) return;
  assert.deepEqual(uniforms.uFox.slice(0, 3), fox.poses.slice(0, 3));
  assert.ok(fox.poses.every(Number.isFinite));
  return [...fox.poses];
}

test("an autumn visitor shelters in bad weather and skips offscreen draws", () => {
  const fox = autumnFox(FOCAL);
  assert.ok(see(fox, 3));
  for (const kind of ["rain", "snow", "storm"]) {
    air[kind] = 0.5;
    assert.equal(see(fox, 4), undefined);
    air[kind] = 0;
  }
  assert.equal(see(fox, 5, { autumn: 0 }), undefined);
  assert.equal(see(fox, 6, { turn: -1 }), undefined);
  assert.equal(see(fox, 7, { z: 0 }), undefined);
  assert.equal(see(fox, 8, { x: 7.5 }), undefined);
  assert.ok(see(fox, 9));
});

test("at midday the fox dozes, then perks up as you approach", () => {
  const fox = autumnFox(FOCAL);
  assert.equal(see(fox, 1, { hour: 13, z: 29 })[5], 0);
  assert.equal(see(fox, 2, { hour: 13, z: 31.4 })[5], 1);
  assert.equal(see(fox, 3, { hour: 20, z: 29 })[5], 1);
});

test("a close visitor or Percy sends the fox into the clear gap between rows", () => {
  for (const side of [-1, 1]) {
    const fox = autumnFox(FOCAL);
    const initial = see(fox, 0);
    const threat = side === -1 ? { x: 0.3, z: 32 } : { cat: [-0.5, 0, 33.2] };
    see(fox, 0.2, threat);
    let prev = initial;
    for (let i = 1; i <= 180; i++) {
      const frame = see(fox, 0.2 + i / 60, { z: 24 });
      const [x, z] = frame;
      assert.ok(z > GLASS.to && Math.abs(x) < FENCE.half);
      assert.ok(!BEDS.some(([bx, bz]) => Math.abs(x - bx) < BED.width && Math.abs(z - bz) < BED.length));
      assert.ok(Math.abs(x - prev[0]) < 0.055);
      if (i === 60) assert.equal(frame[3], 1);
      prev = frame;
    }
    assert.equal(prev[3], 0);
    assert.ok(prev[0] * side > 7);
    see(fox, 4, { x: prev[0], z: 32 });
    assert.equal(see(fox, 7)[0], initial[0]);
  }
});

test("paused time and reduced motion hold the pose even at close range", () => {
  const fox = autumnFox(FOCAL);
  const close = { z: 32 };
  assert.deepEqual(see(fox, 10, close), see(fox, 10, close));
  assert.deepEqual(see(fox, 11, { ...close, calm: true }), see(fox, 90, { ...close, calm: true }));
});

test("turning in place cannot flip the fox or the tail shadow", () => {
  const fox = autumnFox(FOCAL);
  const pose = (time, pan) => {
    const uniforms = { uSeason: [0, 0, 1, 0], uPercy: [0, 0, 0] };
    fox.update({ time, hour: 18, halfWidth: FOCAL }, { eye: [0, 1.42, 32], target: [-6, 1, 32 + pan] }, uniforms);
    assert.equal(fox.count, 1);
    return [fox.poses[2], uniforms.uFox[2]];
  };
  pose(0, 0.001);
  pose(0.1, 0.001);
  for (const time of [1, 4]) {
    assert.deepEqual(pose(time, 0.001), [-1, -1]);
    assert.deepEqual(pose(time, -0.001), [-1, -1]);
  }
});
