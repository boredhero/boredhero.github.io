import assert from "node:assert/strict";
import test from "node:test";
import { Renderer } from "../assets/js/ascii/renderer.js";

const sources = [["slow"], ["fast"], ["third"], ["last"]];

function fixture() {
  const submitted = [], pending = new Set();
  const renderer = Object.assign(Object.create(Renderer.prototype), {
    built: new Map(),
    parallel: { COMPLETION_STATUS_KHR: 1 },
    compile(name) {
      submitted.push(name);
      pending.add(name);
      this.built.set(name, {});
      return { p: name };
    },
    gl: {
      flush() {},
      isContextLost: () => false,
      getProgramParameter(name, param) {
        assert.equal(param, 1);
        return pending.delete(name);
      },
    },
  });
  return { renderer, submitted, pending };
}

test("startup refills either slot and waits for the last outstanding link", async () => {
  const { renderer, submitted, pending } = fixture();
  const complete = renderer.gl.getProgramParameter;
  let polls = 0;
  renderer.gl.getProgramParameter = (name, param) => {
    assert.ok(pending.size <= 2);
    if (name === "slow" && ++polls < 4) return false;
    return complete(name, param);
  };
  const loading = renderer.compilePrograms(sources);
  // All three fast programs can pass the first one before it finishes.
  assert.deepEqual(submitted, sources.flat());
  assert.deepEqual([...pending], ["slow"]);
  await loading;
  assert.equal(pending.size, 0);
});

test("without parallel queries, startup waits between pairs and leaves the last fence to ready", async () => {
  const { renderer, submitted, pending } = fixture();
  renderer.parallel = null;
  const batches = [];
  renderer.settled = async () => {
    batches.push([...pending]);
    pending.clear();
  };
  const loading = renderer.compilePrograms([...sources, ["fifth"]]);
  assert.deepEqual(submitted, ["slow", "fast"]);
  await loading;
  assert.deepEqual(batches, [["slow", "fast"], ["third", "last"]]);
  assert.deepEqual([...pending], ["fifth"]);
});

test("a reset during a fallback fence stops the old startup queue", async () => {
  const { renderer, submitted } = fixture();
  renderer.parallel = null;
  renderer.settled = async () => { renderer.built = new Map(); };
  await renderer.compilePrograms(sources);
  assert.deepEqual(submitted, ["slow", "fast"]);
});

test("without parallel queries later scene changes still submit all programs together", async () => {
  const { renderer, submitted } = fixture();
  renderer.parallel = null;
  renderer.built.set("existing", {});
  await renderer.compilePrograms(sources);
  assert.deepEqual(submitted, sources.flat());
});

test("later scene changes submit the whole batch before waiting", async () => {
  const { renderer, submitted } = fixture();
  renderer.built.set("existing", {});
  const complete = renderer.gl.getProgramParameter;
  renderer.gl.getProgramParameter = (name, param) => {
    assert.equal(submitted.length, sources.length);
    return complete(name, param);
  };
  await renderer.compilePrograms(sources);
});

test("context loss stops the queue before more programs are submitted", async () => {
  const { renderer, submitted } = fixture();
  let lost = false;
  renderer.gl.isContextLost = () => lost;
  renderer.gl.getProgramParameter = () => false;
  const loading = renderer.compilePrograms(sources);
  lost = true;
  await loading;
  assert.deepEqual(submitted, ["slow", "fast"]);
});
