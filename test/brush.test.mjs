import assert from "node:assert/strict";
import test from "node:test";
import { createBrush } from "../assets/js/ascii/garden/brush.js";
import { BED, PLANTS } from "../assets/js/ascii/garden/plan.js";

globalThis.location = { search: "?month=7.2" };
const { cards, press, startRoam, walk } = await import("../assets/js/ascii/garden/play.js");

// Look down the aisle between the two inner rows of cherry tomatoes.
const row = PLANTS.flatMap(({ x, z, name }, id) =>
  name === "cherry" && Math.abs(z - 8.6) < 0.1 && Math.abs(x - 5.5) < 0.4 ? [id] : []);
const start = () => ({
  roam: { ...startRoam({ scroll: 0, time: 0, pointer: [0, 0], pointerOn: 0 }), x: 5.5, z: 10.52, yaw: Math.PI },
  time: 0, pitch: -0.17,
});

function draw(state) {
  const { ids, bend } = cards.update(state);
  const instances = new Float32Array(ids);
  bend(instances, ids.length);
  const delta = new Map();
  for (let i = 0; i < ids.length; i++) {
    // The same decoding used for vId, including Float32 rounding.
    assert.equal(Math.trunc(instances[i] + 0.5), ids[i]);
    if (instances[i] !== ids[i]) {
      assert.ok(ids[i] < PLANTS.length);
      delta.set(ids[i], instances[i] - ids[i]);
    }
  }
  return delta;
}

function enter(state, hz) {
  assert.equal(draw(state).size, 0);
  let result;
  for (let frame = 1; frame <= 0.6 * hz; frame++) {
    walk(state.roam, [0, 1, 0, frame === 1], 1 / hz);
    state.time = frame / hz;
    result = draw(state);
  }
  assert.equal(state.roam.y, BED.height);
  return result;
}

test("walking parts both rows consistently, then the stems overshoot and settle", () => {
  assert.equal(row.length, 2);
  for (const hz of [30, 60, 120]) {
    const state = start(), angles = enter(state, hz);
    assert.ok(angles.get(row[0]) > 0.1 && angles.get(row[1]) < -0.1);
    assert.ok(angles.size < 15);
    assert.deepEqual(draw(state), angles, "no animation time elapsed");
    let rebound = false;
    for (let frame = 1; frame <= 3 * hz; frame++) {
      state.time += 1 / hz;
      if (draw(state).get(row[0]) < -0.02) rebound = true;
    }
    assert.ok(rebound);
    assert.equal(draw(state).size, 0);
  }
});

test("reduced motion and a new walk have no lingering bends", () => {
  const state = start();
  assert.ok(enter(state, 60).size);
  assert.equal(draw(start()).size, 0);
  assert.equal(enter({ ...start(), calm: true }, 60).size, 0);
});

test("parting leaves the plant table alone and the fruit can still be picked once", () => {
  const before = cards.data.array.slice();
  const bent = enter(start(), 60);
  assert.deepEqual(cards.data.array, before);
  const id = row[0], hit = [{ id, part: 1 }];
  assert.ok(bent.has(id) && cards.inReach(id));
  assert.equal(press(hit).picked, "cherry");
  assert.equal(press(hit).shaken, true);
});

test("crossing a stem pushes it the other way before the first spring has settled", () => {
  const roam = { x: -0.24, z: -1.3, y: BED.height };
  const plant = { x: 0, z: 0, inside: false, crop: { wide: 0.75 }, seed: 0.5 };
  const order = { distanceSquared: () => roam.x ** 2 + roam.z ** 2 };
  const brush = createBrush([plant], order, () => 1.8);
  let time = 0;
  brush.update({ roam, time }, [0]);
  function walkTo(x, z, frames) {
    const from = { ...roam };
    for (let i = 1; i <= frames; i++) {
      roam.x = from.x + (x - from.x) * i / frames;
      roam.z = from.z + (z - from.z) * i / frames;
      time += 1 / 60;
      brush.update({ roam, time }, [0]);
    }
    const id = new Float32Array([0]);
    brush.bend(id, 1);
    return id[0];
  }
  assert.ok(walkTo(-0.24, -0.67, 20) > 0.1);
  walkTo(0.25, -0.67, 16);
  assert.ok(walkTo(0.25, -0.35, 15) < -0.1);
});
