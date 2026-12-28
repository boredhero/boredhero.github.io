import assert from "node:assert/strict";
import test from "node:test";

let clock = 1, copies = 0;
performance.now = () => clock * 1000;

// Use the real pose and gaze uniforms. Both the pupils and the swatting
// paw are drawn in local coordinates, mirrored when Percy faces left.
async function visit(t, spot = 0, chance = 0.2) {
  t.mock.method(Math, "random", () => chance);
  globalThis.location = { search: "?percyspot=" + spot };
  const percy = await import(`../assets/js/ascii/garden/percy.js?${copies++}`);
  const view = { eye: [0, 1.42, 0], fwd: [0, 1], side: [1, 0] };
  let time = 40;
  function frame({ seconds = 0.05, vy = null, pace = [0, 0], calm = false, paused = false, ...options } = {}) {
    clock += seconds;
    if (!paused) time += seconds;
    percy.observe({ time, roam: { vy, pace }, calm });
    percy.update(view, seconds, options);
    const { uPercy: at, uPercyState: [facing], uPercyPaw: [paw], uPercyLook: [x, y, , tilt], uPercyMood: [happy, , keen] } = percy.uniforms();
    return { at, paw: paw * facing, x: x * facing, y, tilt: tilt * facing, keen, happy };
  }
  const start = frame().at;
  return { frame, start, view, percy };
}

test("he tracks a close butterfly with the nearer paw, mirrored on either side", async (t) => {
  for (const side of [-1, 1]) {
    const { frame, start: [x, y, z] } = await visit(t, side < 0 ? 35 : 36);
    const pass = { butterflies: [[x - side * 1.6, y + 1, z], [x + side * 0.48, y + 0.67, z]] };
    frame(pass);
    let pose;
    for (let n = 0; n < 6; n++) pose = frame(pass);
    assert.ok(side * pose.x > 0.85 && side * pose.tilt < -0.15);
    assert.ok(side * pose.paw > 0.95);
    assert.equal(frame({ ...pass, paused: true }).paw, pose.paw);
    for (let n = 0; n < 16; n++) pose = frame(pass);
    assert.equal(Math.abs(pose.paw), 0);
    assert.ok(pose.keen > 0.95);
    for (let n = 0; n < 100; n++) pose = frame(pass);
    assert.ok(pose.keen < 0.05);
  }
});

test("a distant butterfly is ignored and a high one attracts only his eyes", async (t) => {
  const { frame } = await visit(t);
  assert.equal(frame({ butterflies: [[4, 0.8, 2.9]] }).keen, 0);
  for (let i = 0; i < 12; i++) {
    const pose = frame({ butterflies: [[0.7, 1.45, 2.9]] });
    assert.ok(pose.y > 0 && !pose.paw);
  }
});

test("takeoff catches his eye once, a step down and a distant jump do not", async (t) => {
  const { frame, view } = await visit(t);
  assert.equal(frame({ vy: -1 }).keen, 0);
  for (let i = 0; i < 6; i++) assert.ok(frame({ vy: 2 }).y > 0.3);
  for (let i = 0; i < 30; i++) frame({ vy: 1 });
  assert.ok(frame().keen < 0.05);
  view.eye[2] = -1;
  assert.ok(frame({ vy: 3 }).keen < 0.05);
});

test("a harvest draws his gaze before he walks over to investigate", async (t) => {
  const { frame, percy, start } = await visit(t);
  percy.noticed([-5, 4.2]);
  assert.equal(frame().keen, 0);
  percy.noticed([-1.5, 4.2]);
  for (let i = 0; i < 10; i++) {
    const pose = frame();
    assert.deepEqual(pose.at, start);
    assert.ok(pose.x < 0 && pose.tilt > 0);
  }
  let pose;
  for (let i = 0; i < 100; i++) pose = frame();
  assert.deepEqual(pose.at, [-1.03, 0.34, 4.15, 0]);
});

test("he sometimes walks after someone who came close, never on every step", async (t) => {
  for (const chance of [0.2, 0.8]) {
    const { view, frame, start } = await visit(t, 0, chance);
    view.eye[2] = 2;
    frame();
    let pose;
    for (let i = 0; i < 40; i++) {
      view.eye[2] += 0.1;
      pose = frame({ pace: [0, 2] });
    }
    if (chance < 0.5) assert.ok(pose.at[2] > start[2]);
    else assert.deepEqual(pose.at, start);
  }
});

test("petting, sleeping, shelter and reduced motion outrank curiosity", async (t) => {
  for (const condition of ["petting", "sleeping", "rain", "calm"]) {
    const { percy, frame, start } = await visit(t, condition === "sleeping" ? 6 : 0);
    const [x, y, z] = start;
    if (condition === "petting") percy.pet();
    const options = { rain: condition === "rain" ? 1 : 0, calm: condition === "calm", butterflies: [[x + 0.38, y + 0.62, z]] };
    for (let i = 0; i < 10; i++) assert.ok(!frame(options).paw);
    percy.noticed([-1.5, 4.2]);
    let pose;
    for (let i = 0; i < 40; i++) pose = frame({ ...options, vy: 3 });
    if (condition === "rain") assert.ok(pose.at[2] > z + 3);
    else assert.deepEqual(pose.at, start);
    if (condition === "petting") assert.ok(pose.happy > 0.95);
  }
});
