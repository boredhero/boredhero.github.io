import assert from "node:assert/strict";
import test from "node:test";

globalThis.location ??= { search: "" };
const { meteor } = await import("../assets/js/ascii/garden/meteors.js");
const { default: garden } = await import("../assets/js/ascii/scenes/garden.js");
const clear = { cover: 0, fog: 0 };
const summer = new Date(2026, 6, 15);

function watch(date) {
  const events = [];
  let end = -Infinity;
  for (let t = 0; t < 3600; t += 0.25) {
    const [x, z, age, shower] = meteor(date, t, 1, clear);
    if (!age) continue;
    assert.ok(Math.abs(Math.hypot(x, z) - 1) < 1e-8);
    if (age <= 0.25) {
      assert.ok(t - end >= 20, "a long stretch of quiet sky between events");
      events.push({ x, z, shower, start: t - age });
    }
    const event = events.at(-1);
    assert.equal(event.x, x);
    assert.equal(event.z, z);
    assert.ok(Math.abs(t - age - event.start) < 1e-8);
    assert.ok(age < (shower ? 3 : 2));
    end = t;
  }
  return events;
}

test("a clear summer night has occasional single meteors all around the garden", () => {
  const events = watch(summer);
  assert.ok(events.length > 0 && events.length <= 60);
  assert.ok(events.every(({ shower }) => !shower));
  assert.equal(new Set(events.map(({ x, z }) => [Math.sign(x), Math.sign(z)].join())).size, 4);
});

test("both annual peaks have showers interspersed with single meteors", () => {
  for (const date of [new Date(2026, 7, 12), new Date(2026, 11, 13)]) {
    const events = watch(date);
    assert.ok(events.some(({ shower }) => shower));
    assert.ok(events.some(({ shower }) => !shower));
  }
});

test("a paused meteor holds its bearing as the visitor turns, and vanishes under cloud, fog, daylight or reduced motion", () => {
  const time = watch(summer)[0].start + 0.7;
  garden.play.setDate(summer);
  const state = { hour: 23, time, step: 0, halfWidth: 1, sky: [0, 0, 0, 1] };
  const at = (kind, changes = {}, direction = 1) => {
    garden.play.weather.choose({ kind, strength: 0.5, wind: 0.25 });
    return garden.uniforms({ ...state, ...changes }, { eye: [0, 1.4, 2], target: [0, 1, 2 + direction] }).uMeteor;
  };
  const paused = at("clear");
  assert.ok(paused[2] > 0);
  assert.deepEqual(at("clear", {}, -1), paused);
  for (const kind of ["cloudy", "rain", "storm", "snow", "fog"]) assert.equal(at(kind)[2], 0, kind);
  assert.equal(at("clear", { hour: 15 })[2], 0);
  assert.equal(at("clear", { calm: true })[2], 0);
  assert.deepEqual(at("clear"), paused);
});
