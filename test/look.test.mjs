import assert from "node:assert/strict";
import test from "node:test";
import { LookDrag, GardenHover } from "../assets/js/look.js";

const swipe = { pointerId: 2, pointerType: "touch", clientX: 300, clientY: 250, timeStamp: 100 };
const pad = { ...swipe, pointerId: 1, clientX: 80, clientY: 720 };
const moved = { ...swipe, clientX: 280, clientY: 260, timeStamp: 120 };
const up = { ...moved, type: "pointerup", timeStamp: 130 };

test("a pad finger cannot take over, move or end a camera swipe", () => {
  const drag = new LookDrag();
  drag.start(swipe);
  drag.start(pad);
  assert.equal(drag.move({ ...pad, clientX: 85 }, 0.01, true), undefined);
  assert.equal(drag.release({ ...pad, type: "pointerup" }, true), undefined);
  assert.equal(drag.release({ ...pad, type: "lostpointercapture" }, true), undefined);
  assert.deepEqual(drag.move(moved, 0.01, true), { turn: 0.2, pitch: 0.1 });
  assert.equal(drag.travelled, 30);
  assert.ok(drag.speed > 0);
  drag.release(up, true);
  assert.equal(drag.speed, 0);
  assert.equal(drag.active, false);
});

test("canceling a look clears momentum and allows a fresh swipe", () => {
  for (const type of ["pointercancel", "lostpointercapture", "blur"]) {
    const drag = new LookDrag();
    drag.start(swipe);
    drag.move(moved, 0.01, false);
    if (type === "blur") drag.cancel();
    else drag.release({ ...up, type }, false);
    assert.equal(drag.speed, 0);
    assert.equal(drag.active, false);
    drag.start(pad);
    assert.deepEqual(drag.move({ ...pad, clientX: 81 }, 1, true), { turn: -1, pitch: 0 });
  }
});

test("flicks glide while reading, but in play the view stops when you let go", () => {
  for (const pointerType of ["mouse", "touch"]) for (const roaming of [false, true]) {
    const drag = new LookDrag();
    drag.start({ ...swipe, pointerType });
    const delta = drag.move({ ...moved, pointerType }, 0.01, roaming);
    assert.equal(delta.pitch, roaming || pointerType === "mouse" ? 0.1 : 0);
    drag.release({ ...up, pointerType }, roaming);
    assert.equal(drag.speed > 0, !roaming);
  }
});

test("a short Safari tap survives unrelated touches but a swipe cannot become a tap", () => {
  const drag = new LookDrag();
  drag.start(swipe, true);
  drag.move(pad, 0.01, true);
  assert.equal(drag.release({ ...up, clientX: 300, clientY: 251 }, true).tap, true);
  drag.start(swipe, true);
  drag.move(moved, 0.01, true);
  assert.equal(drag.release({ ...swipe, type: "pointerup", timeStamp: 140 }, true).tap, false);
});

test("walking clears a stationary pointer's hint and checks once after settling", () => {
  const requests = [], shown = [];
  const hover = new GardenHover((x, y, done) => requests.push(done), value => shown.push(value));
  hover.move(120, 250);
  hover.frame(0, 0, 0, 0);
  requests[0]([{}]);
  for (let t = 10; t <= 500; t += 10) hover.frame(t, t / 500, 0, 0);
  assert.deepEqual(shown, [true, false]);
  assert.equal(requests.length, 1);
  hover.frame(560, 1, 0, 0);
  requests[1]([]);
  hover.frame(700, 1, 0, 0);
  assert.equal(requests.length, 2);
  hover.frame(710, 2, 0, 0);
  hover.frame(800, 2, 0, 0);
  requests[2]([{}]);
  assert.equal(shown.at(-1), true);
});

test("hover keeps the last mouse position and ignores stale GPU replies", () => {
  const requests = [], shown = [];
  const hover = new GardenHover((x, y, done) => requests.push({ x, y, done }), value => shown.push(value));
  hover.move(1, 2);
  hover.frame(0, 0, 0, 0);
  hover.move(3, 4);
  hover.frame(10, 0, 0, 0);
  hover.move(5, 6);
  hover.frame(61, 0, 0, 0);
  assert.equal(requests.length, 2);
  assert.deepEqual([requests[1].x, requests[1].y], [5, 6]);
  requests[0].done([{}]);
  assert.deepEqual(shown, []);
  hover.frame(80, 0, 0.2, 0);
  requests[1].done([{}]);
  assert.equal(shown.at(-1), false);
  hover.frame(150, 0, 0.2, 0);
  hover.clear();
  requests[2].done([{}]);
  assert.equal(shown.at(-1), false);
});

test("a stationary pointer waits for the jump to settle before checking the new view", () => {
  const checks = [], shown = [];
  const hover = new GardenHover((x, y, done) => checks.push(done), active => shown.push(active));
  hover.move(30, 70);
  hover.frame(0, 0, 0, 0, 0);
  hover.frame(20, 0, 0, 0, 0.1);
  checks[0](["old target"]);
  assert.deepEqual(shown, [false]);
  hover.frame(250, 0, 0, 0, 0.55);
  hover.frame(410, 0, 0, 0, 0.34);
  assert.equal(checks.length, 1);
  hover.frame(500, 0, 0, 0, 0.34);
  checks[1](["new target"]);
  assert.deepEqual(shown, [false, true]);
});
