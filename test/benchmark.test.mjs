import assert from "node:assert/strict";
import test from "node:test";
import { frameStats, graphics, startBenchmark } from "../assets/js/benchmark.js";

test("graphics information is limited to broad categories even with a verbose driver", () => {
  const gl = {
    getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 1 }),
    getParameter: () => "ANGLE (NVIDIA, RTX 3070 Ti 0xDEAD Direct3D11 vs_5_0 ps_5_0, D3D11)",
  };
  assert.deepEqual(graphics(gl), { vendor: "NVIDIA", backend: "D3D11" });
  gl.getParameter = () => "ANGLE (Microsoft, Microsoft Basic Render Driver (0x8C), D3D11)";
  assert.deepEqual(graphics(gl), { vendor: "Software", backend: "D3D11" });
  gl.getParameter = () => { throw Error("private driver details"); };
  assert.deepEqual(graphics(gl), { vendor: "Unknown", backend: "Unknown" });
  gl.getExtension = () => null;
  assert.deepEqual(graphics(gl), { vendor: "Unknown", backend: "Unknown" });
});

test("frame stats describe paced draws without retaining a frame trace", () => {
  assert.equal(frameStats([]), null);
  const gaps = [40, 10, 10, 20];
  assert.deepEqual(frameStats(gaps), { frames: 4, elapsedMs: 80, fps: 50, medianMs: 10, p95Ms: 40 });
  assert.deepEqual(gaps, [40, 10, 10, 20]);
});

function fixture(t) {
  const elements = { details: { open: true }, p: {}, pre: {}, "a": {}, button: {} };
  const panel = Object.assign(new EventTarget(), {
    style: {}, setAttribute() {}, remove() {}, querySelector: name => elements[name],
  });
  const canvas = new EventTarget();
  globalThis.document = Object.assign(new EventTarget(), { createElement: () => panel, body: { append() {} } });
  t.after(() => { delete globalThis.document; });
  const benchmark = startBenchmark(canvas);
  const gl = { getExtension: () => null, isContextLost: () => false };
  const report = () => JSON.parse(elements.pre.textContent);
  return { benchmark, gl, canvas, report, elements };
}

test("a failed startup exposes only safe timings, categories and program numbers", t => {
  const { benchmark, gl, canvas, report, elements } = fixture(t);
  benchmark.linking(gl, true, 1);
  const program = { source: "private shader" };
  benchmark.submitted(program, "card:garden:7", performance.now());
  benchmark.completed(program);
  benchmark.submitted({}, "https://192.0.2.10/?secret", performance.now());
  canvas.dispatchEvent(new Event("webglcontextlost"));
  benchmark.failed(Error("private error details"));
  const data = report();
  assert.equal(data.status, "context-lost");
  assert.equal(data.stage, "linking");
  assert.equal(data.programs[0].cardFamily, 7);
  assert.ok(Number.isInteger(data.programs[0].linkMs));
  assert.equal(data.programs[1].linkMs, null);
  assert.doesNotMatch(JSON.stringify(data), /192\.0|secret|private/);
  assert.equal(elements["a"].textContent, "Download JSON");
});

test("without parallel queries, startup reports queue time and leaves individual durations unknown", async t => {
  const { benchmark, gl, report } = fixture(t);
  benchmark.linking(gl, false, 1);
  benchmark.submitted({}, undefined, performance.now());
  benchmark.linked();
  benchmark.warming();
  benchmark.warmed();
  benchmark.drawing();
  await benchmark.sample({ gl, settled: async () => {} }, { name: "high" }, false);
  const data = report();
  assert.equal(data.status, "paused");
  assert.equal(data.parallelCompletion, false);
  assert.equal(data.programs[0].linkMs, null);
  assert.ok(data.timings.navigationToFirstFrameMs >= 0);
  assert.equal(data.frames, undefined);
});
