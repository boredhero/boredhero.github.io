import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { VERTEX, sceneShader } from "../assets/js/ascii/shaders.js";
import { cardShaders } from "../assets/js/ascii/cards.js";
import { CROPS } from "../assets/js/ascii/garden/crops.js";
import art, { family, FAMILIES, PERCY } from "../assets/js/ascii/garden/draw/cards.js";
import { decorations } from "../assets/js/ascii/garden/holidays.js";
import { BED, PLANTS } from "../assets/js/ascii/garden/plan.js";

const scene = { cards: { art: art({ cat: PLANTS.length + decorations.length, regrow: 1800, bed: BED.height }) } };
const programs = Array.from({ length: FAMILIES }, (_, i) => cardShaders(scene, i));

test("the placement shader is shared and each fragment gets just its own drawing", () => {
  const plants = ["leafy", "fruiting", "field", "market", "herbs", "greens", "beans", "peppers"];
  const entries = [...plants.map((name) => "bool " + name + "Plant("), "void decor(", "Cat percy("];
  assert.equal(entries.length, FAMILIES);
  assert.equal(new Set(programs.map(([, vertex]) => vertex)).size, 1);
  for (const [i, [fragment, vertex]] of programs.entries()) {
    assert.ok(vertex.includes("void place("));
    assert.ok(!fragment.includes("void place("));
    for (const [j, entry] of entries.entries()) {
      assert.ok(!vertex.includes(entry));
      assert.equal(fragment.includes(entry), i === j, `family ${i}, ${entry}`);
    }
    if (i < plants.length) assert.ok(fragment.includes("bool " + plants[i] + "Fruit("));
  }
});

test("the family-specific shading and foreground passes match the live crop table", () => {
  assert.equal(CROPS.corn.shape, 0);
  assert.equal(family(0), 2); // cornClasp
  assert.equal(CROPS.broccoli.shape, 80);
  assert.equal(family(80), 5); // broccoliTuck
  assert.equal(CROPS.beet.shape, 6);
  assert.equal(CROPS.beet.fruit, 10);
  for (const crop of Object.values(CROPS)) {
    if (crop.fruit === 10) assert.equal(family(crop.shape), 0); // leafyKind distinguishes beets and carrots
  }
  assert.ok(decorations.every(({ crop }) => family(crop.shape) === 8));
  assert.equal(PERCY, 9);
});

test("only Direct3D 11 selects compact drawings automatically", async (t) => {
  globalThis.location = { search: "" };
  t.after(() => { delete globalThis.location; });
  const { useCompactGarden, compactGarden } = await import("../assets/js/ascii/garden/compact.js");
  const { default: garden } = await import("../assets/js/ascii/scenes/garden.js");
  const gl = name => ({
    getExtension: key => key === "WEBGL_debug_renderer_info" && { UNMASKED_RENDERER_WEBGL: 42 },
    getParameter: key => key === 42 && name,
  });
  assert.equal(useCompactGarden(gl("ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)")), true);
  assert.equal(useCompactGarden(gl("ANGLE (NVIDIA, D3D11)")), true);
  assert.equal(useCompactGarden(gl("ANGLE (AMD, Vulkan)")), false);
  assert.equal(useCompactGarden({ getExtension: () => null }), false);
  assert.equal(useCompactGarden(null, "compact"), true);
  assert.equal(useCompactGarden(null, "full"), false);

  const compact = compactGarden(garden);
  assert.equal(compact.play, garden.play);
  assert.equal(compact.cards.data, garden.cards.data);
  assert.equal(compact.cards.art.vertex, garden.cards.art.vertex);
  assert.equal(compact.cards.wildlife, garden.cards.wildlife);
  assert.deepEqual(new Set(PLANTS.map((_, i) => compact.cards.family(i))), new Set([garden.cards.close.family]));
  assert.equal(compact.cards.family(PLANTS.length), family(100));
  assert.equal(compact.cards.family(compact.cards.cat), PERCY);
  assert.equal(new Set(compact.cards.present()).size, compact.cards.present().length);
  assert.ok(compact.cards.present().length <= 3);
});

// Compile the assembled programs, including families that are out of season.
// A missing shared helper can otherwise go unnoticed until its crop comes up.
test("all card shader pairs link with glslang", async (t) => {
  globalThis.location = { search: "" };
  t.after(() => { delete globalThis.location; });
  const { default: garden } = await import("../assets/js/ascii/scenes/garden.js");
  const { compactGarden } = await import("../assets/js/ascii/garden/compact.js");
  const compact = compactGarden(garden);
  const small = [compact.cards.close.family, family(100), PERCY].map(i => cardShaders(compact, i));
  small.push([sceneShader(compact.body), VERTEX]);
  const wildlife = garden.cards.wildlife.map((_, i) => cardShaders(garden, FAMILIES + i));
  const dir = mkdtempSync(join(tmpdir(), "garden-shaders-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [i, [fragment, vertex]] of [...programs, ...wildlife, ...small].entries()) {
    writeFileSync(join(dir, "card.vert"), vertex);
    writeFileSync(join(dir, "card.frag"), fragment);
    const result = spawnSync("glslangValidator", ["-l", "card.vert", "card.frag"], { cwd: dir, encoding: "utf8" });
    if (result.error?.code === "ENOENT") return t.skip("glslangValidator is not installed");
    if (result.error) throw result.error;
    assert.equal(result.status, 0, `family ${i}\n${result.stdout}\n${result.stderr}`);
  }
});
