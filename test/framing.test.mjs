import assert from "node:assert/strict";
import test from "node:test";
import { Renderer, usualView } from "../assets/js/ascii/renderer.js";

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

test("play starts with 90 degrees along the longer side, and more only on very wide monitors", () => {
  for (const [width, height] of [[1920, 1080], [1920, 940], [1366, 683], [1440, 900], [1180, 820], [820, 1180], [412, 915], [915, 412]]) assert.equal(usualView(width, height), 90);
  assert.equal(usualView(3440, 1440), 95);
  assert.equal(usualView(5120, 1440), 110);
});

test("the field of view fits any shape of screen and leaves the page alone", () => {
  const degrees = (width, height, wanted, open = true) => {
    const renderer = Object.assign(Object.create(Renderer.prototype), { canvas: { width, height }, scene: { play: { focal: 1.95 } }, open });
    renderer.look(wanted);
    return (Math.atan(Math.max(width, height) / 2 / renderer.scale / 1.95) * 360) / Math.PI;
  };
  for (const [width, height] of [[1600, 900], [3440, 1440], [430, 900]]) {
    for (const wanted of [60, 90, 110]) assert.ok(Math.abs(degrees(width, height, wanted) - wanted) < 1e-9);
    assert.equal(degrees(width, height, 60, false), degrees(width, height, 110, false));
  }
});

test("the view follows the screen until one is picked, which is kept", async (t) => {
  const { ViewMenu } = await import("../assets/js/view-menu.js");
  const store = new Map(), seen = [];
  const give = (name, value) => {
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
    t.after(() => { delete globalThis[name]; });
  };
  give("localStorage", { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) });
  let told;
  give("addEventListener", (type, fn) => { if (type === "storage") told = fn; });
  give("innerWidth", 1920);
  give("innerHeight", 1080);
  const row = () => {
    const on = {}, range = { addEventListener: (type, fn) => { on[type] = fn; }, setAttribute() {} };
    const parts = { input: range, output: {}, ".view-track": { style: { setProperty() {} } } };
    return { on, range, menu: new ViewMenu({ querySelector: (name) => parts[name] }, (v) => seen.push(v)) };
  };
  const first = row();
  assert.equal(first.menu.degrees, 90);
  innerWidth = 5120;
  innerHeight = 1440;
  first.menu.follow();
  assert.equal(first.range.value, 110);
  first.range.value = "75";
  first.on.input();
  first.on.change();
  assert.deepEqual(seen, [110, 75]);
  const second = row();
  assert.equal(second.menu.degrees, 75);
  store.set("garden-view", "80");
  told({ key: "garden-view" });
  assert.equal(second.menu.degrees, 80);
  first.on.dblclick();
  assert.equal(store.size, 0);
  assert.equal(row().menu.degrees, 110);
  store.set("garden-view", "wide");
  assert.equal(row().menu.degrees, 110);
});
