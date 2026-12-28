import assert from "node:assert/strict";
import test from "node:test";
import { Renderer } from "../assets/js/ascii/renderer.js";

const across = (scene, open, width = 1600, height = 900) => {
  const renderer = Object.assign(Object.create(Renderer.prototype), { canvas: { width, height }, scene, open });
  renderer.frame();
  return renderer.center[0] / width;
};

test("the garden is centered while playing, and other views leave room for the text", () => {
  const garden = { play: {} }, skyline = {};
  assert.equal(across(garden, true), 0.5);
  assert.equal(across(garden, false), 0.63);
  assert.equal(across(skyline, true), 0.63);
  assert.equal(across(garden, true, 430, 900), 0.5);
});
