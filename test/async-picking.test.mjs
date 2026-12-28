import assert from "node:assert/strict";
import test from "node:test";
import { Cards } from "../assets/js/ascii/cards.js";

// Stand in for WebGL so a test can delay a fence across draws or fail it.
function setup(t) {
  const fences = [], live = new Set(), timers = new Map();
  t.mock.method(globalThis, "setTimeout", fn => { timers.set(fn, fn); return fn; });
  t.mock.method(globalThis, "clearTimeout", id => timers.delete(id));
  let bound, id = 0;
  const gl = {
    TIMEOUT_EXPIRED: 1, WAIT_FAILED: 2, CONDITION_SATISFIED: 3,
    createBuffer() { const buffer = {}; live.add(buffer); return buffer; },
    bindBuffer(_, buffer) { bound = buffer; },
    bufferData() {}, flush() {}, isContextLost() { return false; },
    fenceSync() {
      const fence = { status: this.TIMEOUT_EXPIRED };
      fences.push(fence);
      live.add(fence);
      return fence;
    },
    clientWaitSync(fence, flags, timeout) {
      assert.equal(flags, 0);
      assert.equal(timeout, 0);
      return fence.status;
    },
    getBufferSubData(_, offset, pixels) { pixels.set([bound.id, 0, 1, 255]); },
    deleteBuffer(buffer) { assert.ok(live.delete(buffer)); },
    deleteSync(fence) { assert.ok(live.delete(fence)); },
  };
  const renderer = { gl, cell: [5, 9], cols: 12, rows: 12 };
  const cards = Object.assign(Object.create(Cards.prototype), {
    renderer, out: {}, picks: [], eye: [0, 1, 0],
    scene: { cards: { reachAt: ([x]) => () => x === 0, inReach: () => false } },
    read(area, target, offset) {
      assert.equal(target, null);
      assert.equal(offset, 0);
      bound.id = ++id;
    },
  });
  const tick = () => {
    assert.equal(timers.size, 1);
    timers.keys().next().value();
  };
  const clean = () => {
    assert.equal(timers.size, 0);
    assert.equal(live.size, 0);
    assert.equal(cards.picks.length, 0);
    assert.equal(bound, null);
  };
  return { cards, gl, fences, tick, clean };
}

test("rapid taps resolve in order with their original reach and grid, independent of hover", t => {
  const { cards, gl, fences, tick, clean } = setup(t);
  const taps = [], tap = hits => taps.push(hits);
  cards.pick(2.5, 4.5, 1, tap);
  cards.pick(2.5, 4.5, 1, tap);
  let hover;
  cards.ask(2.5, 4.5, 1, found => { hover = found; });
  cards.answer();
  cards.eye[0] = 4;
  cards.renderer.cell[0] = 12;
  fences[1].status = fences[2].status = gl.CONDITION_SATISFIED;
  tick();
  cards.answer();
  assert.deepEqual(hover, []);
  assert.deepEqual(taps, []);
  fences[0].status = gl.CONDITION_SATISFIED;
  cards.drain();
  assert.deepEqual(taps, [1, 2].map(id => [{ id, part: 1, away: 0 }]));
  clean();
});

test("a failed fence does not block later taps and leaving cancels outstanding work", t => {
  const { cards, gl, fences, tick, clean } = setup(t);
  const ids = [], done = hits => ids.push(hits[0].id);
  cards.pick(2.5, 4.5, 1, done);
  cards.pick(2.5, 4.5, 1, done);
  fences[0].status = gl.WAIT_FAILED;
  fences[1].status = gl.CONDITION_SATISFIED;
  tick();
  assert.deepEqual(ids, [2]);
  clean();
  cards.pick(2.5, 4.5, 1, done);
  tick();
  cards.cancelPicks();
  assert.deepEqual(ids, [2]);
  clean();
});
