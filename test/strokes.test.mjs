import assert from "node:assert/strict";
import test from "node:test";
import { Renderer } from "../assets/js/ascii/renderer.js";
import { CACHED_TEXT, TEXT } from "../assets/js/ascii/shaders.js";

test("the cached character bound covers every rotation and the full drift of both layers", () => {
  const gate = CACHED_TEXT.indexOf("if (max(delta.x, delta.y) > reach) continue;");
  assert.ok(gate >= 0 && gate < CACHED_TEXT.indexOf("texelFetch(uShape, at, 0)"));
  assert.ok(!TEXT.includes("max(delta.x, delta.y)"));

  // Compare the generated bound with the exact motion used after the lookup.
  const coefficients = (expression) => CACHED_TEXT.split("\n").find(line => line.includes(expression))
    .match(/\d+\.\d+/g).map(Number);
  const [radius, big, small, base, scale, pad] = coefficients("float reach = size *");
  const [center, largeDrift, smallDrift, motionBase, motionScale] = coefficients("vec2 d = (f - seat");
  const maxTravel = Math.max(center, 1 - center);
  assert.ok(radius >= Math.SQRT1_2 && pad > 0);
  assert.ok(big >= maxTravel * largeDrift && small >= maxTravel * smallDrift);
  assert.deepEqual([base, scale], [motionBase, motionScale]);
  assert.ok(CACHED_TEXT.includes("abs(0.6 + 0.4 * uDream)"));
});

test("floating characters keep their variety after days with the garden open", () => {
  const wrap = Number(TEXT.match(/mod\(floor\(beat\), (\d+)\.0\)/)?.[1]);
  assert.ok(wrap > 20);
  assert.ok(!/seed \+ floor\(beat\)/.test(TEXT + CACHED_TEXT));
  // hash() from the shader, in the 32 bits a graphics card has
  const f = Math.fround, fract = (v) => f(v - Math.floor(v));
  const hash = (x, y) => {
    let a = fract(f(f(x) * f(123.34))), b = fract(f(f(y) * f(456.21)));
    const d = f(f(a * f(a + f(45.32))) + f(b * f(b + f(45.32))));
    a = f(a + d); b = f(b + d);
    return fract(f(a * b));
  };
  const letters = (beats) => new Set(Array.from({ length: 2000 }, (_, i) => {
    const n = 7 * beats(i);
    return Math.floor(hash(i % 40 + 71 + n, Math.floor(i / 40) + 71 + n) * 20);
  })).size;
  assert.equal(letters((i) => (30000 + i % 50) % wrap), 20);
});

// Track the optional resources independently of a browser's GPU driver.
function fixture() {
  const textures = new Set(), buffers = new Set(), storage = [];
  const gl = {
    COLOR_ATTACHMENT0: 0, COLOR_ATTACHMENT1: 1, COLOR_ATTACHMENT2: 2,
    FRAMEBUFFER_COMPLETE: 3, RGBA32UI: 4, RG32UI: 5,
    createFramebuffer() { const fb = {}; buffers.add(fb); return fb; },
    deleteFramebuffer(fb) { buffers.delete(fb); },
    createTexture() { const t = {}; textures.add(t); return t; },
    deleteTexture(t) { textures.delete(t); },
    texStorage2D(_, levels, format, width, height) { storage.push([levels, format, width, height]); },
    checkFramebufferStatus() { return gl.FRAMEBUFFER_COMPLETE; },
    bindTexture() {}, texParameteri() {}, bindFramebuffer() {}, framebufferTexture2D() {}, drawBuffers() {},
  };
  const renderer = Object.assign(Object.create(Renderer.prototype), {
    gl, cols: 130, rows: 154, mix: 1, scene: { strokes: true }, rich: true, program: () => ({}),
  });
  return { renderer, gl, textures, buffers, storage };
}

test("the garden reuses motion and coverage textures and releases them outside rich rendering", () => {
  const { renderer, gl, textures, buffers, storage } = fixture();
  gl.drawBuffers = list => assert.deepEqual(list, [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]);
  const target = renderer.strokesForFrame();
  assert.ok(target);
  assert.equal(renderer.strokesForFrame(), target);
  assert.deepEqual(storage, [
    [1, gl.RGBA32UI, 165, 154], [1, gl.RGBA32UI, 165, 154], [1, gl.RG32UI, 165, 154],
  ]);
  renderer.rich = false;
  assert.equal(renderer.strokesForFrame(), null);
  assert.equal(textures.size, 0);
  assert.equal(buffers.size, 0);
  renderer.rich = true;
  assert.ok(renderer.strokesForFrame());
  renderer.scene = {};
  assert.equal(renderer.strokesForFrame(), null);
  assert.equal(textures.size, 0);
  assert.equal(buffers.size, 0);
});

test("the cache fits both padded block layers even on a short canvas", () => {
  const { renderer, gl, storage } = fixture();
  renderer.cols = 19;
  renderer.rows = 7;
  const { width, height } = renderer.strokesForFrame();
  // Five small blocks across. Two large rows and three small rows,
  // each layer with room for neighbors on either side.
  assert.equal(width, 19 + 5 + 2);
  assert.equal(height, 2 + 2 + 3 + 2);
  assert.deepEqual(storage, [gl.RGBA32UI, gl.RGBA32UI, gl.RG32UI].map(format => [1, format, width, height]));
});

test("an incomplete stroke target frees all three textures and falls back without retrying every frame", () => {
  const { renderer, gl, textures, buffers, storage } = fixture();
  gl.checkFramebufferStatus = () => 0;
  assert.equal(renderer.strokesForFrame(), null);
  assert.equal(renderer.strokesForFrame(), null);
  assert.equal(storage.length, 3);
  assert.equal(textures.size, 0);
  assert.equal(buffers.size, 0);
});

for (const index of [1, 2, 3]) {
  test(`failure to allocate stroke texture ${index} releases all earlier resources`, () => {
    const { renderer, gl, textures, buffers } = fixture();
    const create = gl.createTexture;
    let attempts = 0;
    gl.createTexture = () => ++attempts === index ? null : create();
    assert.equal(renderer.strokesForFrame(), null);
    assert.equal(renderer.strokesForFrame(), null);
    assert.equal(attempts, index);
    assert.equal(textures.size, 0);
    assert.equal(buffers.size, 0);
  });
}

test("fades draw directly until the garden is the only source of strokes", () => {
  const { renderer, storage } = fixture();
  renderer.mix = 0.5;
  assert.equal(renderer.strokesForFrame(), null);
  assert.equal(storage.length, 0);
  renderer.mix = 1;
  assert.ok(renderer.strokesForFrame());
  assert.equal(storage.length, 3);
});
