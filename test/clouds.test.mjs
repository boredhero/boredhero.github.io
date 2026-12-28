import assert from "node:assert/strict";
import test from "node:test";
import { cloudTrack } from "../assets/js/ascii/garden/clouds.js";

const clear = { breeze: [-2, 1], cover: 0, flash: 0 };

test("clouds drift downwind without jumping at pause, resume or a wind change", () => {
  const cloud = cloudTrack(), step = 0.05;
  const start = cloud({ time: 10 }, clear);
  const moving = cloud({ time: 10 + step, step }, clear);
  assert.ok(moving[0] < start[0] && moving[1] > start[1]);
  assert.equal(moving[0], -2 * moving[1]);
  const gale = { ...clear, breeze: [-14, -2] };
  assert.deepEqual(cloud({ time: 10 + step, step }, gale), moving);
  assert.deepEqual(cloud({ time: 200, step: 0 }, gale), moving);
  const resumed = cloud({ time: 201, step }, gale);
  assert.ok(resumed[0] < moving[0] && resumed[1] < moving[1]);
  assert.ok(Math.hypot(resumed[0] - moving[0], resumed[1] - moving[1]) <= 1.601 * step);
});

test("the same breeze carries the shade as far on all frame rates", () => {
  const after = fps => {
    const cloud = cloudTrack();
    let f;
    for (let i = 0; i <= fps * 60; i++) f = cloud({ time: i / fps, step: 1 / fps }, clear);
    return f;
  };
  const a = after(30), b = after(120);
  assert.ok(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 1e-8);
});

test("clear breaks fade to overcast and never dim a lightning flash", () => {
  const cloud = cloudTrack();
  const strength = (cover, flash = 0) => cloud({}, { ...clear, cover, flash })[2];
  assert.equal(strength(0), 1);
  assert.ok(strength(0.4) > strength(0.6) && strength(0.6) > strength(0.8));
  assert.equal(strength(1), 0);
  assert.equal(strength(0.5, 0.25), 0);
});

test("the garden passes the active weather and motion preference to cloud shadows", async () => {
  globalThis.location ??= { search: "" };
  const { default: garden } = await import("../assets/js/ascii/scenes/garden.js");
  const view = { eye: [0, 1.4, 2], target: [0, 1, 8] };
  const state = { time: 12, step: 0, hour: 14, halfWidth: 1, sky: [0, 1, 0, 0], pointer: [0, 0] };
  const weather = garden.play.weather;
  weather.choose({ kind: "clear", wind: 0.4, strength: 0 });
  assert.equal(garden.uniforms(state, view).uCloudShadow[2], 1);
  assert.equal(garden.uniforms({ ...state, calm: true }, view).uCloudShadow[2], 0);
  weather.choose({ kind: "cloudy", wind: 0.4, strength: 1 });
  assert.equal(garden.uniforms(state, view).uCloudShadow[2], 0);
});
