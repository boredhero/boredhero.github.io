import assert from "node:assert/strict";
import { test } from "node:test";

globalThis.location ??= { search: "" };
const { GLASS, DOOR } = await import("../assets/js/ascii/garden/plan.js");
let clock = 100;
performance.now = () => clock * 1000;

let copies = 0;
// A Percy of our own, and someone at z looking along the path. way: 1 or -1
async function garden(z, way = 1) {
  const percy = await import(`../assets/js/ascii/garden/percy.js?${copies++}`), view = { eye: [0, 1.42, z], fwd: [0, way], side: [way, 0] };
  const at = () => { const [x, y, z, pose] = percy.uniforms().uPercy; return { x, y, z, pose }; };
  const inside = () => { const { x, z } = at(); return z > GLASS.from && z < GLASS.to && Math.abs(x) < GLASS.half; };
  const seen = ({ z }) => { const deep = (z - view.eye[2]) * view.fwd[1]; return deep > 0.3 && deep < 45; };
  // Steps through some seconds, and checks on every frame that he neither jumps in view nor goes through glass
  function run(seconds, options, each) {
    for (let i = 0; i < seconds * 30; i++) {
      clock += 1 / 30;
      const from = at(), started = clock > 100 && from.pose !== undefined && run.going;
      percy.update(view, 1 / 30, { day: 1, ...options });
      const to = at(), moved = Math.hypot(to.x - from.x, to.z - from.z);
      if (started && moved > 0.12) assert.ok(!seen(from) && !seen(to), `jumped in view from ${from.z} to ${to.z}`);
      if (started && moved <= 0.12) for (const wall of [GLASS.from, GLASS.to]) if ((from.z - wall) * (to.z - wall) < 0) assert.ok(Math.abs(to.x) < DOOR, `through the wall at ${to.x}`);
      run.going = true;
      if (each?.(to) === false) return i / 30;
    }
    return seconds;
  }
  return { percy, view, at, inside, run };
}

test("he runs for the greenhouse in view, and stays until the rain stops", async () => {
  const g = await garden(0);
  g.run(2, {});
  assert.ok(!g.inside());
  const took = g.run(15, { rain: 0.6 }, () => !g.inside());
  assert.ok(took < 9, `took ${took} s`);
  const poses = new Set();
  g.run(400, { rain: 0.6 }, ({ x, z }) => { assert.ok(g.inside()); poses.add(`${x} ${z}`); });
  assert.ok(poses.size > 10); // he does move about in there
  let left = false;
  g.run(400, {}, () => { left ||= !g.inside(); });
  assert.ok(left);
});

test("snow and a few drops do not bother him, and he does not dither", async () => {
  const g = await garden(0);
  g.run(10, { rain: 0.1 });
  assert.ok(!g.inside());
  g.run(20, { rain: 0.14 });
  g.run(200, { rain: 0.1 }, () => assert.ok(g.inside()));
});

test("out of view he is simply there already", async () => {
  const g = await garden(10, -1); // the greenhouse is behind us
  g.view.fwd = [0, 1]; g.view.side = [1, 0]; g.view.eye[2] = 40;
  g.run(1, {});
  g.run(0.1, { rain: 0.6 });
  assert.ok(g.inside());
});

test("being left behind does not pull him out", async () => {
  const g = await garden(20);
  g.run(12, { rain: 0.6 });
  g.view.eye[2] = 43;
  g.run(120, { rain: 0.6 }, () => assert.ok(g.inside()));
  g.view.eye[2] = 5; g.view.fwd = [0, -1]; g.view.side = [-1, 0];
  g.run(120, { rain: 0.6 }, () => assert.ok(g.inside()));
});

test("petting holds him up only for a moment, even without end", async () => {
  const g = await garden(0);
  g.run(2, {});
  let frame = 0;
  g.run(40, { rain: 0.6 }, () => { if (frame++ % 30 === 0 && !g.inside()) g.percy.pet(); });
  assert.ok(g.inside());
});

test("no sunbeams without sun", async () => {
  const { SUNBEAMS } = await import("../assets/js/ascii/garden/percy.js");
  const g = await garden(20);
  g.run(600, { rain: 0.6, day: 0.1 }, ({ pose }) => assert.notEqual(pose, 6));
  assert.ok(SUNBEAMS.length);
});
