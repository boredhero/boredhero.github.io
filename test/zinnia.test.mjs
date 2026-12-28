import assert from "node:assert/strict";
import test from "node:test";
import { Cards } from "../assets/js/ascii/cards.js";
import { PLANTS } from "../assets/js/ascii/garden/plan.js";
import { PICK_AT } from "../assets/js/ascii/garden/draw/cards.js";
import { MARIGOLD_PARTS } from "../assets/js/ascii/garden/draw/marigold.js";
import { DISTANCE, PARTS } from "../assets/js/ascii/garden/draw/zinnia.js";

globalThis.location = { search: "?month=6.5" };
const { cards, camera, setDate, press } = await import("../assets/js/ascii/garden/play.js");
const id = PLANTS.findIndex(p => p.name === "zinnia" && p.z > 13 && p.x > 0);
const { x, z, slots } = PLANTS[id];
const view = distance => ({ roam: { x, z: z - distance, yaw: 0, y: 0.89 }, pitch: -0.85 });

test("zinnias keep separate blooms through picking range and retire with the season", () => {
  setDate(new Date(2026, 6, 15));
  assert.equal(cards.close.family, cards.family(id));
  assert.equal(PARTS, 1 + slots.length * (4 + 4 + 1));
  for (const distance of [0.3, 2.5, DISTANCE - 0.01, DISTANCE + 0.01]) {
    const { ids } = cards.update(view(distance));
    assert.ok(ids.includes(id));
    assert.equal(cards.close.group(id) === 0, distance < DISTANCE);
    assert.equal(cards.inReach(id), distance <= 2.5);
    for (const card of ids) {
      if (cards.family(card) === cards.close.family && cards.close.group(card) === 0) assert.equal(PLANTS[card].name, "zinnia");
    }
  }
  setDate(new Date(2026, 0, 15));
  assert.ok(!cards.update(view(0.3)).ids.includes(id));
  setDate(new Date(2026, 6, 15));
});

test("picking the fifth bloom changes only its own harvest time, even across the transition", () => {
  const row = id * cards.data.width * 4 + PICK_AT * 4;
  const picked = () => Array.from(cards.data.array.subarray(row, row + slots.length));
  const near = view(0.9);
  cards.update(near);
  const before = picked();
  assert.equal(press([{ id, part: 5 }]).picked, "zinnia");
  assert.deepEqual(cards.update(near).dirty, [id]);
  assert.deepEqual(picked().slice(0, 4), before.slice(0, 4));
  assert.ok(picked()[4] > before[4]);
  cards.update(view(4));
  cards.update(near);
  assert.equal(press([{ id, part: 5 }]).shaken, true);
  assert.equal(press([{ id, part: 4 }]).picked, "zinnia");
});

test("one ID per plant serves the close and reflected draws, with ordinary shadow casters", () => {
  const state = { roam: { x: -3.8, z: 3.2, yaw: 0, y: 0.89 }, pitch: -0.85 }, eye = camera(state);
  const visible = cards.update(state).ids;
  const idsOf = name => Array.from(visible).filter(i => {
    const p = PLANTS[i];
    return p?.name === name && Math.hypot(p.x - state.roam.x, p.z - state.roam.z) < DISTANCE;
  });
  const nearby = idsOf("zinnia"), marigolds = idsOf("marigold");
  assert.ok(nearby.length > 1 && marigolds.length > 1);
  let divisor = 1, offset, uploaded;
  const draws = [];
  const gl = {
    vertexAttribPointer(index, size, type, normalized, stride, bytes) { offset = bytes / 4; },
    vertexAttribDivisor(index, value) { divisor = value; },
    bufferSubData(target, start, ids, from, count) { uploaded = Array.from(ids.subarray(from, from + count)); },
    drawArraysInstanced(mode, first, count, instances) {
      assert.equal(count, 4);
      draws.push({ first, divisor, ids: uploaded.slice(offset, offset + instances / divisor) });
    },
    uniform1f() {}, uniform2f() {}, uniform3f() {}, uniform4f() {},
  };
  const renderer = { gl, cell: [4, 8], center: [0, 0], setUniforms() {} };
  const pass = {
    renderer, scene: { cards }, batches: Array.from({ length: cards.families }, () => []),
    ids: new Float32Array(cards.data.height + 1), useFamily: () => ({ at: {} }),
  };
  for (const capture of [eye, { ...eye, flip: 1 }, { ...eye, bounds: [-9, -15, 18, 68] }]) {
    draws.length = 0;
    Cards.prototype.drawBatches.call(pass, visible, state, capture, {});
    assert.deepEqual(draws.flatMap(d => d.ids).sort(), Array.from(visible).sort());
    assert.equal(divisor, 1);
    assert.deepEqual(draws.filter(d => d.first !== 0), capture.bounds ? [] : [
      { first: 4, divisor: PARTS, ids: nearby },
      { first: 4, divisor: MARIGOLD_PARTS, ids: marigolds },
    ]);
  }
});
