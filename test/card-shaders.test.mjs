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

test("D3D11 specializes only fruiting crops and preserves card and wildlife IDs", async t => {
  globalThis.location = { search: "" };
  t.after(() => { delete globalThis.location; });
  const { default: garden } = await import("../assets/js/ascii/scenes/garden.js");
  const original = garden.cards, cards = original.forD3D11();
  const shapes = new Set();
  for (let id = 0; id <= original.cat; id++) {
    const { family, shape } = cards.programs[cards.family(id)];
    assert.equal(family, original.family(id));
    if (family === 1) {
      assert.equal(shape, PLANTS[id].crop.shape);
      if (shape !== 1) assert.equal(PLANTS[id].slots.length, 0);
      shapes.add(shape);
    } else assert.equal(shape, undefined);
  }
  assert.equal(cards.families, original.families + shapes.size - 1);
  assert.equal(cards.programs[cards.close.family].family, original.close.family);
  for (const [i, { family, shape }] of cards.programs.entries()) {
    const [fragment, vertex] = cardShaders({ cards }, i);
    const [base, placement] = cardShaders(garden, family);
    assert.equal(vertex, placement);
    if (shape === undefined) assert.equal(fragment, base);
    else {
      assert.equal(fragment.includes("it.z=0.0;ink=plant("), shape !== 1);
      assert.ok(fragment.includes(`ink=plant(q/grow,${shape},`));
      assert.ok(fragment.includes(`trussStalks(q/grow,${shape},`));
    }
  }
  for (const month of [0, 5, 9, 11]) {
    garden.play.setDate(new Date(2026, month, 15));
    assert.deepEqual([...new Set(cards.present().map(i => cards.programs[i].family))], original.present());
    for (const i of cards.present()) assert.ok(i < cards.families);
  }
});

// Compile the assembled programs, including families that are out of season.
// A missing shared helper can otherwise go unnoticed until its crop comes up.
test("all card shader pairs link with glslang", async (t) => {
  globalThis.location = { search: "" };
  t.after(() => { delete globalThis.location; });
  const { default: garden } = await import("../assets/js/ascii/scenes/garden.js");
  const wildlife = garden.cards.wildlife.map((_, i) => cardShaders(garden, FAMILIES + i));
  const cards = garden.cards.forD3D11();
  const fruit = cards.programs.flatMap(({ shape }, i) => shape === undefined ? [] : [cardShaders({ cards }, i)]);
  const dir = mkdtempSync(join(tmpdir(), "garden-shaders-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [i, [fragment, vertex]] of [...programs, ...wildlife, ...fruit].entries()) {
    writeFileSync(join(dir, "card.vert"), vertex);
    writeFileSync(join(dir, "card.frag"), fragment);
    const result = spawnSync("glslangValidator", ["-l", "card.vert", "card.frag"], { cwd: dir, encoding: "utf8" });
    if (result.error?.code === "ENOENT") return t.skip("glslangValidator is not installed");
    if (result.error) throw result.error;
    assert.equal(result.status, 0, `family ${i}\n${result.stdout}\n${result.stderr}`);
  }
});
