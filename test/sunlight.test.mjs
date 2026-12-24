import assert from "node:assert/strict";
import test from "node:test";
import { directSun, percyBounds, shadowDensity, SunShadows } from "../assets/js/ascii/garden/sun.js";

test("sunlight fades at both ends of the painted sky's day", () => {
  for (const hour of [0, 5.5, 20, 23.99]) assert.equal(directSun(hour)[3], 0);
  const morning = directSun(8.25), noon = directSun(12.75), evening = directSun(17.25);
  assert.ok(morning[0] < 0 && Math.abs(noon[0]) < 1e-8 && evening[0] > 0);
  assert.ok(noon[1] > morning[1] && noon[1] > evening[1]);
  assert.equal(noon[3], 0.72);
  for (const hour of [5.51, 19.99]) {
    const strength = directSun(hour)[3];
    assert.ok(strength > 0 && strength < noon[3]);
  }
});

test("Percy's shadow stays on the plant map's texel grid even at low sun", () => {
  assert.equal(shadowDensity(4096), 40);
  assert.equal(shadowDensity(2048), 30);
  const cat = [-1.4, 0.34, 12.36];
  for (const density of [30, 40]) for (const hour of [5.51, 12.75, 19.99]) {
    const sun = directSun(hour);
    const bounds = percyBounds(cat, sun, density);
    for (const i of [0, 1]) {
      assert.ok(Math.abs(bounds[i] * density - Math.round(bounds[i] * density)) < 1e-8);
      for (const y of [cat[1], cat[1] + 0.91]) {
        const projected = cat[i * 2] - y * sun[i * 2] / sun[1];
        assert.ok(projected > bounds[i] && projected < bounds[i] + bounds[i + 2]);
      }
    }
  }
});

test("walking only redraws Percy until the clock or plant silhouettes change", () => {
  const gl = { activeTexture() {}, bindTexture() {}, bindFramebuffer() {}, viewport() {}, clear() {} };
  const shadows = new SunShadows({ gl }, { cat: 2, casters: () => [0, 1] });
  const draw = (hour, time, revision) => {
    const calls = [];
    const uniforms = { uDirectSun: directSun(hour), uPercy: [time, 0, 0] };
    shadows.draw({ hour, time }, uniforms, revision, ids => calls.push(ids));
    return calls;
  };
  assert.deepEqual(draw(3, 0, 0), []);
  assert.equal(shadows.plants, undefined);
  Object.assign(shadows, { plants: {}, percy: {}, density: 40 });
  assert.deepEqual(draw(9, 1, 0), [[0, 1], [2]]);
  assert.deepEqual(draw(9, 2, 0), [[2]]);
  assert.deepEqual(draw(9, 3, 1), [[0, 1], [2]]);
  assert.deepEqual(draw(9 + 1 / 60, 4, 1), [[0, 1], [2]]);
  assert.deepEqual(draw(22, 5, 1), []);
});
