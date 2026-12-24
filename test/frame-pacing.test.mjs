import assert from "node:assert/strict";
import test from "node:test";
import { FramePacer } from "../assets/js/ascii/quality.js";

test("walking draws at even refresh intervals, including with rounded timestamps", () => {
  const cases = [
    [48, 1], [60, 1], [90, 1], [119.88, 1], [120, 1],
    [144, 2], [165, 2], [180, 2], [240, 2], [360, 3],
  ];
  for (const [hz, ticks] of cases) {
    for (const timestamp of [ms => ms, Math.round]) {
      const pacer = new FramePacer(0, true);
      let last = 0;
      let draws = 0;
      for (let i = 1; i <= 360; i++) {
        if (!pacer.next(timestamp(i * 1000 / hz), 60)) continue;
        if (i > 60) {
          assert.equal(i - last, ticks, `${hz} Hz`);
          draws++;
        }
        last = i;
      }
      assert.equal(draws, 300 / ticks);
    }
  }
});

test("background and Light keep the original limiter", () => {
  for (const [walking, fps] of [[false, 60], [false, 30], [true, 30]]) {
    const pacer = new FramePacer(0, walking);
    let last = 0;
    for (const hz of [90, 120, 144, 165, 240]) {
      const start = last;
      for (let i = 1; i <= hz; i++) {
        const now = start + i * 1000 / hz;
        const gap = now - last;
        const expected = gap < 1000 / fps - 4 ? 0 : gap;
        assert.equal(pacer.next(now, fps), expected);
        if (expected) last = now;
      }
    }
  }
});

test("a missed callback counts toward the wait, and a new refresh rate takes effect", () => {
  const pacer = new FramePacer(0, true);
  let now = 0;
  for (let i = 0; i < 120; i++) pacer.next(now += 1000 / 144, 60);
  assert.ok(pacer.next(now += 2000 / 144, 60));
  assert.equal(pacer.next(now += 1000 / 144, 60), 0);
  for (let i = 0; i < 120; i++) {
    const gap = pacer.next(now += 1000 / 90, 60);
    if (i >= 90) assert.ok(gap);
  }
});
