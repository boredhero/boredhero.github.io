// Loaded only for ?benchmark=1. Report elapsed times and fixed categories only.
// Never serialize WebGL objects, driver strings, shader source or exception messages.
export function graphics(gl) {
  let name = "";
  try {
    // Firefox already provides a sanitized renderer without the debug extension.
    name = gl.getParameter(gl.RENDERER) || "";
    if (!name || name === "WebKit WebGL") {
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      if (info) name = gl.getParameter(info.UNMASKED_RENDERER_WEBGL) || "";
    }
    // WebKit can return this placeholder even on non-Apple hardware.
    if (name === "Apple GPU") name = "";
  } catch { /* The browser may withhold renderer information. */ }
  const vendor = /SwiftShader|Basic Render Driver|llvmpipe|softpipe|Software Rasterizer/i.test(name) ? "Software"
    : /NVIDIA/i.test(name) ? "NVIDIA" : /AMD|Radeon/i.test(name) ? "AMD"
    : /Intel/i.test(name) ? "Intel" : /Apple/i.test(name) ? "Apple"
    : /ARM|Mali/i.test(name) ? "ARM" : /Qualcomm|Adreno/i.test(name) ? "Qualcomm" : "Unknown";
  const backend = /Direct3D11|D3D11/i.test(name) ? "D3D11" : /Metal/i.test(name) ? "Metal"
    : /Vulkan/i.test(name) ? "Vulkan" : /OpenGL/i.test(name) ? "OpenGL" : "Unknown";
  return { vendor, backend };
}

export function frameStats(gaps) {
  if (!gaps.length) return null;
  const elapsed = gaps.reduce((sum, ms) => sum + ms, 0);
  if (!elapsed) return null;
  // Privacy rounding can give several draws the same timestamp. Count them
  // all for FPS, but don't present those clock ticks as frame percentiles.
  const sorted = gaps.includes(0) ? null : [...gaps].sort((a, b) => a - b);
  const percentile = p => sorted && Math.round(sorted[Math.ceil(p * gaps.length) - 1] * 10) / 10;
  return {
    frames: gaps.length, elapsedMs: Math.round(elapsed),
    fps: Math.round(gaps.length * 10000 / elapsed) / 10,
    medianMs: percentile(0.5), p95Ms: percentile(0.95),
  };
}

// The program table maps D3D11 batch numbers back to the original artwork.
const families = ["leafy", "fruiting", "field", "market", "herbs", "greens", "beans", "peppers", "decor", "percy", "birds", "fox"];
const fruit = { 1: "tomato", 10: "strawberry", 20: "blackberry", 21: "blueberry", 22: "raspberry", 23: "redraspberry", 24: "goldraspberry" };

export function startBenchmark(canvas, initialQuality, autoQuality, rendererURL) {
  const panel = document.createElement("aside");
  panel.setAttribute("aria-label", "Garden benchmark");
  panel.style.cssText = `position:fixed;z-index:101;bottom:max(1rem,env(safe-area-inset-bottom));
    right:max(1rem,env(safe-area-inset-right));width:min(23rem,100vw - 2rem);
    max-height:80dvh;overflow:auto;overscroll-behavior:contain;user-select:text;
    padding:1rem 1.2rem;background:var(--plum-black);border:1px solid var(--line);
    border-radius:1rem;box-shadow:0 5px 28px #0006;font:1rem/1.45 var(--sans)`;
  panel.innerHTML = `
    <button type="button" aria-label="Close benchmark" style="float:right;border:0;background:none;color:inherit;cursor:pointer;font-size:1.4rem">×</button>
    <strong style="font:600 1rem var(--mono);color:var(--accent)">Garden benchmark</strong>
    <p role="status" style="margin:.6rem 0">Starting the garden…</p>
    <div style="color:var(--lavender);font-size:.9rem">Only timings, graphics type, render settings and site build. Nothing is uploaded. You choose whether to share the file.</div>
    <details style="margin:.75rem 0">
      <summary style="cursor:pointer">Preview JSON</summary>
      <pre style="font: .8rem/1.5 var(--mono);white-space:pre-wrap;overflow-wrap:anywhere"></pre>
    </details>
    <a download="garden-benchmark.json" style="display:inline-block;cursor:pointer;background:var(--cream);color:var(--ink);padding:.6rem 1rem;border-radius:.5rem;font-weight:600;text-decoration:none">Save progress</a>`;
  const status = panel.querySelector("p"), save = panel.querySelector("a");
  const preview = panel.querySelector("pre"), details = panel.querySelector("details");
  for (const type of ["pointerdown", "click"]) panel.addEventListener(type, event => event.stopPropagation());
  document.body.append(panel);

  // The Pages build already versions the same script for every visitor.
  const rendererBuild = /\/assets\/js\/background\.js\?v=([a-f0-9]{16})$/.exec(rendererURL)?.[1];
  const report = {
    version: 2, status: "running", stage: "startup", rendererBuild,
    initialQuality, autoQuality, timings: {}, programs: [],
  };
  const pending = new Map(), gaps = [];
  const elapsed = start => Math.round(performance.now() - start);
  let started = performance.now(), familyStart, stopped, timeout, restore, sceneIndex, batch;
  const running = () => report.status === "running";
  function json() {
    const now = stopped ?? performance.now();
    const progress = { navigationElapsedMs: Math.round(now) };
    if (report.status !== "complete") progress.stageElapsedMs = Math.round(now - started);
    if (familyStart !== undefined) progress.activeWarmupMs = Math.round(now - familyStart);
    return JSON.stringify({ ...report, ...progress }, null, 2) + "\n";
  }
  const refresh = () => { if (details.open) preview.textContent = json(); };
  details.ontoggle = refresh;
  save.href = "#";
  save.onclick = () => {
    const text = json();
    if (details.open) preview.textContent = text;
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    save.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };

  function stage(name, text) {
    report.stage = name;
    started = performance.now();
    status.textContent = text;
    refresh();
  }
  function finish(result, message) {
    if (!running()) return;
    report.status = result;
    stopped = performance.now();
    clearTimeout(timeout);
    restore?.();
    pending.clear();
    canvas.removeEventListener("webglcontextlost", lost);
    document.removeEventListener("visibilitychange", visibility);
    status.textContent = message;
    save.textContent = "Download JSON";
    refresh();
  }
  const lost = () => finish("context-lost", "Graphics stopped. You can save the partial report.");
  const visibility = () => {
    if (document.hidden) finish("interrupted", "The tab was hidden. Reload for a fresh run.");
  };
  canvas.addEventListener("webglcontextlost", lost);
  document.addEventListener("visibilitychange", visibility);
  panel.querySelector("button").onclick = () => { finish("cancelled", ""); panel.remove(); };

  // Only for the fallback queue. Time the renderer's existing fences without
  // polling link status or assuming one program took the whole batch.
  function batchSettled() {
    if (!running() || !batch) return;
    report.batches.push({ programs: batch.programs, elapsedMs: elapsed(batch.start) });
    batch = undefined;
    refresh();
  }

  return {
    batchSettled, lost,
    linking(gl, parallel, textPrograms) {
      if (!running()) return;
      sceneIndex = textPrograms;
      report.graphics = graphics(gl);
      report.parallelCompletion = parallel;
      if (!parallel) report.batches = [];
      stage("linking", "Preparing shaders…");
      report.timings.navigationToLinkMs = Math.round(started);
    },
    submitted(program, key, start) {
      if (!running()) return;
      const submitMs = elapsed(start);
      // The renderer only supplies a key for cards. Keep just the family number.
      const card = /^card:[a-z]+:(\d+)$/.exec(key);
      const index = report.programs.length;
      const kind = card ? "card" : index < sceneIndex ? "text" : index === sceneIndex ? "scene" : "effect";
      const entry = { index, kind, startMs: Math.round(start - started), submitMs, linkMs: null };
      if (card) entry.cardFamily = Number(card[1]);
      report.programs.push(entry);
      if (report.parallelCompletion) pending.set(program, { entry, start });
      else {
        batch ??= { start, programs: [] };
        batch.programs.push(index);
      }
      refresh();
    },
    completed(program) {
      const item = pending.get(program);
      if (!item) return;
      item.entry.linkMs = elapsed(item.start);
      pending.delete(program);
      refresh();
    },
    linked() {
      if (!running()) return;
      report.timings.linkQueueMs = elapsed(started);
      batchSettled(); // ready() waits for the final batch.
      pending.clear();
      stage("setup", "Preparing the scene…");
    },
    warming() { if (running()) stage("warmup", "Warming up the garden artwork…"); },
    warmingFamily(cardFamily, program) {
      if (!running()) return;
      const artwork = program && (fruit[program.shape] ?? families[program.family]);
      (report.warmups ??= []).push({ cardFamily, artwork, elapsedMs: null });
      familyStart = performance.now();
      refresh();
    },
    warmupSubmitted() {
      if (running()) report.warmups.at(-1).submitMs = elapsed(familyStart);
    },
    warmedFamily() {
      if (!running()) return;
      report.warmups.at(-1).elapsedMs = elapsed(familyStart);
      familyStart = undefined;
      refresh();
    },
    warmed() {
      if (!running()) return;
      report.timings.cardWarmupMs = elapsed(started);
      stage("setup", "Preparing the scene…");
    },
    drawing() { if (running()) stage("first-draw", "Drawing the first frame…"); },
    failed() { finish("failed", "The garden could not start. You can save the partial report."); },
    async sample(renderer, quality, playing) {
      if (!running()) return;
      try {
        // paint() has returned. Time the existing wait without another GPU query.
        report.timings.firstDrawSubmitMs = elapsed(started);
        const complete = await renderer.settled(4);
        if (!running()) return;
        if (renderer.gl.isContextLost()) return lost();
        if (complete === false) return finish("failed", "First frame wait failed. You can save the partial report.");
        report.timings.firstDrawMs = elapsed(started);
        report.timings.firstDrawWaitMs = report.timings.firstDrawMs - report.timings.firstDrawSubmitMs;
        report.timings.navigationToFirstFrameMs = Math.round(performance.now());
        report.quality = quality.name;
        if (document.hidden) return visibility();
        if (!playing) return finish("paused", "Animation paused. Startup timings are ready.");
        stage("frames", "Measuring frame rate. Keep this tab visible for six seconds.");
        const draw = renderer.draw, scene = renderer.scene;
        let first, previous, lastQuality = quality.name;
        // Observe actual paced draws after a second to settle. Leave the normal frame loop alone.
        renderer.draw = function (state, level) {
          const now = performance.now();
          draw.call(this, state, level);
          if (this.scene !== scene) return finish("interrupted", "Scene changed. Reload for a fresh run.");
          if (level.name !== lastQuality) {
            lastQuality = level.name;
            (report.qualityChanges ??= []).push({ atMs: Math.round(now - started), quality: lastQuality });
          }
          if (now - started < 1000) return;
          first ??= now;
          if (previous !== undefined) gaps.push(now - previous);
          previous = now;
          if (now - first >= 5000) {
            report.finalQuality = level.name;
            report.frames = frameStats(gaps);
            finish("complete", `First frame in ${(report.timings.navigationToFirstFrameMs / 1000).toFixed(2)} s · ${report.frames.fps} fps`);
          }
        };
        restore = () => { delete renderer.draw; };
        timeout = setTimeout(() => finish("interrupted", "Too few frames. Startup timings are ready."), 15000);
      } catch { finish("failed", "Measurement stopped. You can save the partial report."); }
    },
  };
}
