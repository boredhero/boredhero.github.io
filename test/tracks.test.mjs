import assert from "node:assert/strict";
import test from "node:test";
import { Tracks } from "../assets/js/ascii/garden/tracks.js";
import { BED, GLASS } from "../assets/js/ascii/garden/plan.js";

function garden({ depth = 1, winter = false, z = 0 } = {}) {
  const tracks = new Tracks(), pack = { depth, day: 1 };
  const roam = { x: 0, z, y: 0, vy: null };
  const play = { uPercy: [0.4, 0, z], uPercyState: [0, 0, 0], uSeason: [0, 0, 0, Number(winter)] };
  function frame({ step = 0.1, snow = 0, eye = [roam.x, 1.42, roam.z] } = {}) {
    return tracks.update({ roam, step }, { eye }, play, pack, { snow, rain: 0 });
  }
  frame();
  return { frame, roam, play, pack };
}

test("boots follow actual travel, alternating sides at the same places across frame rates", () => {
  for (const hz of [10, 30, 60, 120]) {
    const { frame, roam } = garden();
    for (let i = 0; i < hz; i++) {
      roam.x += 1.2 / hz;
      frame({ step: 1 / hz });
    }
    const { uPrintCount, uPrints } = frame();
    assert.deepEqual(uPrintCount, [2]);
    assert.ok(Math.abs(uPrints[0] - 1.08) < 1e-6);
    assert.ok(Math.abs(uPrints[8] - 0.54) < 1e-6);
    assert.equal(uPrints[1], -uPrints[9]);
    assert.equal(uPrints[7], -uPrints[15]);
    assert.equal(uPrints[2], 1);
  }
});

test("no trail on bare ground, under glass, across jumps or between unrelated positions", () => {
  for (const options of [{ depth: 0 }, { depth: 0, winter: true }, { z: GLASS.from + 1 }, { jump: true }]) {
    const { frame, roam, play } = garden(options);
    if (options.jump) { roam.vy = 0; play.uPercy[1] = BED.height / 2; }
    for (let i = 0; i < 5; i++) {
      roam.z += 0.25;
      play.uPercy[2] += 0.15;
      play.uPercyState[2] += 0.32;
      assert.equal(frame().uPrints, undefined);
    }
    roam.vy = null;
    roam.z = play.uPercy[2] = -6;
    assert.equal(frame().uPrints, undefined);
  }
});

test("paw marks follow Percy's stride, freeze while paused, and fill in faster in fresh snow", () => {
  for (const snow of [0, 1]) {
    const { frame, play, pack } = garden({ depth: 0.6 });
    for (let i = 0; i < 3; i++) {
      play.uPercy[2] += 0.1;
      play.uPercyState[2] += 0.21;
      frame();
    }
    const initial = frame({ step: 0 }).uPrints;
    assert.equal(initial.length, 8);
    assert.equal(initial[7], 0);
    assert.equal(initial[6], 0);
    assert.equal(frame({ step: 0, snow }).uPrints[6], 0);
    pack.depth = 0.25;
    frame();
    pack.depth = 1;
    assert.equal(frame().uPrints[5], 0.25);
    for (let i = 0; i < 65; i++) frame({ snow });
    assert.deepEqual(frame().uPrintCount, [snow ? 0 : 1]);
    pack.day++;
    assert.equal(frame().uPrints, undefined);
  }
});

test("both trails share a bounded upload and distant prints cost no array upload", () => {
  const { frame, play, roam } = garden();
  for (let i = 0; i < 160; i++) {
    const dz = (i % 32 < 16 ? 1 : -1) * 0.16;
    roam.z += dz;
    play.uPercy[2] += dz;
    play.uPercyState[2] += 0.33;
    frame();
  }
  const { uPrints, uPrintCount } = frame();
  assert.equal(uPrintCount[0], 24);
  assert.equal(uPrints.byteLength, 768);
  assert.equal(uPrints[15], 0);
  assert.notEqual(uPrints[7], 0);
  assert.equal(frame({ eye: [0, 1.42, 14] }).uPrints, undefined);
});

test("the swept winter walk needs no upload even along the player's rightmost boot", () => {
  const { frame, roam } = garden({ winter: true, depth: 0 });
  roam.x = 0.58;
  frame();
  for (let i = 0; i < 28; i++) {
    roam.z += 0.16;
    assert.equal(frame().uPrints, undefined);
  }
});

test("roaming while paused leaves marks without advancing the weather clock", () => {
  const { frame, roam, pack } = garden();
  pack.step = 0;
  for (let i = 0; i < 6; i++) {
    roam.z += 0.24;
    frame({ snow: 1 });
  }
  const { uPrintCount, uPrints } = frame({ snow: 1 });
  assert.equal(uPrintCount[0], 2);
  assert.equal(uPrints[14], 0);
});
