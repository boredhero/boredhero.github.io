import assert from "node:assert/strict";
import test from "node:test";

globalThis.location ??= { search: "" };
const { Snowpack } = await import("../assets/js/ascii/garden/snow.js");
const date = new Date(2027, 0, 3), tomorrow = new Date(2027, 0, 4);
const heavy = { snow: 1, rain: 0 }, clear = { snow: 0, rain: 0 }, rain = { snow: 0, rain: 1 };

test("fresh cover grows with snowfall and elapsed time, pauses, and thaws faster in rain", () => {
  for (const fps of [15, 60, 120]) {
    const pack = new Snowpack();
    const run = (seconds, air) => {
      for (let i = 0; i < seconds * fps; i++) pack.update(date, { date, step: 1 / fps }, air);
      return pack.depth;
    };
    assert.ok(Math.abs(run(12, { snow: 0.5, rain: 0 }) - 0.5) < 1e-9);
    assert.equal(run(15, heavy), 1);
    assert.equal(pack.update(date, { date, step: 0 }, rain), 1);
    assert.ok(run(5, clear) > 0.95 && pack.depth < 1);
    assert.ok(run(5, rain) < 0.6);
    assert.equal(run(20, rain), 0);
    run(10, heavy);
    assert.equal(pack.update(tomorrow, { date: tomorrow }, clear), 0);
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
  for (let i = 0; i < 60 * 30; i++) pack.update(date, { step: 1 / 60 }, heavy);
  assert.equal(writes, 3);
  assert.equal(new Snowpack().update(date, {}, clear), 1);
  assert.equal(new Snowpack().update(tomorrow, {}, clear), 0);
  assert.equal(pack.update(date, { date }, clear), 0);
  pack.update(date, { step: 8, date }, heavy);
  assert.equal(writes, 3);
  now += 30 * 60 * 1000;
  assert.equal(pack.update(date, {}, clear), 0.5);
  pack.update(date, { step: 10 }, rain);
  assert.equal(saved, null);
  saved = "{";
  assert.equal(new Snowpack().update(date, {}, clear), 0);
});

test("the garden still collects snow when storage is blocked", (t) => {
  storage(t, { get() { throw Error("blocked"); } });
  assert.equal(new Snowpack().update(date, { step: 6 }, heavy), 0.5);
});
