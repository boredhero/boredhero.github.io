import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

globalThis.location ??= { search: "" };
const { EXTRAS, LEVELS } = await import("../assets/js/ascii/quality.js");
const { directSun, SunShadows } = await import("../assets/js/ascii/garden/sun.js");
const { sceneShader } = await import("../assets/js/ascii/shaders.js");
const { default: garden } = await import("../assets/js/ascii/scenes/garden.js");

test("only Ultra asks for swaying shadows", () => {
  assert.ok(EXTRAS.includes("sway"));
  for (const { name, extras } of LEVELS) assert.equal(Boolean(extras?.sway), name === "ultra", name);
});

test("wind and time do not redraw the stored plant shadows", () => {
  const gl = { activeTexture() {}, bindTexture() {}, bindFramebuffer() {}, viewport() {}, clear() {} };
  const shadows = Object.assign(new SunShadows({ gl }, { cat: 2, casters: () => [0, 1] }), { plants: {}, percy: {}, density: 40 });
  const draw = (time, wind) => {
    const calls = [];
    const uniforms = { uDirectSun: directSun(9), uPercy: [0, 0, 0], uExtras: [0, 0, 1], uGale: [0, wind, 0, 0], uBlown: [time * wind] };
    shadows.draw({ hour: 9, time, extras: { sway: true } }, uniforms, 0, (ids) => calls.push(ids));
    return calls;
  };
  assert.deepEqual(draw(1, 0.1), [[0, 1], [2]]);
  for (let time = 2; time < 20; time++) assert.deepEqual(draw(time, time / 20), [[2]]);
});

test("the garden's scene shader compiles with glslang", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "garden-scene-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, "scene.frag"), sceneShader(garden.body));
  const result = spawnSync("glslangValidator", ["scene.frag"], { cwd: dir, encoding: "utf8" });
  if (result.error?.code === "ENOENT") return t.skip("glslangValidator is not installed");
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stdout + result.stderr);
});
