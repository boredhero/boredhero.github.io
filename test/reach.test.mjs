import assert from "node:assert/strict";
import test from "node:test";
import { Cards } from "../assets/js/ascii/cards.js";
import { PLANTS } from "../assets/js/ascii/garden/plan.js";
import { decorations } from "../assets/js/ascii/garden/holidays.js";

globalThis.location = { search: "?month=6.5&percyspot=0" };
const { camera, cards, press, setDate, uniforms } = await import("../assets/js/ascii/garden/play.js");
const scene = { cards }, renderer = { cell: [5, 9] };

// Feed the same card IDs a click or asynchronous hover would read from the GPU.
function hits(...ids) {
  const pixels = new Uint8Array(ids.flatMap(id => [id & 255, id >> 8, 1, 255]));
  const area = { x: 2.5, y: 4.5, left: 0, low: 0, reach: 20, w: ids.length, h: 1 };
  return Cards.prototype.sort.call({ scene, renderer }, area, pixels);
}

function view(x, z) {
  const state = { roam: { x, z, yaw: 0, stride: 0 }, sky: [0, 0, 0, 0] };
  uniforms(state, camera(state));
  return cards.update(state).ids;
}

test("picking includes exactly 2.5 metres and ignores farther fruit closer to the pointer", () => {
  const near = PLANTS.findIndex(p => p.inside && p.crop.whole);
  const { x, z } = PLANTS[near];
  const far = PLANTS.findIndex(p => p.inside && p.crop.whole && p.z > z + 1);
  assert.ok(view(x, z - 2.501).includes(near));
  assert.deepEqual(hits(near), []);
  assert.equal(press(hits(near)), undefined);
  const visible = view(x, z - 2.5);
  assert.ok(visible.includes(near) && visible.includes(far));
  const atBoundary = cards.reachAt([x, 1.42, z - 2.5]);
  view(x, z - 4);
  assert.equal(cards.inReach(near), false);
  assert.equal(atBoundary(near), true);
  assert.equal(atBoundary(far), false);
  view(x, z - 2.5);
  const found = hits(far, near);
  assert.deepEqual(found, [{ id: near, part: 1, away: 5 }]);
  assert.equal(press(found).picked, PLANTS[near].name);
});

test("Percy and holiday decorations use the same ground distance", () => {
  setDate(new Date(2026, 11, 25));
  const tree = PLANTS.length + decorations.findIndex(d => d.name === "tree" && d.z > 0);
  const { x, z } = decorations[tree - PLANTS.length];
  for (const [id, left, ahead] of [[tree, x, z], [cards.cat, 0.42, 2.9]]) {
    assert.ok(view(left - 2, ahead - 2).includes(id));
    assert.deepEqual(hits(id), []);
    const before = cards.reachAt([left - 2, 1.42, ahead - 2]);
    assert.ok(view(left - 1, ahead - 2).includes(id));
    assert.equal(hits(id)[0].id, id);
    assert.equal(before(id), false);
  }
});
