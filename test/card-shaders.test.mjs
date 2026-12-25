import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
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

test("only market, beans and Percy use the runtime zero in loop bounds", () => {
  for (const [i, [fragment, vertex]] of programs.entries()) {
    assert.ok(!vertex.includes("uLoopZero"));
    if (![3, 6, PERCY].includes(i)) {
      assert.ok(!fragment.includes("uLoopZero"), `family ${i}`);
      continue;
    }
    const lines = fragment.split("\n");
    const bounds = lines.filter(line => /for \(int \w+ = -?\d+; \w+ < \d+/.test(line));
    assert.deepEqual(lines.filter(line => line.includes("uLoopZero")), [
      "uniform highp int uLoopZero;", ...bounds,
    ]);
    assert.ok(bounds.some(line => line.includes("+ uLoopZero && float(j) < it.z")));
  }
});

test("scene updates leave the loop offset at its link-time default", async (t) => {
  globalThis.location = { search: "" };
  t.after(() => { delete globalThis.location; });
  const { uniforms } = await import("../assets/js/ascii/garden/play.js");
  const state = { step: 0, sky: [0, 1, 0, 0], pointer: [0, 0], pointerOn: 0 };
  const values = uniforms(state, { eye: [0, 1, 1], target: [0, 1, 2] });
  assert.ok(!("uLoopZero" in values));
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

// Compile the assembled programs, including families that are out of season.
// A missing shared helper can otherwise go unnoticed until its crop comes up.
test("all card shader pairs link with glslang", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "garden-shaders-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [i, [fragment, vertex]] of programs.entries()) {
    writeFileSync(join(dir, "card.vert"), vertex);
    writeFileSync(join(dir, "card.frag"), fragment);
    const result = spawnSync("glslangValidator", ["-l", "card.vert", "card.frag"], { cwd: dir, encoding: "utf8" });
    if (result.error?.code === "ENOENT") return t.skip("glslangValidator is not installed");
    if (result.error) throw result.error;
    assert.equal(result.status, 0, `family ${i}\n${result.stdout}\n${result.stderr}`);
  }
});
