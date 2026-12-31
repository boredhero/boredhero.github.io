import assert from "node:assert/strict";
import test from "node:test";
import { Cards } from "../assets/js/ascii/cards.js";
import { Renderer } from "../assets/js/ascii/renderer.js";

test("calendar changes assemble only new card families and a graphics reset rebuilds them", async () => {
  let linked = 0;
  const gl = {
    LINK_STATUS: 1, ACTIVE_UNIFORMS: 2,
    getExtension() {}, createVertexArray() {}, bindVertexArray() {},
    isContextLost: () => false,
    createProgram: () => ({}), createShader() {}, shaderSource() {}, compileShader() {}, attachShader() {},
    linkProgram() { linked++; },
    getProgramParameter(p, which) { return which === this.LINK_STATUS; },
  };
  const renderer = new Renderer({ getContext: () => gl });
  renderer.settled = async () => {};
  const built = [];
  const art = { vertex: "place", fragment(family) { built.push(family); return "draw"; } };
  let active = [0, 2];
  const scene = { id: "garden", body: "", cards: { art, present: () => active } };
  renderer.cardsOf = (s) => ({ warm(families) { for (const f of families) renderer.cardProgram(s, f); } });

  await renderer.ready(scene);
  const first = renderer.cardProgram(scene, 0);
  assert.equal(linked, 4); // text, scene, two card programs
  active = [2];
  await renderer.ready(scene);
  active = [0, 1, 2];
  await renderer.ready(scene);
  assert.deepEqual(built, [0, 2, 1]);
  assert.equal(renderer.cardProgram(scene, 0), first);
  assert.notEqual(renderer.cardProgram(scene, 1), first);
  assert.notEqual(renderer.cardProgram({ ...scene, id: "other" }, 0), first);

  renderer.start();
  await renderer.ready(scene);
  assert.deepEqual(built, [0, 2, 1, 0, 0, 1, 2]);
  assert.notEqual(renderer.cardProgram(scene, 0), first);
});

test("birds and other visitors are ready before they first appear", async () => {
  const linked = [], warmed = [];
  const renderer = Object.assign(Object.create(Renderer.prototype), {
    gl: { isContextLost: () => false }, built: new Map(), settled: async () => {}, program() {},
    compilePrograms: async (sources) => { linked.push(...sources.map((s) => s[2]).filter(Boolean)); },
    cardsOf: () => ({ warm: (families) => warmed.push(...families) }),
  });
  const visitor = { vertex: "place", fragment: "draw" };
  const cards = { art: { vertex: "place", fragment: () => "draw" }, present: () => [0], families: 3, wildlife: [visitor, visitor] };
  await renderer.ready({ id: "garden", body: "", cards });
  assert.deepEqual(linked, ["card:garden:0", "card:garden:3", "card:garden:4"]);
  assert.deepEqual(warmed, [0, 3, 4]);
});

test("calendar changes upload the entire table once, while picks update just the dirty rows", () => {
  const width = 2, height = 4;
  const array = Float32Array.from({ length: width * height * 4 }, (_, i) => i);
  const copy = new Float32Array(array.length);
  const transfers = [];
  const gl = {
    texSubImage2D(target, level, x, y, w, h, format, type, data, offset = 0) {
      transfers.push([x, y, w, h]);
      copy.set(data.subarray(offset, offset + w * h * 4), y * width * 4);
    },
  };
  const cards = Object.assign(Object.create(Cards.prototype), {
    renderer: { gl }, scene: { cards: { data: { width, height, array }, update: (dirty) => ({ dirty }) } },
    resize() {}, begin() {}, drawBatches() {}, end() {}, answer() {},
  });
  // A pending pick can leave the changed rows in a different order.
  cards.draw([2, 0, 1, 3], {});
  assert.deepEqual(transfers, [[0, 0, width, height]]);
  assert.deepEqual(copy, array);

  transfers.length = 0;
  array[10] = -42;
  array[31] = -24;
  cards.draw([3, 1], {});
  assert.deepEqual(transfers, [[0, 3, width, 1], [0, 1, width, 1]]);
  assert.deepEqual(copy, array);
  transfers.length = 0;
  cards.draw([], {});
  assert.deepEqual(transfers, []);
});

test("the fruit layout is chosen once per graphics context and reused across months", async () => {
  let driver = "ANGLE (NVIDIA, D3D11)", selections = 0;
  const gl = {
    getExtension: name => name === "WEBGL_debug_renderer_info" && { UNMASKED_RENDERER_WEBGL: 1 },
    getParameter: () => driver, isContextLost: () => false,
    createVertexArray() {}, bindVertexArray() {},
  };
  const renderer = new Renderer({ getContext: () => gl });
  const warmed = [];
  renderer.compilePrograms = async () => {};
  renderer.program = () => {};
  renderer.settled = async () => true;
  renderer.cardsOf = scene => {
    if (!renderer.cards.has(scene.id)) renderer.cards.set(scene.id, { scene, warm: ids => warmed.push(ids) });
    return renderer.cards.get(scene.id);
  };
  const cards = {
    art: { vertex: "place", fragment: () => "draw" }, present: () => [1],
    forD3D11() {
      selections++;
      return { ...this, present: () => [1, 2] };
    },
  };
  const scene = { id: "garden", body: "", cards };
  await renderer.ready(scene);
  await renderer.ready(scene);
  assert.equal(selections, 1);
  assert.equal(scene.cards, cards);

  driver = "ANGLE (AMD, Vulkan)";
  renderer.start();
  await renderer.ready(scene);
  assert.equal(selections, 1);
  assert.deepEqual(warmed, [[1], [2], [1], [2], [1]]);
});
