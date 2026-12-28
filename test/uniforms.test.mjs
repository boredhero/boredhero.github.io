import assert from "node:assert/strict";
import test from "node:test";
import { Renderer } from "../assets/js/ascii/renderer.js";

function fixture(...names) {
  const calls = [];
  const gl = {
    LINK_STATUS: 1, ACTIVE_UNIFORMS: 2,
    getProgramParameter(p, which) { return which === this.LINK_STATUS || names.length; },
    getActiveUniform(p, i) { return { name: names[i] }; },
    getUniformLocation(p, name) { return { name }; },
  };
  const program = Renderer.prototype.program.call({ gl, compile: () => ({ p: {} }) });
  for (const method of ["uniform1f", "uniform2f", "uniform3f", "uniform4f", "uniform4fv"]) {
    gl[method] = (location, ...values) => calls.push([method, location.name, ...values]);
  }
  const send = values => Renderer.prototype.setUniforms.call({ gl }, program, values);
  return { calls, send };
}

test("a shared frame sends only the program's own active scalar and vector values", () => {
  const { calls, send } = fixture("uNight", "uHidden", "uEye", "uGust", "uCell", "uInherited");
  const frame = Object.create({ uInherited: [1] });
  frame.hasOwnProperty = null;
  Object.defineProperty(frame, "uHidden", { value: [2] });
  Object.assign(frame, { uEye: [2, -0.5, 3], uNight: [0], uCell: [4, 8], uGust: [-1, 0, 5, 0.3] });
  Object.defineProperty(frame, "uInactive", { enumerable: true, get() { assert.fail("read an inactive uniform"); } });
  send(frame);
  assert.deepEqual(calls, [
    ["uniform3f", "uEye", 2, -0.5, 3], ["uniform1f", "uNight", 0],
    ["uniform2f", "uCell", 4, 8], ["uniform4f", "uGust", -1, 0, 5, 0.3],
  ]);
});

test("optional prints can appear, change length and disappear without stale uploads", () => {
  const { calls, send } = fixture("uPrintCount", "uPrints[0]");
  const prints = new Float32Array(16);
  const one = prints.subarray(0, 8);
  send({ uPrintCount: [0] });
  send({ uPrintCount: [1], uPrints: one });
  send({ uPrintCount: [2], uPrints: prints });
  send({ uPrintCount: [0] });
  assert.deepEqual(calls, [
    ["uniform1f", "uPrintCount", 0],
    ["uniform1f", "uPrintCount", 1], ["uniform4fv", "uPrints", one],
    ["uniform1f", "uPrintCount", 2], ["uniform4fv", "uPrints", prints],
    ["uniform1f", "uPrintCount", 0],
  ]);
  assert.equal(calls[2][2], one);
  assert.equal(calls[4][2], prints);
});
