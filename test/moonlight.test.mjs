import assert from "node:assert/strict";
import test from "node:test";
import { nightWeight } from "../assets/js/ascii/heavens.js";
import { moonBeam } from "../assets/js/ascii/garden/moon.js";
import { directSun, SunShadows } from "../assets/js/ascii/garden/sun.js";

const moon = (phase, height = 0.9, across = 0) => ({ phase, height, across });

test("phase and elevation control the light independently of the camera", () => {
  const power = (phase, height) => moonBeam(moon(phase, height), 1)[3];
  assert.equal(power(0), 0);
  assert.equal(power(0.5, -0.1), 0);
  assert.equal(power(0.5, 0), 0);
  assert.ok(power(0.5, 0.01) < power(0.5, 0.5));
  assert.ok(power(0.125) > 0 && power(0.125) < power(0.25) && power(0.25) < power(0.5));
  assert.ok(Math.abs(power(0.125) - power(0.875)) < 1e-12);
  const [left, ...rising] = moonBeam(moon(0.5, 0.4, -0.6), 1);
  const [right, ...setting] = moonBeam(moon(0.5, 0.4, 0.6), 1);
  assert.ok(left < 0 && right === -left);
  assert.deepEqual(rising, setting);
});

test("the moon hands the shadow maps to the sun smoothly at dawn and dusk", () => {
  assert.equal(nightWeight(0), 1);
  assert.deepEqual([4.5, 5, 5.5, 12, 20, 20.5, 21].map(nightWeight), [1, 0.5, 0, 0, 0, 0.5, 1]);
  for (let minute = 0; minute < 1440; minute++) {
    const hour = minute / 60;
    const night = nightWeight(hour);
    const strength = moonBeam(moon(0.5), night)[3];
    assert.equal(strength * directSun(hour)[3], 0);
    assert.ok(Math.abs(night - nightWeight(hour + 1 / 60)) < 0.026);
  }
});

test("moon shadows follow direction and reuse the plant map while walking", () => {
  const gl = { activeTexture() {}, bindTexture() {}, bindFramebuffer() {}, viewport() {}, clear() {} };
  const maps = new SunShadows({ gl }, { cat: 2, casters: () => [0, 1] });
  Object.assign(maps, { plants: {}, percy: {}, density: 40 });
  const draw = (hour, lunar) => {
    const calls = [];
    const uniforms = { uDirectSun: directSun(hour), uMoonBeam: moonBeam(lunar, nightWeight(hour)), uPercy: [0, 0, 0] };
    maps.draw({ hour }, uniforms, 0, (ids, camera) => calls.push([ids, Math.sign(camera.eye[0])]));
    return calls;
  };
  assert.deepEqual(draw(22, moon(0)), []);
  assert.deepEqual(draw(22, moon(0.5, -0.1)), []);
  assert.deepEqual(draw(22, moon(0.5, 0.5, -0.6)), [[[0, 1], -1], [[2], -1]]);
  assert.deepEqual(draw(22, moon(0.5, 0.5, -0.6)), [[[2], -1]]);
  assert.deepEqual(draw(22, moon(0.5, 0.5, 0.6)), [[[0, 1], 1], [[2], 1]]);
  assert.deepEqual(draw(8, moon(0.5)), [[[0, 1], -1], [[2], -1]]);
});
