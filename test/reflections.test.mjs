import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

globalThis.location ??= { search: "" };
const { Cards } = await import("../assets/js/ascii/cards.js");
const { LEVELS } = await import("../assets/js/ascii/quality.js");
const { sceneShader, VERTEX } = await import("../assets/js/ascii/shaders.js");
const { default: garden } = await import("../assets/js/ascii/scenes/garden.js");

const extras = Object.fromEntries(LEVELS.map((level) => [level.name, level.extras]));
const WET = { uAir: [1, 0.8, 0, 0] }, DRY = { uAir: [0, 0, 0, 0] };

// Counts what is allocated, and notes the size and flip of every pass that draws cards.
function fixture() {
  const textures = new Set(), buffers = new Set(), passes = [];
  const made = (set) => () => { const o = {}; set.add(o); return o; };
  let size, flip;
  const known = {
    createTexture: made(textures), deleteTexture: (t) => textures.delete(t),
    createFramebuffer: made(buffers), deleteFramebuffer: (fb) => buffers.delete(fb),
    viewport: (x, y, w, h) => { size = [w, h]; },
    uniform1f: (at, value) => { if (at === "uFlip") flip = value; },
    drawArraysInstanced: () => passes.push([...size, flip]),
  };
  const gl = new Proxy(known, { get: (o, name) => o[name] ?? (/^[A-Z]/.test(name) ? name : () => {}) });
  const program = { at: new Proxy({}, { get: (_, name) => name }) };
  const renderer = {
    gl, cols: 131, rows: 75, cell: [4, 8], center: [0, 0], scale: 1,
    texture: () => gl.createTexture(), cardProgram: () => program, setUniforms() {},
  };
  const data = { array: new Float32Array(4), width: 1, height: 1 };
  const cards = new Cards(renderer, { cards: { data, families: 1, family: () => 0, focal: 1, update: () => ({ ids: [0], dirty: [] }) } });
  const draw = (name, uniforms) => {
    passes.length = 0;
    cards.draw({ time: 0, extras: extras[name] }, { eye: [0, 1, 0], target: [0, 1, 1] }, uniforms);
    return passes.map((pass) => pass.join());
  };
  return { renderer, draw, held: () => [textures.size, buffers.size] };
}

test("only Ultra reflects the garden", () => {
  assert.deepEqual(LEVELS.filter((level) => level.extras?.mirror).map((level) => level.name), ["ultra"]);
});

test("cards are drawn upside down only on Ultra, when it is wet", () => {
  const { draw } = fixture();
  for (const name of ["light", "medium", "high"]) assert.deepEqual(draw(name, WET), ["131,75,0"], name);
  assert.deepEqual(draw("ultra", DRY), ["131,75,0"]);
  assert.deepEqual(draw("ultra", {}), ["131,75,0"]); // a scene without weather
  assert.deepEqual(draw("ultra", WET), ["131,75,0", "66,38,1"]);
});

test("the reflection's textures go when it dries, and when the level or size changes", () => {
  const { renderer, draw, held } = fixture();
  draw("high", WET);
  const without = held();
  draw("ultra", WET);
  const reflecting = held();
  assert.deepEqual(reflecting, [without[0] + 4, without[1] + 1]);
  draw("ultra", WET);
  assert.deepEqual(held(), reflecting);
  renderer.cols = 90;
  assert.deepEqual(draw("ultra", WET), ["90,75,0", "45,38,1"]);
  assert.deepEqual(held(), reflecting);
  draw("ultra", DRY);
  assert.deepEqual(held(), without);
  draw("ultra", WET);
  draw("high", WET);
  assert.deepEqual(held(), without);
});

test("the garden's shader links with glslang and fits in 16 textures", (t) => {
  const fragment = sceneShader(garden.body), dir = mkdtempSync(join(tmpdir(), "garden-scene-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const samplers = [...fragment.matchAll(/^uniform[^;]*sampler\w+ ([^;]+);/gm)].flatMap(([, names]) => names.split(","));
  assert.ok(samplers.length <= 16, `${samplers.length} textures`); // all that WebGL 2 promises
  writeFileSync(join(dir, "scene.vert"), VERTEX);
  writeFileSync(join(dir, "scene.frag"), fragment);
  const result = spawnSync("glslangValidator", ["-l", "scene.vert", "scene.frag"], { cwd: dir, encoding: "utf8" });
  if (result.error?.code === "ENOENT") return t.skip("glslangValidator is not installed");
  if (result.error) throw result.error;
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
});
