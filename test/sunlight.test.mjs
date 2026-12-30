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

const d3d11 = "ANGLE (NVIDIA, NVIDIA GeForce RTX 3070 Ti Direct3D11 vs_5_0 ps_5_0, D3D11)";

function shadowTarget(renderer, { limit = 4096, incomplete = false } = {}) {
  const masks = [], sizes = [], deleted = [];
  let bound;
  const gl = {
    MAX_TEXTURE_SIZE: 1, MAX_RENDERBUFFER_SIZE: 2, FRAMEBUFFER_COMPLETE: 3, R8: 4,
    COLOR_ATTACHMENT0: 5, NONE: 0,
    getExtension: name => name === "WEBGL_debug_renderer_info" && renderer && { UNMASKED_RENDERER_WEBGL: 6 },
    getParameter: key => ({ 1: 4096, 2: limit, 6: renderer })[key],
    createFramebuffer: () => ({}),
    bindFramebuffer(_, fb) { bound = fb; },
    framebufferRenderbuffer(_target, _point, _type, color) { bound.color = color; },
    drawBuffers([output]) { bound.output = output; },
    checkFramebufferStatus: () => incomplete && bound.color ? 0 : gl.FRAMEBUFFER_COMPLETE,
    createRenderbuffer: () => ({}),
    renderbufferStorage: (_, format, w, h) => sizes.push([format, w, h]),
    deleteRenderbuffer: color => deleted.push(color),
    colorMask: (...channels) => masks.push(channels),
    activeTexture() {}, texStorage2D() {}, framebufferTexture2D() {}, readBuffer() {},
    bindRenderbuffer() {}, bindTexture() {}, viewport() {}, clear() {},
  };
  const shadows = new SunShadows({ gl, texture: () => ({}) }, { cat: 2, casters: () => [0, 1] });
  const draw = callback => shadows.draw({ hour: 13 }, { uDirectSun: directSun(13), uPercy: [0, 0, 0] }, 0, callback);
  return { gl, shadows, draw, sizes, masks, deleted };
}

test("only ANGLE D3D11 with room for the garden map allocates masked color targets", () => {
  for (const [renderer, limit] of [[null], ["ANGLE (AMD, Vulkan)"], ["Mali-G715"], [d3d11, 2048]]) {
    const { draw, sizes, masks, shadows, gl } = shadowTarget(renderer, { limit });
    draw(() => {});
    assert.deepEqual(sizes, []);
    assert.deepEqual(masks, []);
    assert.equal(shadows.plants.fb.output, gl.NONE);
    assert.equal(shadows.percy.fb.output, gl.NONE);
  }
});

test("D3D11 masks both full-resolution shadow passes and restores visible color writes", () => {
  const { draw, sizes, masks, shadows, gl } = shadowTarget(d3d11);
  const off = [false, false, false, false], on = [true, true, true, true];
  const calls = [];
  draw(ids => { assert.deepEqual(masks.at(-1), off); calls.push(ids); });
  assert.deepEqual(calls, [[0, 1], [2]]);
  assert.deepEqual(sizes, [[gl.R8, 720, 2720], [gl.R8, 240, 240]]);
  for (const map of [shadows.plants, shadows.percy]) {
    assert.equal(map.fb.output, gl.COLOR_ATTACHMENT0);
    assert.ok(map.fb.color);
  }
  assert.deepEqual(masks, [off, on]);
  assert.throws(() => draw(() => { throw Error("draw failed"); }), /draw failed/);
  assert.deepEqual(masks, [off, on, off, on]);
});

test("incomplete color attachments fall back to the original depth-only maps", () => {
  const { draw, shadows, gl, deleted, masks } = shadowTarget(d3d11, { incomplete: true });
  const calls = [];
  draw(ids => calls.push(ids));
  assert.deepEqual(calls, [[0, 1], [2]]);
  assert.equal(deleted.length, 2);
  assert.deepEqual(masks, []);
  for (const map of [shadows.plants, shadows.percy]) {
    assert.equal(map.fb.output, gl.NONE);
    assert.equal(map.fb.color, null);
  }
});
