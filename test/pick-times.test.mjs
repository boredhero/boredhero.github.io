import assert from "node:assert/strict";
import test from "node:test";
import { pickTimes } from "../assets/js/ascii/garden/pick-times.js";

const now = 1_800_000_000_000;
function browser(t) {
  const writes = [];
  const make = () => {
    const values = new Map();
    return { values, getItem: (name) => values.get(name) ?? null, setItem(name, value) { writes.push(name); values.set(name, value); } };
  };
  const give = (name, descriptor) => Object.defineProperty(globalThis, name, { configurable: true, ...descriptor });
  for (const name of ["localStorage", "sessionStorage"]) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    t.after(() => { if (previous) Object.defineProperty(globalThis, name, previous); else delete globalThis[name]; });
  }
  const storage = make();
  give("localStorage", { value: storage });
  give("sessionStorage", { value: make() });
  let time = now;
  t.mock.method(Date, "now", () => time);
  const load = () => {
    const plants = [
      { crop: { small: 120 }, slots: [], picked: [] },
      { crop: { whole: true }, slots: [1, 2], picked: [] },
      { crop: { holiday: true }, slots: [], picked: [] },
    ];
    const history = pickTimes(plants, 1800);
    history.restore(100);
    return { ...history, picked: plants.map((p) => p.picked) };
  };
  const visit = () => { give("sessionStorage", { value: make() }); return load(); }; // a new tab, or the app opened again
  return { storage, values: storage.values, writes, give, load, visit, advance: (ms) => { time += ms; } };
}

test("one write per pick, and what was picked survives closing the garden", (t) => {
  const { values, writes, visit, advance } = browser(t);
  const first = visit();
  writes.length = 0;
  for (let i = 0; i < 120; i++) first.remember(0, i);
  first.remember(1, 0);
  first.remember(2, 0);
  assert.equal(values.size, 32);
  assert.equal(writes.length, 122);
  const before = new Map(values);
  advance(2000);
  first.remember(0, 119);
  assert.equal([...values].filter(([k, v]) => v !== before.get(k)).length, 1);
  assert.deepEqual(visit().picked, [[...Array(119).fill(98), 100], [98], [98]]);
  advance(1800 * 1000);
  assert.deepEqual(visit().picked[1], []); // grown back
});

test("little ones keep ripening across reloads and start over at the next visit", (t) => {
  const { load, visit, advance } = browser(t);
  assert.equal(visit().started, now);
  advance(5000);
  assert.equal(load().started, now);
  assert.equal(visit().started, now + 5000);
});

test("two open tabs keep each other's picks", (t) => {
  const { visit } = browser(t);
  const one = visit(), two = visit();
  one.remember(0, 1);
  two.remember(1, 0); // the same group
  assert.deepEqual(visit().picked, [[, 100], [100], []]);
});

test("malformed, expired and misplaced records cannot hide another valid pick", (t) => {
  const { values, load, advance } = browser(t);
  values.set("picked-3:0", "{");
  values.set("picked-3:1", JSON.stringify([1, 0, now, 0, 2, now, 0, 129, now, 0, 1, now + 3600000, 999, 1, now, 0]));
  values.set("picked-3:2", JSON.stringify([2, 0, now - 1800000, 0, 2, now - 1800001]));
  values.set("picked-3:3", '{"0.3":1}');
  assert.deepEqual(load().picked, [[], [100], [-1700]]);
  advance(1);
  assert.deepEqual(load().picked, [[], [99.999], []]);
});

test("the garden still plays when storage is full or blocked", (t) => {
  const { storage, give, visit, load } = browser(t);
  const full = visit();
  storage.setItem = () => { throw new Error("full"); };
  full.remember(1, 0);
  for (const name of ["localStorage", "sessionStorage"]) { delete globalThis[name]; give(name, { get() { throw new Error("blocked"); } }); }
  const fresh = load();
  assert.equal(fresh.started, now);
  fresh.remember(1, 0);
  assert.deepEqual(fresh.picked, [[], [], []]);
});
