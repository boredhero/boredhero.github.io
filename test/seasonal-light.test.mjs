import assert from "node:assert/strict";
import test from "node:test";
import { Renderer } from "../assets/js/ascii/renderer.js";
import { GRID } from "../assets/js/ascii/garden/foliage.js";
import { CHRISTMAS, NEW_YEAR } from "../assets/js/ascii/garden/holidays.js";

globalThis.location = { search: "" };
const { default: garden } = await import("../assets/js/ascii/scenes/garden.js");
const { sizes } = await import("../assets/js/ascii/garden/play.js");

// Run the real scene and both light passes, recording just their WebGL work.
function setup() {
  const holidays = [], textures = new Set();
  const gl = {
    draws: 0, uploads: 0,
    getExtension() {}, createVertexArray() {}, bindVertexArray() {},
    createTexture() { const texture = {}; textures.add(texture); return texture; },
    deleteTexture(t) { assert.ok(textures.delete(t)); },
    activeTexture() {}, bindTexture() {}, texStorage3D() {}, texParameteri() {},
    pixelStorei() {}, texSubImage3D() { this.uploads++; },
    createFramebuffer() {}, bindFramebuffer() {}, viewport() {}, deleteFramebuffer() {},
    useProgram() {}, drawBuffers() {}, framebufferTextureLayer() {},
    uniform1f(key, value) { if (key === "holiday") holidays.push(value); },
    drawArrays() { this.draws++; },
  };
  const renderer = new Renderer({ getContext: () => gl });
  renderer.program = () => ({ at: { uHoliday: "holiday" } });
  renderer.sceneProgram = renderer.cardsOf = renderer.frame = () => {};
  function show(month, day) {
    garden.play.setDate(new Date(2026, month - 1, day));
    renderer.show(garden, true);
    return renderer.lights.get(garden.id);
  }
  return { gl, holidays, textures, renderer, show };
}

test("equal plant sizes still rebake both passes at holiday boundaries, in either direction", () => {
  const { gl, holidays, textures, show } = setup();
  for (const [before, after] of [[[11, 30], [12, 1]], [[12, 30], [12, 31]]]) {
    show(...before);
    const growth = sizes();
    show(...after);
    assert.deepEqual(sizes(), growth);
    show(...before);
    assert.equal(textures.size, 2);
  }
  assert.equal(gl.uploads, 6);
  assert.equal(gl.draws, 6 * 2 * GRID[2]);
  assert.deepEqual(holidays, [0, CHRISTMAS, 0, CHRISTMAS, NEW_YEAR, CHRISTMAS].flatMap((id) => [id, id]));
});

test("reuse compares the displayed bake, including the last plant, and resets with the context", () => {
  const { gl, renderer, show } = setup();
  const light = show(9, 1);
  const changed = sizes();
  changed[changed.length - 1] += 0.001;
  assert.equal(light.matches(changed, 0), false);
  garden.play.setDate(new Date(2026, 6, 1)); // superseded while waiting for programs
  assert.equal(show(9, 2), light);
  assert.equal(show(9, 2), light);
  assert.equal(gl.uploads, 1);
  assert.equal(gl.draws, 2 * GRID[2]);
  const summer = show(8, 1);
  assert.notEqual(summer, light);
  assert.equal(gl.uploads, 2);
  renderer.start();
  assert.notEqual(show(8, 1), summer);
  assert.equal(gl.uploads, 3);
});
