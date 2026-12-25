import assert from "node:assert/strict";
import test from "node:test";
import { GRID, prepareFoliage } from "../assets/js/ascii/garden/foliage.js";

const url = new URL("https://example.org/assets/js/foliage-worker.js?v=abc123");
const sizes = [0.5, 0, 0.25];
const bytes = new Uint8Array(GRID[0] * GRID[1] * GRID[2]);

function withWorker(t, factory) {
  const original = globalThis.Worker;
  globalThis.Worker = factory;
  t.after(() => {
    if (original === undefined) delete globalThis.Worker;
    else globalThis.Worker = original;
  });
}

test("a worker result must match the grid, the worker version and the current season", (t) => {
  let worker;
  withWorker(t, class {
    constructor(url, options) {
      worker = this;
      this.url = url.href;
      this.options = options;
    }
    postMessage(value) { this.input = value; }
    terminate() { this.stopped = true; }
  });

  const job = prepareFoliage(url, sizes);
  assert.equal(worker.url, "https://example.org/assets/js/foliage-worker.js?v=abc123");
  assert.equal(worker.options.type, "module");
  assert.deepEqual(worker.input, sizes);
  assert.equal(job.take(sizes), undefined);
  worker.onmessage({ data: bytes });
  assert.equal(job.take([...sizes]), bytes);
  assert.equal(job.take([0.3, 0, 0.25]), undefined);
  assert.equal(job.take([0.5]), undefined);
  assert.ok(worker.stopped);

  const invalid = prepareFoliage(url, sizes);
  worker.onmessage({ data: new Uint8Array(3) });
  assert.equal(invalid.take(sizes), undefined);
  assert.ok(worker.stopped);
});

test("blocked, failed and late workers leave the page free to calculate locally", (t) => {
  let worker, blocked = true;
  withWorker(t, class {
    constructor() {
      if (blocked) throw new Error("blocked");
      worker = this;
      this.stops = 0;
    }
    postMessage() {}
    terminate() { this.stops++; }
  });
  assert.equal(prepareFoliage(url, sizes), undefined);
  blocked = false;
  for (const event of ["onerror", "onmessageerror", null]) {
    const job = prepareFoliage(url, sizes);
    if (event) worker[event]();
    assert.equal(job.take(sizes), undefined);
    job.stop();
    assert.equal(worker.stops, 1);
  }
});
