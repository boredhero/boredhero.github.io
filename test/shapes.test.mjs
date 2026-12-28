import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { CACHED_SHAPED_TEXT, CACHED_TEXT, SHAPED_TEXT, TEXT, VERTEX } from "../assets/js/ascii/shaders.js";
import { fitTable, SHAPE_SHADERS, SHAPES } from "../assets/js/ascii/shapes.js";

// Six places in a character, from the bottom left: bottom, middle, top
const INKS = {
  "_": [1, 1, 0, 0, 0, 0], "-": [0, 0, 1, 1, 0, 0], "'": [0, 0, 0, 0, 0.6, 0.6],
  "/": [1, 0, 0.6, 0.6, 0, 1], "\\": [0, 1, 0.6, 0.6, 1, 0],
  "L": [1, 1, 1, 0, 1, 0], "7": [0.3, 0.7, 0, 1, 1, 1], "[": [1, 0.1, 1, 0, 1, 0.1], "#": [1, 1, 1, 1, 1, 1],
};
const names = Object.keys(INKS), table = fitTable(Object.values(INKS));
const best = (...rows) => { // drawn from the top down
  const pattern = rows.reverse().reduce((sum, row, y) => sum + [...row].reduce((n, c, x) => n + (c === "#") * 2 ** (x + 2 * y), 0), 0);
  return names[table[pattern * 4 + 1]];
};

test("edges get characters that lie along them", () => {
  assert.equal(best("..", "..", "##"), "_");
  assert.equal(best("..", "##", ".."), "-");
  assert.equal(best("##", "..", ".."), "'");
  assert.equal(best(".#", "##", "#."), "/");
  assert.equal(best("#.", "##", ".#"), "\\");
  assert.equal(best("#.", "#.", "##"), "L");
  assert.equal(best("##", ".#", ".#"), "7");
  assert.equal(best("#.", "#.", "#."), "[");
  assert.equal(best("##", "##", "##"), "#");
});

test("no character beats the one chosen, and each is listed once", () => {
  for (let p = 0; p < 64; p++) {
    const chosen = table[p * 4 + 1];
    for (let n = 0; n < names.length; n++) assert.ok(table[(n * 64 + p) * 4] <= table[(chosen * 64 + p) * 4]);
  }
  assert.equal(new Set(SHAPES).size, SHAPES.length);
  assert.ok(SHAPES.length < 255); // number 0 means no character was chosen
});

test("the ordinary text pass knows nothing of shapes", () => {
  for (const source of [TEXT, CACHED_TEXT]) assert.doesNotMatch(source, /uMark\b|uShapes|fits/);
});

test("the shape shaders link with glslang", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "shape-shaders-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, "all.vert"), VERTEX);
  for (const [i, fragment] of [...SHAPE_SHADERS, SHAPED_TEXT, CACHED_SHAPED_TEXT].entries()) {
    writeFileSync(join(dir, "one.frag"), fragment);
    const result = spawnSync("glslangValidator", ["-l", "all.vert", "one.frag"], { cwd: dir, encoding: "utf8" });
    if (result.error?.code === "ENOENT") return t.skip("glslangValidator is not installed");
    if (result.error) throw result.error;
    assert.equal(result.status, 0, `shader ${i}\n${result.stdout}\n${result.stderr}`);
  }
});
