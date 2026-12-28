import assert from "node:assert/strict";
import test from "node:test";
import { LIMIT, POLLINATOR, pollinators } from "../assets/js/ascii/garden/pollinators.js";
import { outdoors } from "../assets/js/ascii/garden/crops.js";
import { BED, PLANTS } from "../assets/js/ascii/garden/plan.js";

globalThis.location ??= { search: "" };
const { now } = await import("../assets/js/ascii/garden/falling.js");
const sun = { sky: [0, 1, 0, 0], time: 40 };
const clear = { rain: 0, snow: 0, wind: 0.2, fog: 0 };
const eye = [1.9, 1.42, 15.34], fwd = [0, -1];
const mature = () => ({ size: 1, ripe: 1 });
const zinnias = (p) => Number(p.name === "zinnia");
const visit = (state = {}, weather = {}, ripe = zinnias) =>
  pollinators({ ...sun, ...state }, eye, fwd, { ...clear, ...weather }, mature, ripe);

test("fair daylight and unpicked blooming flowers are both required", () => {
  assert.equal(visit().flights.length, 18);
  assert.equal(visit({ sky: [0, 0, 0, 1] }).flights.length, 0);
  for (const bad of [{ snow: 0.2 }, { rain: 0.2 }, { wind: 0.8 }]) {
    assert.deepEqual(visit({}, bad), { flights: [], butterflies: [] });
  }
  assert.equal(visit({}, {}, () => 0).flights.length, 0);
  const winter = (p) => outdoors(p.crop, 0.5);
  assert.equal(pollinators(sun, eye, fwd, clear, winter, zinnias).flights.length, 0);
});

test("a butterfly rests on a real bloom, flies to another, and shares its position with Percy", () => {
  const plants = new Set();
  const open = (p) => { plants.add(p); return zinnias(p); };
  const stops = new Set(), step = 1 / 60;
  let last;
  for (let i = 0; i < 600; i++) {
    const { flights, butterflies: [point] } = visit({ time: i * step }, {}, open);
    const index = flights.findIndex((v, k) => k % 6 === 3 && v === 2);
    assert.deepEqual(flights.slice(index - 3, index), point);
    if (last) {
      const travel = Math.hypot(...point.map((v, j) => v - last[j]));
      assert.ok(travel < 0.06);
      if (!travel) stops.add(point[1]);
    }
    last = point;
  }
  assert.ok(stops.size > 1);
  for (const y of stops) assert.ok([...plants].some(p => p.slots.some(slot =>
    Math.abs(y - BED.height - slot[1] * p.scale - 0.066) < 1e-6)));
});

test("calm holds both position and wings, and all visitors use one batch", () => {
  const { flights } = visit({ calm: true });
  assert.deepEqual(flights, visit({ calm: true, time: 150 }).flights);
  assert.notDeepEqual(visit().flights, visit({ time: 41 }).flights);
  const batches = now({ ...sun, flights }, { eye }, { name: "high" }, [0, 1, 0, 0], 0);
  const visits = batches.filter(b => b.uniforms.uKind[0] === POLLINATOR);
  assert.equal(visits.length, 1);
  assert.equal(visits[0].count, 3);
  assert.equal(visits[0].arrays.uFlights, flights);
});

test("mixed sunflower and zinnia beds use their own growth stages and stay within the uniform budget", () => {
  const summer = (p) => outdoors(p.crop, 6.8);
  let mixed = false;
  for (let z = -12; z < 48; z++) {
    const { flights } = pollinators(sun, [-5, 1.42, z], [0, 1], clear, summer, (p) => Number(p.z < 0));
    assert.ok(flights.every(Number.isFinite));
    assert.ok(flights.length <= LIMIT * 6);
    const kinds = flights.filter((_, i) => i % 6 === 3);
    if (kinds.includes(2) && kinds.length === 4) mixed = true;
  }
  assert.ok(mixed);
});

test("patches can share a slot order, including equal-height zinnia blooms", () => {
  for (const name of ["marigold", "sunflower", "zinnia"]) {
    const orders = PLANTS.filter(p => p.name === name).map(p =>
      p.slots.map((_, i) => i).sort((a, b) => p.slots[b][1] - p.slots[a][1]));
    for (const order of orders) assert.deepEqual(order, orders[0], name);
  }

  // The first monarch in this patch is at rest. Slots 0 and 4 have the
  // same height, and a harvest or regrowth is visible even on a paused frame.
  const flower = PLANTS.find(p => p.name === "zinnia" && p.z > 13 && p.x > 0);
  const position = slot => {
    const [x, y, z] = flower.slots[slot];
    return [flower.x + x * flower.scale, BED.height + y * flower.scale + 0.066, flower.z + z * flower.scale];
  };
  const picked = new Set();
  const resting = () => visit({ time: 0 }, {}, (p, i) => p === flower && !picked.has(i) ? 1 : 0.65).butterflies;
  for (const slot of [3, 2, 1, 0, 4]) {
    assert.deepEqual(resting(), [position(slot)]);
    picked.add(slot);
  }
  assert.deepEqual(resting(), []);
  picked.delete(3);
  assert.deepEqual(resting(), [position(3)]);
});

test("resting visitors keep the same landing, direction and buzz when the camera turns", () => {
  const state = { ...sun, time: 0 }, ahead = {}, behind = {}, at = [1.9, 1.42, 15.9];
  let checked = 0;
  const ripe = p => { checked++; return 1; };
  const growth = p => ({ size: 1, ripe: zinnias(p) });
  const seen = pollinators({ ...state, nearby: ahead }, at, fwd, clear, growth, ripe);
  // Three launch flowers. Only the two bees need a destination at rest or in flight.
  assert.equal(checked, 5);
  assert.equal(seen.flights[3], 2);
  assert.deepEqual([seen.flights[9], seen.flights[15]], [-1, -1]);
  checked = 0;
  const turned = pollinators({ ...state, nearby: behind }, at, [0, 1], clear, growth, ripe);
  assert.ok(checked < 5);
  assert.ok(turned.flights.length < seen.flights.length);
  assert.deepEqual(turned.butterflies, seen.butterflies);
  assert.ok(ahead.buzz > 0);
  assert.deepEqual(behind, ahead);
});
