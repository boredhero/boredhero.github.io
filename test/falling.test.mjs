import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

globalThis.location ??= { search: "" };
const { LETTERS, now, shaders } = await import("../assets/js/ascii/garden/falling.js");
const { GLYPHS } = await import("../assets/js/ascii/shaders.js");
const { drawFalling } = await import("../assets/js/ascii/falling.js");

const view = { eye: [0, 1.42, 2], target: [0, 1, 8] };
const high = { name: "high" };
const kinds = (season, night) => now({ time: 5, step: 0 }, view, high, season, night).map(({ uniforms }) => uniforms.uKind[0]);

test("each season has its own things in the air", () => {
  assert.deepEqual(kinds([0, 0, 0, 1], 1), [0]); // snow
  assert.deepEqual(kinds([0, 0, 1, 0], 0), [1]); // leaves
  assert.deepEqual(kinds([1, 0, 0, 0], 0), [2]); // petals
  assert.deepEqual(kinds([0, 1, 0, 0], 0), [3]); // seeds by day
  assert.deepEqual(kinds([0, 1, 0, 0], 1), [4]); // fireflies after dark
});

test("everything in the air is written in characters the font has", () => {
  for (const letter of LETTERS) assert.ok(GLYPHS.join("").includes(letter), letter);
});

test("fewer things fall at lower quality", () => {
  const count = (name) => now({ time: 5, step: 0 }, view, { name }, [0, 0, 0, 1], 0)[0].count;
  assert.ok(count("light") < count("medium") && count("medium") < count("high"));
});

test("the breeze only carries things while time passes", () => {
  const drift = (step) => [...now({ time: 5, step }, view, high, [0, 0, 1, 0], 0)[0].uniforms.uDrift];
  const before = drift(0);
  assert.deepEqual(drift(0), before);
  assert.notDeepEqual(drift(0.1), before);
});

test("nothing falling means no pass at all", () => {
  const gl = new Proxy({}, { get: (_, name) => assert.fail(`used gl.${String(name)}`) });
  drawFalling({ gl, canvas: {}, scene: { falling: { now: () => [] } } }, {}, view, high);
});

test("the falling shaders link with glslang", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "garden-falling-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, "f.frag"), shaders[0]);
  writeFileSync(join(dir, "f.vert"), shaders[1]);
  const result = spawnSync("glslangValidator", ["-l", "f.vert", "f.frag"], { cwd: dir, encoding: "utf8" });
  if (result.error?.code === "ENOENT") return t.skip("glslangValidator is not installed");
  assert.equal(result.status, 0, result.stdout + result.stderr);
});
