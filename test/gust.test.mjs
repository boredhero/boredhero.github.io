import assert from "node:assert/strict";
import test from "node:test";
import { gustTrack } from "../assets/js/ascii/garden/gust.js";

const air = { breeze: [-4, 3], wind: 0.36 };

test("front follows the breeze, stays put when paused and never advances twice for one frame", () => {
  const gust = gustTrack();
  const start = gust({ time: 100 }, air);
  assert.deepEqual(start.slice(0, 2), [-0.8, 0.6]);
  const step = 0.05, next = gust({ time: 100 + step, step }, air);
  assert.ok(next[2] > start[2]);
  const veer = { ...air, breeze: [-1, 0] };
  assert.deepEqual(gust({ time: 100 + step, step }, veer), next);
  assert.deepEqual(gust({ time: 200, step: 0 }, veer), next);
  const resume = gust({ time: 201, step }, veer);
  assert.equal(resume[0], -1);
  assert.ok(resume[2] > next[2] && resume[2] - next[2] < next[2] - start[2]);
});

test("elapsed time sets the phase across different frame rates and many wraps", () => {
  const after = fps => {
    const gust = gustTrack();
    let frame;
    for (let i = 0; i <= 120 * fps; i++) frame = gust({ time: i / fps, step: 1 / fps }, air);
    return frame[2];
  };
  assert.ok(Math.abs(after(30) - after(120)) < 1e-8);
});

test("weather controls the strength and reduced motion suppresses the wave on every preset", async () => {
  globalThis.location ??= { search: "" };
  const { LEVELS } = await import("../assets/js/ascii/quality.js");
  const { default: garden } = await import("../assets/js/ascii/scenes/garden.js");
  const view = { eye: [0, 1.4, 2], target: [0, 1, 8] };
  const state = { time: 12, step: 0, hour: 14, halfWidth: 1, sky: [0, 1, 0, 0], pointer: [0, 0] };
  for (const { extras } of LEVELS) {
    const strength = (wind, calm = false) => {
      garden.play.weather.choose({ kind: "clear", wind, strength: 0 });
      return garden.uniforms({ ...state, extras, calm }, view).uGust[3];
    };
    assert.equal(strength(0), 0);
    assert.ok(strength(0.15) < strength(0.45));
    assert.equal(strength(1), 1);
    assert.equal(strength(1, true), 0);
  }
});
