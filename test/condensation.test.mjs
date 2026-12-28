import assert from "node:assert/strict";
import test from "node:test";
import { condensation } from "../assets/js/ascii/garden/condensation.js";

globalThis.location ??= { search: "" };
const { default: garden } = await import("../assets/js/ascii/scenes/garden.js");
const day = [0, 1, 0, 0], dawn = [1, 0, 0, 0], night = [0, 0, 0, 1];
const dry = { fog: 0, rain: 0, wet: 0, snow: 0 };
const amount = (sky, air = {}, winter = 0) => condensation({ sky, time: 0 }, { ...dry, ...air }, winter)[0];

test("the glass fogs up overnight and clears in the summer sun", () => {
  assert.equal(amount(day), 0);
  assert.ok(amount(night) > amount(day));
  assert.ok(amount(dawn) > amount(night));
  assert.ok(amount(day, {}, 1) > amount(day));
  assert.ok(amount(day, { snow: 0.8 }, 1) > amount(day, {}, 1));
  assert.equal(amount(dawn, { wet: 1, rain: 1 }, 1), 1);
});

test("a shower leaves moisture behind, and fog can form without rain", () => {
  const clearing = amount(day, { wet: 1 });
  assert.ok(amount(day, { wet: 1, rain: 0.8 }) > clearing);
  assert.ok(clearing > amount(day, { wet: 0.2 }));
  assert.ok(amount(day, { fog: 0.7 }) > amount(day));
});

test("the scene uses the garden clock and holds the drops still with reduced motion", () => {
  const view = { eye: [1.9, 1.42, 15.8], target: [1.9, 1.42, 21] };
  const frame = (time, calm) => garden.uniforms({
    sky: dawn, hour: 6.5, date: new Date(2027, 6, 22), halfWidth: 1.8, pointer: [0, 0], step: 0, time, calm,
  }, view).uCondensation;
  assert.deepEqual(frame(20, false), [1, 20]);
  assert.deepEqual(frame(21, false), [1, 21]);
  assert.deepEqual(frame(20, true), frame(21, true));
  assert.equal(frame(21, true)[0], 1);
});
