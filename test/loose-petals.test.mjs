import assert from "node:assert/strict";
import test from "node:test";
import { BED, BEDS, PLANTS } from "../assets/js/ascii/garden/plan.js";

globalThis.location = { search: "?percyspot=20" }; // among the zinnias
const { cards, press, setDate, uniforms } = await import("../assets/js/ascii/garden/play.js");
const { now } = await import("../assets/js/ascii/garden/falling.js");
const { LOOSE } = await import("../assets/js/ascii/garden/petals.js");
const { air } = await import("../assets/js/ascii/garden/weather.js");
const summer = new Date(2026, 7, 15);
const view = { eye: [0.47, 1.42, 12.92], target: [1.2, 1, 13] };
const id = (name) => PLANTS.findIndex((p) => p.name === name);
const shake = (id) => press([{ id, part: 0 }]);
function petals(time, calm = false) {
  return now({ time, calm }, view, { name: "high" }, [0, 1, 0, 0], 0)
    .find(({ uniforms }) => uniforms.uKind[0] === LOOSE)?.arrays.uLoose;
}

test("only blooming flowers shed petals, and a picked head cannot shed again until it grows back", (t) => {
  let clock = 120;
  t.mock.method(performance, "now", () => clock * 1000);
  const flower = id("sunflower");
  setDate(new Date(2026, 0, 1));
  shake(flower);
  assert.equal(petals(0), undefined);
  setDate(summer);
  shake(id("carrot"));
  assert.equal(petals(1), undefined);
  assert.equal(press([{ id: flower, part: 1 }]).picked, "sunflower");
  assert.ok(petals(2));
  assert.equal(petals(12), undefined);
  clock += 10;
  assert.equal(shake(flower).shaken, true);
  assert.equal(petals(12), undefined);
  clock += cards.regrow;
  shake(flower);
  assert.ok(petals(13));
  setDate(summer);
  assert.equal(petals(13), undefined);
});

test("petals start at the bloom, move on garden time and settle at bed or path height", (t) => {
  t.mock.method(performance, "now", () => 42000);
  setDate(summer);
  const flower = PLANTS.findIndex((p) => p.name === "zinnia" && p.x < 1.4 && p.x > 0);
  const { x, z, slots, scale } = PLANTS[flower], [sx, sy, sz, radius] = slots[0];
  shake(flower);
  const start = petals(10).slice();
  assert.ok(Math.abs(Math.hypot(start[0] - x - sx * scale, start[1] - z - sz * scale) - radius * scale) < 1e-5);
  assert.ok(Math.abs(start[2] - (BED.height + sy * scale + 0.012)) < 1e-5);
  const flying = petals(10.7).slice();
  assert.equal(flying.length, 80);
  assert.ok(flying[2] < start[2]);
  const breeze = air.breeze;
  t.after(() => { air.breeze = breeze; });
  air.breeze = [12, 2];
  assert.deepEqual(petals(10.7), flying); // paused
  const landed = petals(12.7).slice();
  air.breeze = [-8, -1];
  const later = petals(12.9);
  assert.equal(landed.length, 80);
  for (let i = 0; i < landed.length; i += 10) {
    const floor = BEDS.some(([x, z]) => Math.abs(landed[i] - x) < BED.width && Math.abs(landed[i + 1] - z) < BED.length) ? BED.height : 0;
    assert.ok(Math.abs(landed[i + 2] - floor - 0.012) < 1e-5);
    assert.equal(Math.abs(landed[i + 5]), 0);
    assert.deepEqual(later.slice(i, i + 9), landed.slice(i, i + 9)); // only opacity can change
  }
  assert.equal(petals(16), undefined);
});

test("the breeze at release carries the same petals farther downwind", (t) => {
  t.mock.method(performance, "now", () => 11000);
  const breeze = air.breeze;
  t.after(() => { air.breeze = breeze; });
  function fall(speed) {
    setDate(summer);
    air.breeze = [speed, 0];
    shake(id("marigold"));
    petals(0);
    return petals(0.6).slice();
  }
  const still = fall(0), windy = fall(-7);
  for (let i = 0; i < still.length; i += 10) {
    assert.ok(windy[i] < still[i]);
    assert.equal(windy[i + 1], still[i + 1]);
  }
});

test("repeated taps and adjacent plants share one bounded draw, cleared for reduced motion", () => {
  setDate(summer);
  for (let i = 0; i < 60; i++) shake(id("marigold"));
  petals(0);
  assert.equal(petals(0.5).length, 80);
  PLANTS.forEach(({ name }, i) => { if (name === "zinnia") shake(i); });
  petals(1);
  assert.equal(petals(1.5).length, 240);
  assert.equal(petals(1.6, true), undefined);
  assert.equal(petals(1.7), undefined);
});

test("Percy stirs the flowers when he leaves a planted bed", (t) => {
  let clock = 200;
  t.mock.method(performance, "now", () => clock * 1000);
  setDate(summer);
  const state = { step: 0.03, sky: [0, 1, 0, 0] };
  uniforms(state, view);
  assert.equal(petals(0), undefined);
  clock += 45;
  uniforms(state, view);
  assert.ok(petals(1));
});
