import assert from "node:assert/strict";
import test from "node:test";
globalThis.location ??= { search: "" };
const { weeksOf, within, yearAround } = await import("../assets/js/calendar.js");
const { feast, holiday } = await import("../assets/js/ascii/garden/holidays.js");
const key = (d) => `${d.getMonth() + 1}/${d.getDate()}`;

test("the year around any day has every date in it, and just one New Year", () => {
  for (const today of [new Date(2026, 11, 25), new Date(2027, 5, 15), new Date(2027, 6, 2), new Date(2028, 1, 29)]) {
    const [from, to] = yearAround(today), seen = new Map();
    for (let d = from; d <= to; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) seen.set(key(d), (seen.get(key(d)) || 0) + 1);
    assert.ok(seen.size >= 365);
    assert.ok([...seen.values()].every((n) => n === 1));
    for (const [month, date] of [[0, 1], [4, 1], [6, 25], [9, 12], [11, 31]]) {
      const found = within([from, to], month, date);
      assert.ok(found >= from && found <= to, `${month}/${date}`);
    }
  }
});

test("six weeks take in the whole month, from whichever day the week starts", () => {
  for (const first of [0, 1, 6]) for (let month = 0; month < 12; month++) {
    const days = weeksOf(2027, month, first).flat();
    assert.equal(days.length, 42);
    assert.equal(days[0].getDay(), first);
    assert.equal(days.filter((d) => d.getMonth() === month).length, new Date(2027, month + 1, 0).getDate());
  }
});

test("each marked holiday brings out its decorations", () => {
  for (const [y, m, d, name] of [[2027, 0, 1, "New Year"], [2027, 0, 24, "Birthday"], [2027, 2, 28, "Easter"], [2026, 6, 4, "Fourth of July"], [2026, 9, 31, "Halloween"], [2026, 11, 25, "Christmas"]]) {
    const date = new Date(y, m, d);
    assert.equal(feast(date), name);
    assert.ok(holiday(date) > 0, name);
  }
  assert.equal(feast(new Date(2027, 4, 1)), "");
  assert.equal(holiday(new Date(2027, 4, 1)), 0);
});
