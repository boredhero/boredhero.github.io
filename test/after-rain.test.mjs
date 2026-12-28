import assert from "node:assert/strict";
import test from "node:test";

globalThis.location ??= { search: "" };
const { air, choose, update } = await import("../assets/js/ascii/garden/weather.js");
const { DRIP, vineDrips } = await import("../assets/js/ascii/garden/drips.js");
const { default: garden } = await import("../assets/js/ascii/scenes/garden.js");

const date = new Date(2026, 7, 20);
const set = (kind) => choose({ kind, wind: 0.18, strength: 0.8 });
const frame = (time, step = 0, extras = {}) => update({ date, time, step, day: 1, hour: 15.5, ...extras });
function clearing() {
  set("rain");
  frame(0, 0, { reset: true });
  set("clear");
}

test("rain stops before the sun returns, then the path dries faster in daylight", () => {
  for (const hz of [15, 60, 120]) {
    clearing();
    for (let i = 1; i <= 2 * hz; i++) frame(i / hz, 1 / hz);
    assert.ok(air.rain < 0.02 && air.cover > 0.4);
    assert.ok(air.wet > 0.85 && air.afterRain > 0.7);
    for (let i = 2 * hz + 1; i <= 15 * hz; i++) frame(i / hz, 1 / hz);
    assert.equal(air.wet, 0);
    assert.equal(air.afterRain, 0);
  }
  clearing();
  for (let i = 1; i <= 900; i++) frame(i / 60, 1 / 60, { day: 0 });
  assert.ok(air.wet > 0.45);
  frame(16, 0, { reset: true });
  assert.equal(air.wet, 0);
  assert.equal(air.afterRain, 0);
});

test("a paused camera can move without drying the path or blocking new weather", () => {
  for (const frames of [24, 150]) {
    clearing();
    for (let i = 1; i <= frames; i++) frame(i / 60, 1 / 60);
    const previous = structuredClone(air);
    for (const step of [0, 1 / 60, 0.1]) frame(frames / 60, step);
    assert.deepEqual(air, previous);
    set("fog");
    frame(frames / 60, 1 / 60, { calm: true });
    assert.ok(air.fog > 0.6);
    assert.equal(air.rain, 0);
    assert.equal(air.flash, 0);
    set("snow");
    frame(frames / 60);
    assert.equal(air.afterRain, 0);
  }
});

test("visible pumpkin tips supply bounded drips after rain and release them in world space", () => {
  garden.play.setDate(date);
  const state = { date, hour: 15.5, sky: [0, 1, 0, 0], halfWidth: 1.95, pointer: [0, 0], pointerOn: 0,
    roam: { x: 0.38, z: 33.17, y: 0, yaw: 0.24, vy: null }, pitch: -0.25, step: 0, time: 40 };
  function draw() {
    const view = garden.camera(state);
    garden.uniforms(state, view);
    garden.cards.update(state);
    return garden.falling.now(state, view, { name: "high" }).find(batch => batch.uniforms.uKind[0] === DRIP);
  }
  set("rain");
  assert.equal(draw(), undefined);
  set("clear");
  state.step = 1 / 60;
  let batch;
  for (let i = 1; i <= 132; i++) {
    state.time = 40 + i / 60;
    batch = draw();
  }
  assert.ok(batch.count > 0 && batch.count <= 24);
  const drops = batch.arrays.uLoose.slice();
  assert.equal(drops.length, batch.count * 4);
  assert.ok(drops.every(Number.isFinite));
  const falling = [];
  for (let i = 0; i < drops.length; i += 4) if (drops[i + 3] > 0) falling.push(i);
  assert.ok(falling.length);
  state.roam.x += 0.12;
  state.time += state.step;
  const moved = draw().arrays.uLoose;
  for (const i of falling) {
    const match = moved.findIndex((x, j) => j % 4 === 0 && x === drops[i] && moved[j + 1] === drops[i + 1]);
    assert.ok(match >= 0 && moved[match + 2] < drops[i + 2]);
  }
  state.calm = true;
  assert.equal(draw(), undefined);
  assert.ok(air.wet > 0);
  state.calm = false;
  state.roam.z = 20;
  assert.equal(draw(), undefined);
});

test("dry frames skip all plant work, and sheltered plants never drip", () => {
  const order = { distanceSquared: () => assert.fail("scanned on a dry frame") };
  const state = { time: 0 }, drops = vineDrips([{ inside: true }], order);
  assert.equal(drops(state, [0], 0), undefined);
  assert.equal(drops({ ...state, calm: true }, [0], 1), undefined);
  order.distanceSquared = () => 1;
  assert.equal(drops(state, [0], 1, {}), undefined);
});

test("drips and loose petals share a shader array without overwriting either batch", async (t) => {
  const { LOOSE, clearPetals, scatter } = await import("../assets/js/ascii/garden/petals.js");
  const { LETTERS, shaders } = await import("../assets/js/ascii/garden/falling.js");
  const { POLLINATOR } = await import("../assets/js/ascii/garden/pollinators.js");
  t.after(clearPetals);
  scatter({ shaken: 12, seed: 0.3 }, [1, 0.6, 0.1], [[1, 1, 3, 0.07]]);
  const state = { time: 41, flights: new Float32Array(6), drips: new Float32Array(24 * 4) };
  const draw = () => garden.falling.now(state, {}, { name: "light" });
  draw();
  state.time += 0.6;
  const batches = draw(), byKind = kind => batches.find(b => b.uniforms.uKind[0] === kind);
  assert.equal(byKind(DRIP).count, 24);
  assert.equal(byKind(DRIP).arrays.uLoose, state.drips);
  assert.equal(byKind(LOOSE).arrays.uLoose.length, 80);
  assert.equal(byKind(POLLINATOR).arrays.uFlights, state.flights);
  const shader = shaders[0].split(`if (kind == ${DRIP})`)[1].split("return;")[0];
  const glyphs = [...shader.matchAll(/letter\((\d+),/g)].map(([, i]) => LETTERS[i]);
  assert.deepEqual(glyphs, ["o", ".", "|"]);
});
