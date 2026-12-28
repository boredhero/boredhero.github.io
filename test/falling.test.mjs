import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

globalThis.location ??= { search: "" };
const { air } = await import("../assets/js/ascii/garden/weather.js");
const { LOOSE, clearPetals, scatter } = await import("../assets/js/ascii/garden/petals.js");
const { LETTERS, now, shaders } = await import("../assets/js/ascii/garden/falling.js");
const { GLYPHS } = await import("../assets/js/ascii/shaders.js");
const { drawFalling } = await import("../assets/js/ascii/falling.js");

const view = { eye: [0, 1.42, 2], target: [0, 1, 8] };
const high = { name: "high" };
const calm = { rain: 0, snow: 0, wind: 0.2, breeze: [0.4, 0.1], drift: [0, 0] };
const weather = (now) => Object.assign(air, structuredClone(calm), now);
const none = [0, 0, 0, 1]; // nothing drifts about in winter by itself
const fall = (kind, season = none, night = 0, step = 0) => now({ time: 5, step }, view, high, season, night).find(({ uniforms }) => uniforms.uKind[0] === kind);
const kinds = (season, night) => now({ time: 5, step: 0 }, view, high, season, night).map(({ uniforms }) => uniforms.uKind[0]);

test("each season has its own things in the air", () => {
  weather({});
  assert.deepEqual(kinds(none, 1), []);
  assert.deepEqual(kinds([0, 0, 1, 0], 0), [1]); // leaves
  assert.deepEqual(kinds([1, 0, 0, 0], 0), [2]); // petals
  assert.deepEqual(kinds([0, 1, 0, 0], 0), [3]); // seeds by day
  assert.deepEqual(kinds([0, 1, 0, 0], 1), [4]); // fireflies after dark
});

test("everything in the air is written in characters the font has", () => {
  for (const letter of LETTERS) assert.ok(GLYPHS.join("").includes(letter), letter);
});

test("fewer things fall at lower quality", () => {
  weather({ snow: 0.4 });
  const count = (name) => now({ time: 5, step: 0 }, view, { name }, none, 0)[0].count;
  assert.ok(count("light") < count("medium") && count("medium") < count("high"));
});

test("snow comes from the weather, in any month", () => {
  weather({});
  assert.equal(fall(0), undefined);
  const count = (snow) => (weather({ snow }), fall(0, [0, 1, 0, 0]).count);
  assert.ok(count(0.1) < 1000);
  assert.equal(count(0.4), 5200);
  assert.equal(count(1), 9000);
});

test("harder rain is denser and faster, and splashes", () => {
  const rain = (rain) => (weather({ rain }), [fall(5), fall(6)]);
  assert.deepEqual(rain(0), [undefined, undefined]);
  const [drizzle, few] = rain(0.1), [downpour, many] = rain(1);
  assert.ok(drizzle.count < downpour.count / 3 && downpour.count <= 5000 && few.count < many.count);
  assert.ok(drizzle.uniforms.uFall[0] < 2.5);
  assert.equal(downpour.uniforms.uFall[0], 8);
});

test("rain thins out what drifts, fireflies stay down in wind, and wind brings more leaves", () => {
  const spring = [1, 0, 0, 0], summer = [0, 1, 0, 0], autumn = [0, 0, 1, 0];
  weather({});
  const [petals, leaves] = [fall(2, spring).count, fall(1, autumn).count];
  weather({ rain: 0.8, wind: 0.95 });
  assert.ok(fall(2, spring).count < petals / 2);
  assert.equal(fall(3, summer), undefined);
  assert.equal(fall(4, summer, 1), undefined);
  assert.equal(fall(1, autumn).count, leaves * 2);
  weather({ wind: 0.8 });
  assert.equal(fall(4, summer, 1), undefined);
});

test("a leaf that has landed stays put, however the wind changes", () => {
  weather({ wind: 0.8, breeze: [7, 2] });
  const autumn = [0, 0, 1, 0], step = 1 / 60;
  // As the shader does it
  const landedAt = (ago) => {
    const { uniforms: { uSince: [since], uDrift: drift }, arrays: { uPast: past } } = fall(1, autumn);
    const k = Math.min(Math.max(ago - since, 0) / 0.5, 19.99), i = Math.floor(k), part = k - i;
    return drift[0] - (ago < since ? (past[0] * ago) / since : past[2 * i] * (1 - part) + past[2 * i + 2] * part);
  };
  let first;
  for (let frame = 1; frame < 540; frame++) {
    air.breeze = [6 + 6 * Math.sin(frame / 40), 2];
    air.drift = air.drift.map((v, i) => v + air.breeze[i] * step);
    fall(1, autumn, 0, step);
    if (frame === 60) first = landedAt(0.55);
    if (frame > 60) assert.ok(Math.abs(landedAt(0.55 + (frame - 60) * step) - first) < 0.02, `frame ${frame}`);
  }
});

test("a second burst keeps each petal's turn and leaves the seasonal batches intact", (t) => {
  t.after(clearPetals);
  weather({});
  const spring = [1, 0, 0, 0], autumn = [0, 0, 1, 0];
  const first = { shaken: 1, seed: 0.3 }, second = { shaken: 2, seed: 0.7 };
  const shake = plant => scatter(plant, [1, 0.5, 0.8], [[1, 1, 3, 0.06]]);
  const release = time => now({ time }, view, high, spring, 0).find(b => b.uniforms.uKind[0] === LOOSE);
  shake(first);
  release(4);
  const original = release(5).arrays.uLoose.slice();
  clearPetals();
  shake(first);
  release(4);
  shake(second);
  release(4.6);
  const both = release(5);
  assert.equal(both.count, 16);
  assert.deepEqual(both.arrays.uLoose.slice(original.length), original);
  assert.deepEqual(kinds(spring, 0), [2, LOOSE]);
  assert.deepEqual(kinds(autumn, 0), [1, LOOSE]);
  // The fragment must distinguish shed petals even though they share blossom lighting.
  assert.ok(shaders[0].includes(`if (kind == ${LOOSE})`));
  assert.ok(shaders[0].includes("if (kind == 2)"));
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
