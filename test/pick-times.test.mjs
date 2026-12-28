import assert from "node:assert/strict";
import test from "node:test";
import { pickTimes } from "../assets/js/ascii/garden/pick-times.js";

const now = 1_800_000_000_000;
function tab(t) {
  const values = new Map(), writes = [];
  const storage = {
    getItem: name => values.get(name) ?? null,
    setItem(name, value) { writes.push(name); values.set(name, value); },
  };
  const previous = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: storage });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "sessionStorage", previous);
    else delete globalThis.sessionStorage;
  });
  let time = now;
  t.mock.method(Date, "now", () => time);
  const reload = () => {
    const plants = [
      { crop: { small: 120 }, slots: [], picked: [] },
      { crop: { whole: true }, slots: [1, 2], picked: [] },
      { crop: { holiday: true }, slots: [], picked: [] },
    ];
    const history = pickTimes(plants, 1800);
    history.restore(100);
    return { ...history, picked: plants.map(p => p.picked) };
  };
  return { values, storage, writes, reload, advance: ms => { time += ms; } };
}

test("one write per pick, with independent slot times and the same tab start across reloads", t => {
  const { values, writes, reload, advance } = tab(t);
  const first = reload();
  assert.equal(values.size, 0);
  advance(1000);
  for (let i = 0; i < 120; i++) first.remember(0, i);
  first.remember(1, 0);
  first.remember(2, 0);
  assert.equal(values.size, 32);
  assert.equal(writes.length, 122);
  const before = new Map(values);
  advance(2000);
  first.remember(0, 119);
  assert.equal([...values].filter(([k, v]) => v !== before.get(k)).length, 1);
  const { picked, started } = reload();
  assert.equal(started, now);
  assert.deepEqual(picked[0], [...Array(119).fill(98), 100]);
  assert.deepEqual(picked[1], [98]);
  assert.deepEqual(picked[2], [98]);
  assert.equal(writes.length, 123);
});

test("newer picks overlay the original save without erasing it, even on quota failure", t => {
  const { values, storage, reload, advance } = tab(t);
  const original = JSON.stringify({ started: now - 500000, "0.1": now - 100000, "1.0": now - 3000 });
  values.set("picked-3", original);
  const saved = reload();
  assert.equal(saved.picked[0][1], 0);
  saved.remember(0, 1);
  storage.setItem = () => { throw new Error("full"); };
  saved.remember(1, 0);
  advance(1000);
  const next = reload();
  assert.equal(next.started, now - 500000);
  assert.equal(next.picked[0][1], 99);
  assert.equal(next.picked[1][0], 96);
  assert.equal(values.get("picked-3"), original);
});

test("malformed, expired and misplaced records cannot hide another valid pick", t => {
  const { values, reload, advance } = tab(t);
  values.set("picked-3", JSON.stringify({ "999.2": now, "1.2": now, "0.25": now + 3600000, "2.0": "bad" }));
  values.set("picked-3:0", "{");
  values.set("picked-3:1", JSON.stringify([now, 1, 0, now, 0, 2, now, 0, 129, now, 0, 0]));
  values.set("picked-3:2", JSON.stringify([now, 2, 0, now - 1800000, 0, 2, now - 1800001]));
  const first = reload();
  assert.deepEqual(first.picked, [[], [100], [-1700]]);
  advance(1);
  assert.deepEqual(reload().picked, [[], [99.999], []]);
  Object.defineProperty(globalThis, "sessionStorage", { get() { throw new Error("blocked"); } });
  const fresh = reload();
  assert.equal(fresh.started, now + 1);
  fresh.remember(1, 0);
  assert.deepEqual(fresh.picked, [[], [], []]);
});

test("a stale group cannot roll back a newer pick from a legacy tab", t => {
  const { values, reload } = tab(t);
  values.set("picked-3", JSON.stringify({ started: now - 9000, "0.0": now }));
  values.set("picked-3:0", JSON.stringify([now - 9000, 0, 0, now - 2000]));
  values.set("picked-3:1", JSON.stringify({ "1.0": now }));
  assert.deepEqual(reload().picked, [[100], [], []]);
});
