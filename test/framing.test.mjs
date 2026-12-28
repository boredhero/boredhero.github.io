import assert from "node:assert/strict";
import test from "node:test";
import { Renderer, VIEW } from "../assets/js/ascii/renderer.js";

const across = (scene, open, width = 1600, height = 900) => {
  const renderer = Object.assign(Object.create(Renderer.prototype), { canvas: { width, height }, scene, open });
  renderer.frame();
  return renderer.center[0] / width;
};

test("the garden is centered while playing, and other views leave room for the text", () => {
  const garden = { play: {} }, skyline = {};
  assert.equal(across(garden, true), 0.5);
  assert.equal(across(garden, false), 0.63);
  assert.equal(across(skyline, true), 0.63);
  assert.equal(across(garden, true, 430, 900), 0.5);
});

test("the field of view is measured across a 16:9 screen and only applies while playing", () => {
  const degrees = (width, height, wanted, open = true) => {
    const renderer = Object.assign(Object.create(Renderer.prototype), { canvas: { width, height }, scene: { play: { focal: 1.95 }, tall: 0.62 }, open });
    renderer.look(wanted);
    return (Math.atan(width / 2 / renderer.scale / 1.95) * 360) / Math.PI;
  };
  for (const wanted of [60, 90, 110]) assert.ok(Math.abs(degrees(1600, 900, wanted) - wanted) < 1e-9);
  assert.ok(degrees(3440, 1440, 90) > 100);
  assert.equal(degrees(1600, 900, 60, false), degrees(1600, 900, 110, false)); // reading
  assert.ok(Math.abs(degrees(430, 900, VIEW.usual) - 44.9) < 0.1); // upright phones keep theirs
  assert.ok(degrees(430, 900, 110) > degrees(430, 900, 60));
});

test("the chosen field of view is kept, and nonsense is ignored", async (t) => {
  const { ViewMenu } = await import("../assets/js/view-menu.js");
  const store = new Map(), seen = [];
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) } });
  t.after(() => { delete globalThis.localStorage; });
  const row = () => {
    const on = {}, range = { addEventListener: (type, fn) => { on[type] = fn; }, setAttribute() {} };
    const parts = { input: range, output: {}, ".view-track": { style: { setProperty() {} } } };
    return { on, range, menu: new ViewMenu({ querySelector: (name) => parts[name] }, (v) => seen.push(v)) };
  };
  const first = row();
  assert.equal(first.menu.degrees, VIEW.usual);
  first.range.value = "75";
  first.on.input();
  first.on.change();
  assert.deepEqual(seen, [75]);
  assert.equal(row().menu.degrees, 75);
  store.set("garden-view", "wide");
  assert.equal(row().menu.degrees, VIEW.usual);
});
