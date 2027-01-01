import assert from "node:assert/strict";
import test from "node:test";
import { frameStats, graphics, startBenchmark } from "../assets/js/benchmark.js";

test("graphics information is limited to broad categories even with a verbose driver", () => {
  const gl = {
    RENDERER: 0,
    getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 1 }),
    getParameter: key => key === 0 ? "WebKit WebGL" : "ANGLE (NVIDIA, RTX 3070 Ti 0xDEAD Direct3D11 vs_5_0 ps_5_0, D3D11)",
  };
  assert.deepEqual(graphics(gl), { vendor: "NVIDIA", backend: "D3D11" });
  gl.getParameter = () => "ANGLE (Microsoft, Microsoft Basic Render Driver (0x8C), D3D11)";
  assert.deepEqual(graphics(gl), { vendor: "Software", backend: "D3D11" });
  gl.getParameter = () => { throw Error("private driver details"); };
  assert.deepEqual(graphics(gl), { vendor: "Unknown", backend: "Unknown" });
  gl.getParameter = () => "WebKit WebGL";
  gl.getExtension = () => null;
  assert.deepEqual(graphics(gl), { vendor: "Unknown", backend: "Unknown" });
});

test("frame stats describe paced draws without retaining a frame trace", () => {
  assert.equal(frameStats([]), null);
  const gaps = [40, 10, 10, 20];
  assert.deepEqual(frameStats(gaps), { frames: 4, elapsedMs: 80, fps: 50, medianMs: 10, p95Ms: 40 });
  assert.deepEqual(gaps, [40, 10, 10, 20]);
});

function fixture(t, url) {
  const elements = { details: { open: true }, p: {}, pre: {}, "a": {}, button: {} };
  const panel = Object.assign(new EventTarget(), {
    style: {}, setAttribute() {}, remove() {}, querySelector: name => elements[name],
  });
  const canvas = new EventTarget();
  globalThis.document = Object.assign(new EventTarget(), { createElement: () => panel, body: { append() {} } });
  t.after(() => { delete globalThis.document; });
  const benchmark = startBenchmark(canvas, "high", true, url);
  const gl = { getParameter: () => "WebKit WebGL", getExtension: () => null, isContextLost: () => false };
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

test("graphics categories handle mobile, Metal and software without saving the renderer string", () => {
  for (const [name, vendor, backend] of [
    ["ANGLE (Apple, ANGLE Metal Renderer: Apple M3 Pro)", "Apple", "Metal"],
    ["ANGLE (Qualcomm, Adreno 730, OpenGL ES 3.2)", "Qualcomm", "OpenGL"],
    ["Mali-G715 Vulkan", "ARM", "Vulkan"],
    ["Mesa/X.org, llvmpipe (LLVM 20.1.8, 256 bits)", "Software", "Unknown"],
    ["WebKit WebGL", "Unknown", "Unknown"],
    ["Apple GPU", "Unknown", "Unknown"],
  ]) {
    const gl = { getExtension: () => ({}), getParameter: () => name };
    assert.deepEqual(graphics(gl), { vendor, backend });
  }
});

test("the fallback queue reports each existing fence, including an odd last batch", async t => {
  const { benchmark, gl, report } = fixture(t);
  const { Renderer } = await import("../assets/js/ascii/renderer.js");
  let fences = 0;
  const renderer = Object.assign(Object.create(Renderer.prototype), {
    gl, built: new Map(), parallel: null,
    compile: () => ({ p: {} }), program() {}, async settled() { fences++; },
  });
  await renderer.ready({ body: "", shaders: ["a", "b", "c"] }, benchmark);
  const data = report();
  assert.equal(fences, 3);
  assert.deepEqual(data.batches.map(b => b.programs), [[0, 1], [2, 3], [4]]);
  assert.ok(data.batches.every(b => Number.isInteger(b.elapsedMs) && b.elapsedMs >= 0));
  assert.ok(data.programs.every(p => p.linkMs === null && Number.isInteger(p.submitMs)));
});

test("a coarse clock still counts every draw without inventing frame percentiles", async t => {
  const { benchmark, gl, report } = fixture(t);
  let now = 0;
  t.mock.method(performance, "now", () => now);
  class ExampleRenderer { draw() {} async settled() {} }
  const renderer = Object.assign(new ExampleRenderer(), { gl });
  const quality = { name: "medium" };
  benchmark.drawing();
  await benchmark.sample(renderer, quality, true);
  // A long first draw must not shorten the five-second sample.
  for (let i = 0; i <= 300; i++) {
    now = 3100 + Math.floor(i / 6) * 100;
    renderer.draw({}, quality);
  }
  const data = report();
  assert.equal(data.status, "complete");
  assert.deepEqual(data.frames, { frames: 300, elapsedMs: 5000, fps: 60, medianMs: null, p95Ms: null });
  assert.equal(renderer.draw, ExampleRenderer.prototype.draw);
});

function warmupScene() {
  const visitor = { vertex: "place", fragment: "draw" };
  const cards = {
    art: { vertex: "place", fragment: () => "draw" }, present: () => [3, 0],
    families: 4, wildlife: [visitor], forD3D11() { return this; },
  };
  return { id: "garden", body: "", cards };
}

test("only D3D11 waits between warmup draws, even without a benchmark", async () => {
  const { Renderer } = await import("../assets/js/ascii/renderer.js");
  for (const driver of ["ANGLE (NVIDIA, D3D11)", "ANGLE (AMD, Vulkan)", "ANGLE (Apple, Metal)", "Mali OpenGL ES", null]) {
    const events = [];
    const gl = {
      getExtension: () => driver && { UNMASKED_RENDERER_WEBGL: 1 },
      getParameter: () => driver, isContextLost: () => false,
    };
    const renderer = Object.assign(Object.create(Renderer.prototype), {
      gl, built: new Map(), cards: new Map(), async compilePrograms() {}, program() {},
      cardsOf: () => ({ warm: ids => events.push(ids) }),
      async settled() { events.push("wait"); return true; },
    });
    await renderer.ready(warmupScene());
    assert.deepEqual(events, driver?.includes("D3D11")
      ? ["wait", [3], "wait", [0], "wait", [4], "wait"]
      : ["wait", [3, 0, 4], "wait"]);
  }
});

test("D3D11 records completed warmups and preserves the interrupted family", async t => {
  const { Renderer } = await import("../assets/js/ascii/renderer.js");
  const { gl, benchmark, report, canvas } = fixture(t);
  let now = 0, lost = false;
  t.mock.method(performance, "now", () => now);
  const draws = [];
  gl.isContextLost = () => lost;
  const renderer = Object.assign(Object.create(Renderer.prototype), {
    gl, d3d11: true, built: new Map(), cards: new Map(), async compilePrograms() {}, program() {},
    cardsOf: () => ({ warm: ids => draws.push(...ids) }),
    async settled() {
      now += 8;
      if (draws.length === 2) {
        assert.equal(report().warmups.at(-1).elapsedMs, null);
        lost = true;
      }
      return !lost;
    },
  });
  await renderer.ready(warmupScene(), benchmark);
  canvas.dispatchEvent(new Event("webglcontextlost"));
  benchmark.drawing();
  const data = report();
  assert.deepEqual(draws, [3, 0]);
  assert.equal(data.status, "context-lost");
  assert.equal(data.stage, "warmup");
  assert.equal(data.stageElapsedMs, 16);
  assert.equal(data.timings.cardWarmupMs, undefined);
  assert.equal(data.activeWarmupMs, 8);
  assert.deepEqual(data.warmups, [{ cardFamily: 3, submitMs: 0, elapsedMs: 8 }, { cardFamily: 0, submitMs: 0, elapsedMs: null }]);
});

test("a failed fence or replaced context cannot complete a family or submit the next", async t => {
  const { Renderer } = await import("../assets/js/ascii/renderer.js");
  const { gl, benchmark, report } = fixture(t);
  const draws = [];
  Object.assign(gl, {
    ALREADY_SIGNALED: 1, CONDITION_SATISFIED: 2, WAIT_FAILED: 3, TIMEOUT_EXPIRED: 4,
    fenceSync: () => ({}), flush() {}, deleteSync() {},
    clientWaitSync: () => draws.length ? gl.WAIT_FAILED : gl.ALREADY_SIGNALED,
  });
  const renderer = Object.assign(Object.create(Renderer.prototype), {
    gl, d3d11: true, built: new Map(), cards: new Map(), async compilePrograms() {}, program() {},
    cardsOf: () => ({ warm: ids => draws.push(...ids) }),
  });
  await assert.rejects(renderer.ready(warmupScene(), benchmark), /fence failed/);
  benchmark.failed();
  assert.equal(report().warmups.length, 1);
  assert.equal(report().warmups[0].cardFamily, 3);
  assert.equal(report().warmups[0].elapsedMs, null);
  assert.deepEqual(draws, [3]);
  draws.length = 0;
  gl.clientWaitSync = () => {
    if (draws.length) renderer.built = new Map();
    return gl.CONDITION_SATISFIED;
  };
  await renderer.ready(warmupScene());
  assert.deepEqual(draws, [3]);
});

test("successful warmup adds family durations only to D3D11 reports", async t => {
  const { Renderer } = await import("../assets/js/ascii/renderer.js");
  for (const d3d11 of [true, false]) {
    const { gl, benchmark, report } = fixture(t);
    const renderer = Object.assign(Object.create(Renderer.prototype), {
      gl, d3d11, built: new Map(), cards: new Map(), async compilePrograms() {}, program() {},
      cardsOf: () => ({ warm() {} }), async settled() { return true; },
    });
    await renderer.ready(warmupScene(), benchmark);
    const data = report();
    assert.ok(Number.isInteger(data.timings.cardWarmupMs));
    if (d3d11) {
      assert.deepEqual(data.warmups.map(w => w.cardFamily), [3, 0, 4]);
      assert.ok(data.warmups.every(w => Number.isInteger(w.elapsedMs) && w.elapsedMs >= w.submitMs));
      assert.equal(data.activeWarmupMs, undefined);
    } else assert.equal("warmups" in data, false);
  }
});

test("a partial report distinguishes the ongoing wait and freezes elapsed time on loss", t => {
  let now = 20;
  t.mock.method(performance, "now", () => now);
  const { benchmark, gl, canvas, report, elements } = fixture(t, "https://192.0.2.40/assets/js/background.js?v=0123456789abcdef");
  benchmark.linking(gl, true, 1);
  now = 50;
  const program = {};
  benchmark.submitted(program, "card:garden:10", 45);
  benchmark.completed(program);
  benchmark.linked();
  benchmark.warming();
  benchmark.warmingFamily(10, { family: 4, private: "secret" });
  now = 56;
  benchmark.warmupSubmitted();
  now = 106;
  elements.details.ontoggle();
  const data = report();
  assert.equal(data.version, 2);
  assert.equal(data.rendererBuild, "0123456789abcdef");
  assert.equal(data.initialQuality, "high");
  assert.equal(data.autoQuality, true);
  assert.equal(data.timings.navigationToLinkMs, 20);
  assert.equal(data.programs[0].startMs, 25);
  assert.equal(data.programs[0].submitMs, 5);
  assert.equal(data.activeWarmupMs, 56);
  assert.deepEqual(data.warmups, [{ cardFamily: 10, artwork: "herbs", submitMs: 6, elapsedMs: null }]);
  assert.doesNotMatch(JSON.stringify(data), /secret|192\.0|https|assets/);
  now = 150;
  canvas.dispatchEvent(new Event("webglcontextlost"));
  now = 5000;
  elements.details.ontoggle();
  assert.equal(report().navigationElapsedMs, 150);
  assert.equal(report().activeWarmupMs, 100);
  assert.equal(report().warmups[0].elapsedMs, null);
});

test("first frame uses the existing wait and records changes during adaptive sampling", async t => {
  let now = 10, waits = 0;
  t.mock.method(performance, "now", () => now);
  const { benchmark, report, gl } = fixture(t, "https://example.com/assets/js/background.js?v=0123456789abcdef&private=data");
  class ExampleRenderer {
    draw() {}
    async settled() { waits++; now += 200; return true; }
  }
  const renderer = Object.assign(new ExampleRenderer(), { gl });
  benchmark.drawing();
  now += 45;
  await benchmark.sample(renderer, { name: "high" }, true);
  now += 1000;
  renderer.draw({}, { name: "high" });
  now += 2100;
  renderer.draw({}, { name: "medium" });
  now += 2900;
  renderer.draw({}, { name: "medium" });
  const data = report();
  assert.equal(waits, 1);
  assert.equal(data.status, "complete");
  assert.equal(data.rendererBuild, undefined);
  assert.equal(data.timings.firstDrawSubmitMs, 45);
  assert.equal(data.timings.firstDrawWaitMs, 200);
  assert.equal(data.timings.firstDrawMs, 245);
  assert.deepEqual(data.qualityChanges, [{ atMs: 3100, quality: "medium" }]);
  assert.equal(data.finalQuality, "medium");
  assert.equal(renderer.draw, ExampleRenderer.prototype.draw);
});

test("a failed first-frame fence never claims the garden finished drawing", async t => {
  const { benchmark, report, gl } = fixture(t);
  benchmark.drawing();
  await benchmark.sample({ gl, settled: async () => false }, { name: "high" }, true);
  assert.equal(report().status, "failed");
  assert.equal(report().stage, "first-draw");
  assert.equal(report().timings.navigationToFirstFrameMs, undefined);
  assert.ok(Number.isInteger(report().timings.firstDrawSubmitMs));
});

test("D3D11 artwork names follow the garden program table, including wildlife", async t => {
  globalThis.location = { search: "" };
  t.after(() => { delete globalThis.location; });
  const { default: garden } = await import("../assets/js/ascii/scenes/garden.js");
  const { benchmark, report } = fixture(t);
  const { programs } = garden.cards.forD3D11();
  benchmark.warming();
  for (const [i, program] of programs.entries()) {
    benchmark.warmingFamily(i, program);
    benchmark.warmupSubmitted();
    benchmark.warmedFamily();
  }
  benchmark.warmed();
  const names = report().warmups.map(w => w.artwork);
  assert.deepEqual(names.slice(1, 8).sort(), ["blackberry", "blueberry", "goldraspberry", "raspberry", "redraspberry", "strawberry", "tomato"]);
  assert.deepEqual(names.slice(8), ["field", "market", "herbs", "greens", "beans", "peppers", "decor", "percy", "birds", "fox"]);
});
