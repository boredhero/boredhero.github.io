import assert from "node:assert/strict";
import test from "node:test";
globalThis.location ??= { search: "" };
const { closest, turned, weeksOf } = await import("../assets/js/calendar.js");
const { feast, holiday, lunarNewYear, yearSeenIn } = await import("../assets/js/ascii/garden/holidays.js");
const key = (d) => `${d.getMonth() + 1}/${d.getDate()}`;

test("seasons land in the nearest year, and turning keeps to real days", () => {
  assert.equal(closest(new Date(2026, 11, 25), 4, 1).getFullYear(), 2027);
  assert.equal(closest(new Date(2028, 1, 29), 9, 12).getFullYear(), 2027);
  assert.equal(closest(new Date(2028, 1, 29), 6, 25).getFullYear(), 2028);
  assert.equal(turned(new Date(2027, 0, 31), 1).toDateString(), new Date(2027, 1, 28).toDateString());
  assert.equal(turned(new Date(2028, 1, 29), 12).toDateString(), new Date(2029, 1, 28).toDateString());
  assert.equal(turned(new Date(2026, 11, 25), 240).getFullYear(), 2046);
});

test("the New Year sign shows the year being seen in, whichever it is", () => {
  for (const year of [2027, 2028, 2035]) {
    assert.equal(yearSeenIn(new Date(year - 1, 11, 31)), year);
    assert.equal(yearSeenIn(new Date(year, 0, 1)), year);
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
  for (const [y, m, d, name] of [[2027, 0, 1, "New Year"], [2027, 0, 24, "Birthday"], [2027, 2, 28, "Easter"], [2026, 6, 4, "Fourth of July"], [2026, 9, 31, "Halloween"], [2026, 11, 25, "Christmas"],
    [2027, 1, 6, "Lunar New Year"], [2027, 1, 14, "Valentine's Day"], [2027, 2, 17, "St. Patrick's Day"], [2027, 3, 22, "Earth Day"], [2026, 10, 26, "Thanksgiving"], [2028, 10, 23, "Thanksgiving"]]) {
    const date = new Date(y, m, d);
    assert.equal(feast(date), name);
    assert.ok(holiday(date) > 0, name);
  }
  assert.equal(feast(new Date(2027, 4, 1)), "");
  assert.equal(holiday(new Date(2027, 4, 1)), 0);
});

test("Lunar New Year matches the published dates, even minutes from midnight", () => {
  const dates = { 2024: "2/10", 2025: "1/29", 2026: "2/17", 2027: "2/6", 2028: "1/26", 2029: "2/13", 2030: "2/3", 2031: "1/23", 2032: "2/11", 2033: "1/31", 2034: "2/19", 2035: "2/8" };
  for (const [year, date] of Object.entries(dates)) assert.equal(key(lunarNewYear(Number(year))), date, year);
});
