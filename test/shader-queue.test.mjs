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

test("without parallel completion queries all links start without polling", async () => {
  const { renderer, submitted, pending } = fixture();
  renderer.parallel = null;
  await renderer.compilePrograms(sources);
  assert.deepEqual(submitted, sources.flat());
  assert.equal(pending.size, sources.length);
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
