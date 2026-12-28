import assert from "node:assert/strict";
import test from "node:test";

globalThis.location ??= { search: "" };
const { LEVELS } = await import("../assets/js/ascii/quality.js");
const { default: garden } = await import("../assets/js/ascii/scenes/garden.js");
const state = (level) => ({ hour: 13, date: new Date(2027, 6, 10), time: 1, step: 0, halfWidth: 1, scroll: 0, sky: [0, 1, 0, 0], pointer: [0, 0], pointerOn: 0, extras: level.extras });
const view = { eye: [0, 1.4, 2], target: [0, 1, 8] };

test("light hangs in the air on Ultra only", () => {
  for (const level of LEVELS) assert.equal(garden.uniforms(state(level), view).uExtras[1], level.name === "ultra" ? 1 : 0, level.name);
});

test("every other level skips the work, and lightning brings no sunbeams", () => {
  assert.match(garden.body, /if \(uExtras\.y > 0\.5\) airlight\(rd, best, c\);/);
  assert.match(garden.body, /uSunAt\.y > -1\.0 && uAir\.w <= 0\.0/);
});
