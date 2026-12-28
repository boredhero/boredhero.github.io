import assert from "node:assert/strict";
import test from "node:test";

globalThis.location ??= { search: "" };
const { Snowpack } = await import("../assets/js/ascii/garden/snow.js");
const date = new Date(2027, 0, 3), tomorrow = new Date(2027, 0, 4);
const heavy = { snow: 1, rain: 0 }, clear = { snow: 0, rain: 0 }, rain = { snow: 0, rain: 1 };

function update(pack, date, state, air) {
  pack.select(date, state.date);
  return pack.update(state, air);
}

test("fresh cover grows with snowfall and elapsed time, pauses, and thaws faster in rain", () => {
  for (const fps of [15, 60, 120]) {
    const pack = new Snowpack();
    const run = (seconds, air) => {
      for (let i = 0; i < seconds * fps; i++) update(pack, date, { date, step: 1 / fps }, air);
      return pack.depth;
    };
    assert.ok(Math.abs(run(12, { snow: 0.5, rain: 0 }) - 0.5) < 1e-9);
    assert.equal(run(15, heavy), 1);
    assert.equal(update(pack, date, { date, step: 0 }, rain), 1);
    assert.ok(run(5, clear) > 0.95 && pack.depth < 1);
    assert.ok(run(5, rain) < 0.6);
    assert.equal(run(20, rain), 0);
    run(10, heavy);
    assert.equal(update(pack, tomorrow, { date: tomorrow }, clear), 0);
  }
});

function storage(t, descriptor) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  });
  Object.defineProperty(globalThis, "localStorage", { configurable: true, ...descriptor });
}

test("today remembers just one recent cover, without saving every frame or saving previews", (t) => {
  let now = Date.now(), saved, writes = 0;
  t.mock.method(Date, "now", () => now);
  storage(t, { value: {
    getItem: () => saved,
    setItem(key, text) { writes++; saved = text; },
    removeItem() { saved = null; },
  } });
  const pack = new Snowpack();
  for (let i = 0; i < 60 * 30; i++) update(pack, date, { step: 1 / 60 }, heavy);
  assert.equal(writes, 3);
  assert.equal(update(new Snowpack(), date, {}, clear), 1);
  assert.equal(update(new Snowpack(), tomorrow, {}, clear), 0);
  assert.equal(update(pack, date, { date }, clear), 0);
  update(pack, date, { step: 8, date }, heavy);
  assert.equal(writes, 3);
  now += 30 * 60 * 1000;
  assert.equal(update(new Snowpack(), date, {}, clear), 0.5);
  assert.equal(update(pack, date, {}, clear), 1);
  update(pack, date, { step: 15 }, rain);
  assert.equal(saved, null);
  saved = "{";
  assert.equal(update(new Snowpack(), date, {}, clear), 0);
});

test("the garden still collects snow when storage is blocked", (t) => {
  storage(t, { get() { throw Error("blocked"); } });
  assert.equal(update(new Snowpack(), date, { step: 6 }, heavy), 0.5);
});

test("today keeps unsaved snowfall and thaw across calendar previews, even with blocked storage", (t) => {
  storage(t, { get() { throw Error("blocked"); } });
  const pack = new Snowpack();
  for (const air of [heavy, rain]) {
    const before = update(pack, date, { step: 4 }, air);
    assert.ok(before > 0 && before < 1);
    update(pack, tomorrow, { date: tomorrow, step: 12 }, heavy);
    assert.equal(update(pack, date, {}, clear), before);
  }
});

test("a paused animation clock freezes snowfall and thaw during roaming", () => {
  const pack = new Snowpack();
  const frame = { date, step: 0.1, time: 40 };
  const before = update(pack, date, frame, heavy);
  assert.equal(update(pack, date, frame, heavy), before);
  assert.equal(update(pack, date, frame, rain), before);
  assert.ok(update(pack, date, { ...frame, time: 40.1 }, heavy) > before);
});

test("calendar changes leave the previous forecast behind and keep chosen weather", async () => {
  const { default: garden } = await import("../assets/js/ascii/scenes/garden.js");
  const state = { hour: 12, sky: [0, 1, 0, 0], step: 0, time: 40, pointer: [0, 0], halfWidth: 1.7 };
  const view = { eye: [0, 1.42, 0], target: [0, 1.42, 6] };
  const frame = () => { state.time += state.step; return garden.uniforms(state, view).uPack[0]; };
  const select = (d) => { garden.play.setDate(d); state.date = d; };
  select(new Date(2027, 11, 25));
  frame();
  state.step = 0.1;
  assert.ok(frame() > 0);
  select(new Date(2027, 6, 4));
  for (let i = 0; i < 100; i++) assert.equal(frame(), 0);
  garden.play.weather.choose({ kind: "snow", strength: 1, wind: 0.2 });
  select(new Date(2027, 6, 5));
  assert.ok(frame() > 0);
  garden.play.weather.choose(null);
});
