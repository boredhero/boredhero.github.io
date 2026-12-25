import assert from "node:assert/strict";
import test from "node:test";
globalThis.location ??= { search: "" };
const { KINDS, SPELL, air, choose, describe, forecast, update } = await import("../assets/js/ascii/garden/weather.js");

const year = Array.from({ length: 365 * 3 }, (_, i) => new Date(2027, 0, 1 + i));
const spells = year.flatMap((date) => Array.from({ length: 24 / SPELL }, (_, i) => ({ date, hour: i * SPELL, ...forecast(date, i * SPELL) })));

test("the forecast is the same every time, and always in range", () => {
  for (const { date, hour, kind, strength, wind } of spells) {
    assert.deepEqual(forecast(new Date(date), hour + 1), { kind, strength, wind });
    assert.ok(KINDS.includes(kind) && strength > 0 && strength <= 1 && wind > 0 && wind <= 1);
  }
});
test("it only snows in the cold months and only thunders in the warm ones", () => {
  const months = (kind) => new Set(spells.filter((s) => s.kind === kind).map((s) => s.date.getMonth()));
  for (const month of [4, 5, 6, 7, 8, 9]) assert.ok(!months("snow").has(month));
  for (const month of [0, 1, 11]) assert.ok(!months("storm").has(month) && months("snow").has(month));
});
test("every kind comes round, and it is clear more than anything else", () => {
  const count = (kind) => spells.filter((s) => s.kind === kind).length;
  for (const kind of KINDS) assert.ok(count(kind) > 60, kind);
  for (const kind of KINDS.slice(1)) assert.ok(count("clear") > count(kind), kind);
});
test("it snows at Christmas and stays clear for the fireworks", () => {
  for (const y of [2026, 2027, 2028]) for (let h = 0; h < 24; h += 3) {
    assert.equal(forecast(new Date(y, 11, 25), h).kind, "snow");
    assert.equal(forecast(new Date(y, 6, 4), h).kind, "clear");
  }
});
const frame = (extra) => update({ step: 1 / 60, date: new Date(2027, 6, 10), hour: 13, ...extra });
test("a still picture shows the weather at once, a moving one eases into it", () => {
  choose({ kind: "clear", strength: 0.5, wind: 0.2 }); update({ date: new Date(2027, 6, 10), hour: 13 });
  assert.equal(air.rain, 0);
  choose({ kind: "rain", strength: 1, wind: 0.2 }); frame();
  assert.ok(air.rain > 0 && air.rain < 0.2);
  update({ date: new Date(2027, 6, 10), hour: 13 });
  assert.equal(air.rain, 1);
});
test("lightning never flashes more than three times in a second, nor at all when asked for less motion", () => {
  choose({ kind: "storm", strength: 1, wind: 0.6 });
  const rises = [];
  let before = 0;
  for (let i = 0; i < 60 * 240; i++) { const { flash } = frame(); if (flash > before + 0.05) rises.push(i / 60); before = flash; }
  assert.ok(rises.length > 20);
  for (const at of rises) assert.ok(rises.filter((t) => t >= at && t < at + 1).length <= 3);
  for (let i = 0; i < 60 * 60; i++) assert.equal(frame({ calm: true }).flash, 0);
  choose(null);
});
test("the words fit the weather", () => {
  assert.equal(describe({ kind: "snow", strength: 1, wind: 0.9 }).name, "Blizzard");
  assert.equal(describe({ kind: "rain", strength: 0.1, wind: 0 }).name, "Drizzle");
  assert.equal(describe({ kind: "clear", strength: 1, wind: 0 }).strength, "None");
});

test("strikes share one light, so a storm draws its shadows once", async () => {
  const { stormLight } = await import("../assets/js/ascii/garden/storm.js");
  const sun = [0.2, 1, 0.5, 0.7], moon = [0, 1, 0, 0.4], storm = { cover: 1, bolt: [0.3, 4] };
  const [a, b] = [0.9, 0.3].map((flash) => stormLight({ ...storm, flash }, sun, moon).uDirectSun);
  assert.deepEqual(a.slice(0, 3), b.slice(0, 3));
  assert.ok(a[3] > b[3]);
  assert.equal(stormLight({ ...storm, flash: 0 }, sun, moon).uDirectSun[3], 0); // so nothing else redraws them
  assert.equal(stormLight({ cover: 0, flash: 0 }, sun, moon).uDirectSun[3], 0.7);
});
