import assert from "node:assert/strict";
import test from "node:test";
import { LookDrag } from "../assets/js/look.js";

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

test("mouse flicks and portfolio touch flicks still glide", () => {
  for (const pointerType of ["mouse", "touch"]) {
    const drag = new LookDrag();
    const roaming = pointerType === "mouse";
    drag.start({ ...swipe, pointerType });
    const delta = drag.move({ ...moved, pointerType }, 0.01, roaming);
    assert.equal(delta.pitch, roaming ? 0.1 : 0);
    drag.release({ ...up, pointerType }, roaming);
    assert.ok(drag.speed > 0);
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
