import assert from "node:assert/strict";
import test from "node:test";
import { Cards, cardShaders } from "../assets/js/ascii/cards.js";
import { FENCE } from "../assets/js/ascii/garden/plan.js";

globalThis.location = { search: "" };
const { fenceBirds } = await import("../assets/js/ascii/garden/birds.js");
const { air } = await import("../assets/js/ascii/garden/weather.js");
const { FOCAL } = await import("../assets/js/ascii/garden/play.js");

function look(birds, time, x = 7.28, z = 6.25, options = {}) {
  const side = Math.sign(x);
  birds.update({ time, sky: [0, 1, 0, 0], halfWidth: FOCAL, ...options },
    { eye: [x, 1.42, z], target: [x + side, 1.12, z] });
  return Array.from({ length: birds.count }, (_, i) => Array.from(birds.poses.slice(i * 8, i * 8 + 8)));
}

test("a pair crouch on approach, fly apart and land on free pickets", () => {
  const birds = fenceBirds(FOCAL);
  const before = look(birds, 0);
  assert.deepEqual(before.map(b => b[4]), [0, 1]);
  assert.deepEqual(look(birds, 0, 7.65), before); // walking while paused
  const crouch = look(birds, 0.1, 7.65);
  assert.ok(crouch.every(b => b[0] !== b[1] && !b[3]));
  assert.ok(look(birds, 0.18, 7.65).every(b => b[6] > 0.9));
  const flight = look(birds, 0.45, 7.65);
  assert.equal(flight.length, 2);
  assert.ok(flight.every(b => b[3] > 0 && b[3] < 1));
  assert.deepEqual(look(birds, 0.45, 7.65), flight);
  assert.ok(flight[0][1] > flight[0][0] && flight[1][1] < flight[1][0]);
  // Halfway through the landing dip the folded wings already use a resting pose.
  const dip = look(birds, 1.483, 4);
  assert.deepEqual(dip.map(b => b[0]), flight.map(b => b[1]));
  assert.ok(dip.every(b => b[0] === b[1] && b[6] > 0.55));
  const landed = look(birds, 2, 4);
  assert.deepEqual(landed.map(b => b[0]), flight.map(b => b[1]));
  assert.ok(landed.every(b => b[0] === b[1] && !b[3] && !b[6]));
});

test("repeated approaches keep landing sites inside the fence and apart", () => {
  const birds = fenceBirds(FOCAL);
  let time = 0;
  for (const side of [1, -1]) {
    const positions = () => {
      const all = new Map();
      for (let z = FENCE.from; z < FENCE.to + 10; z += 9) {
        for (const b of look(birds, time, side * 3, z)) if (b[2] === side) all.set(b[0], b);
      }
      assert.equal(all.size, 6);
      return [...all.values()];
    };
    for (let n = 0; n < 50; n++) {
      const here = positions()[n % 6][0];
      time += 0.1;
      look(birds, time, side * 7.7, (here + 0.5) * 0.24);
      time += 2;
      const sites = positions().map(b => b[0]).sort((a, b) => a - b);
      assert.ok(!sites.includes(here));
      for (const [i, perch] of sites.entries()) {
        assert.ok((perch + 0.5) * 0.24 > FENCE.from && (perch + 0.5) * 0.24 < FENCE.to);
        if (i) assert.ok(perch - sites[i - 1] >= 3);
      }
    }
  }
});

test("reduced motion keeps the birds still, night and bad weather clear the fence", () => {
  const birds = fenceBirds(FOCAL);
  const still = t => look(birds, t, 7.65, 6.25, { calm: true });
  assert.deepEqual(still(10), still(40));
  assert.equal(look(birds, 41, 7, 6, { sky: [0, 0, 0, 1] }).length, 0);
  for (const kind of ["snow", "rain", "storm"]) {
    air[kind] = 0.7;
    assert.equal(look(birds, 43).length, 0);
    air[kind] = 0;
  }
  assert.equal(look(birds, 44).length, 2);
});

test("wildlife draws once per visible pass, without a pick ID or a sun map draw", () => {
  const birds = fenceBirds(FOCAL);
  const scene = { cards: { families: 1, wildlife: [birds] } };
  const [fragment, vertex] = cardShaders(scene, 1);
  assert.match(fragment, /outWho = vec4\(0\)/);
  assert.match(vertex, /vId = gl_InstanceID/);
  const draws = [];
  const gl = {
    bufferSubData() {}, uniform1f() {}, uniform2f() {}, uniform3f() {}, uniform4f() {},
    uniform4fv(_, data) { assert.equal(data, birds.poses); },
    drawArraysInstanced(_, first, vertices, count) { draws.push([first, vertices, count]); },
  };
  const batch = { scene, renderer: { gl, cell: [4, 8], center: [0, 0], setUniforms() {} },
    ids: new Float32Array(1), batches: [[]],
    useFamily(i) { assert.equal(i, 1); return { at: {} }; } };
  const draw = options => Cards.prototype.drawBatches.call(batch, [], {}, { eye: [], target: [], ...options }, {});
  draw();
  look(birds, 0);
  draw();
  draw({ flip: 1 });
  draw({ bounds: [0, 0, 10, 10] });
  assert.deepEqual(draws, [[0, 4, 2], [0, 4, 2]]);
});
