import assert from "node:assert/strict";
import test from "node:test";
import { Renderer } from "../assets/js/ascii/renderer.js";

// Track the optional resources independently of a browser's GPU driver.
function fixture() {
  const textures = new Set(), buffers = new Set(), storage = [];
  const gl = {
    COLOR_ATTACHMENT0: 0, COLOR_ATTACHMENT1: 1, FRAMEBUFFER_COMPLETE: 2, RGBA32UI: 3,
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

test("the garden reuses two full-precision cell textures and releases them outside rich rendering", () => {
  const { renderer, gl, textures, buffers, storage } = fixture();
  const target = renderer.strokesForFrame();
  assert.ok(target);
  assert.equal(renderer.strokesForFrame(), target);
  assert.deepEqual(storage, [[1, gl.RGBA32UI, 165, 154], [1, gl.RGBA32UI, 165, 154]]);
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
  assert.deepEqual(storage, Array(2).fill([1, gl.RGBA32UI, width, height]));
});

test("an incomplete stroke target frees both textures and falls back without retrying every frame", () => {
  const { renderer, gl, textures, buffers, storage } = fixture();
  gl.checkFramebufferStatus = () => 0;
  assert.equal(renderer.strokesForFrame(), null);
  assert.equal(renderer.strokesForFrame(), null);
  assert.equal(storage.length, 2);
  assert.equal(textures.size, 0);
  assert.equal(buffers.size, 0);
});

test("failure to allocate the second stroke texture releases the first", () => {
  const { renderer, gl, textures, buffers } = fixture();
  const create = gl.createTexture;
  gl.createTexture = () => textures.size ? null : create();
  assert.equal(renderer.strokesForFrame(), null);
  assert.equal(textures.size, 0);
  assert.equal(buffers.size, 0);
});

test("fades draw directly until the garden is the only source of strokes", () => {
  const { renderer, storage } = fixture();
  renderer.mix = 0.5;
  assert.equal(renderer.strokesForFrame(), null);
  assert.equal(storage.length, 0);
  renderer.mix = 1;
  assert.ok(renderer.strokesForFrame());
  assert.equal(storage.length, 2);
});
