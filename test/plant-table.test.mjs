import assert from "node:assert/strict";
import test from "node:test";
import { PICK_AT } from "../assets/js/ascii/garden/draw/cards.js";
import { PLANTS } from "../assets/js/ascii/garden/plan.js";

test("plant rows retain geometry and individual harvest times through season changes and regrowth", async (t) => {
  const id = PLANTS.findIndex((p) => p.inside && !p.crop.whole && !p.crop.trails && p.slots.length > 1);
  assert.ok(id >= 0);
  let now = 100;
  const date = Date.now();
  t.mock.method(Date, "now", () => date);
  t.mock.method(performance, "now", () => now * 1000);
  globalThis.location = { search: "?month=6.45" };
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: (name) => name.endsWith(`:${id % 32}`) ? JSON.stringify([id, 0, date - 30000]) : null,
    setItem() {},
  } });
  t.after(() => { delete globalThis.location; delete globalThis.localStorage; });
  const { cards, setDate, press } = await import("../assets/js/ascii/garden/play.js");
  const { array, width, height } = cards.data;
  const view = { scroll: 0, time: 0, pointer: [0, 0], turn: 0, pitch: 0 };
  const row = id * width * 4, first = row + PICK_AT * 4;
  setDate(new Date(2026, 6, 15));
  const before = array.slice();
  assert.equal(array[first], 70);
  assert.equal(array[first + 1], -1e4);
  const initial = cards.update(view).shadowRevision;
  assert.equal(press([{ id, part: 1 }]).shaken, true);
  assert.equal(cards.update(view).shadowRevision, initial);
  assert.equal(press([{ id, part: 2 }]).picked, PLANTS[id].name);
  const picked = cards.update(view);
  assert.deepEqual(picked.dirty, [id]);
  assert.equal(picked.shadowRevision, initial + 1);
  assert.equal(array[first + 1], now);

  const summer = cards.casters().slice();
  setDate(new Date(2026, 0, 15));
  assert.notDeepEqual(cards.casters(), summer);
  assert.equal(cards.update(view).dirty.length, height);
  setDate(new Date(2026, 6, 15));
  assert.deepEqual(cards.casters(), summer);
  // Only the shake time and the newly picked fruit differ from the original summer.
  before[row + 18] = now;
  before[first + 1] = now;
  assert.deepEqual(array, before);
  assert.equal(press([{ id, part: 2 }]).shaken, true);
  now += cards.regrow;
  assert.equal(press([{ id, part: 2 }]).picked, PLANTS[id].name);
  assert.equal(array[first], 70);
  assert.equal(array[first + 1], now);
});

test("a rabbit bothered too often holds a grudge, and forgives", async (t) => {
  let now = 500;
  t.mock.method(performance, "now", () => now * 1000);
  globalThis.location = { search: "?holiday=easter" };
  t.after(() => { delete globalThis.location; });
  const { decorations } = await import("../assets/js/ascii/garden/holidays.js");
  const { cards, press } = await import("../assets/js/ascii/garden/play.js");
  const id = PLANTS.length + decorations.findIndex((d) => d.name === "bunny");
  const until = () => cards.data.array[id * cards.data.width * 4 + 13];
  assert.equal(until(), 0);
  for (let i = 0; i < 5; i++) { press([{ id, part: 0 }]); now += 1; }
  assert.equal(until(), 0); // still patient
  press([{ id, part: 0 }]);
  assert.ok(until() > now);
  const killer = () => cards.data.array[id * cards.data.width * 4 + 14];
  assert.equal(killer(), 0);
  for (let i = 0; i < 6; i++) press([{ id, part: 0 }]);
  assert.ok(killer() > now); // now you've done it
  assert.equal(press([{ id, part: 0 }]).counted, undefined); // no counting until you've seen it
  now += 2;
  assert.deepEqual([1, 2, 3].map(() => press([{ id, part: 0 }]).counted), ["One!", "Two!", "Five!"]);
  assert.equal(cards.data.array[id * cards.data.width * 4 + 12], now); // thrown
  now += 3;
  for (let i = 0; i < 20; i++) assert.equal(press([{ id, part: 0 }]).counted, undefined); // nobody there
  assert.ok(killer() < now);
  now += 60;
  assert.ok(until() < now); // over it
  const last = until();
  for (let i = 0; i < 8; i++) { press([{ id, part: 0 }]); now += 4; } // a pat now and then is fine
  assert.equal(until(), last);
});
