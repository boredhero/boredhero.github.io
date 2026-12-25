import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
globalThis.location ??= { search: "" };
const { forecast, KINDS } = await import("../assets/js/ascii/garden/weather.js");
const { bolt, pace, pick, sprites, step, strip } = await import("../assets/js/weather-menu.js");

const now = { kind: "rain", wind: 0.4, strength: 0.5 }, gone = { fallen: 900, slid: 300, blown: 200, time: 4 };

test("keys move one direction of the pad, in even steps and never past its ends", () => {
  assert.deepEqual(step("ArrowRight", false, "strength", now), { axis: "wind", value: 0.45 });
  assert.deepEqual(step("ArrowUp", true, "wind", now), { axis: "strength", value: 0.7 });
  assert.deepEqual(step("PageDown", false, "wind", now), { axis: "strength", value: 0.3 });
  assert.deepEqual(step("Home", false, "strength", now), { axis: "strength", value: 0 });
  assert.deepEqual(step("End", false, "wind", now), { axis: "wind", value: 1 });
  assert.deepEqual(step("ArrowLeft", true, "wind", { ...now, wind: 0.1 }), { axis: "wind", value: 0 });
  assert.deepEqual(step("ArrowRight", false, "wind", { ...now, wind: 0.38 }), { axis: "wind", value: 0.45 }); // from a drag back onto the steps
  for (const key of ["Escape", "Tab", "a"]) assert.ok(!step(key, false, "wind", now), key);
});

test("a kind keeps the strength and wind, also through clear skies", () => {
  assert.equal(pick("auto", now, false), null);
  assert.deepEqual(pick("snow", pick("clear", now, false), false), { ...now, kind: "snow" });
  assert.deepEqual(pick("rain", now, true), now);
  const storm = pick("storm", { kind: "clear", wind: 0.1, strength: 0.05 }, true); // a forecast can be too faint to show
  assert.ok(storm.strength >= 0.3 && storm.wind >= 0.3);
});

test("everything in the pad is written in characters, and there is more of it when it is heavy", () => {
  for (const kind of KINDS) for (const wind of [0, 0.5, 1]) for (const night of [false, true]) {
    const [light, heavy] = [0, 1].map((strength) => sprites({ kind, wind, strength }, gone, 174, 7.8, night));
    for (const { text, x, y, alpha } of heavy) {
      assert.match(text, /^[\x20-\x7e·]+$/);
      assert.ok([x, y, alpha].every(Number.isFinite));
    }
    if (kind !== "clear") assert.ok(heavy.length > light.length, kind);
  }
  const drops = (wind) => new Set(sprites({ ...now, wind }, gone, 174).filter(({ text }) => "|/".includes(text)).map(({ text }) => text));
  assert.deepEqual([...drops(0)], ["|"]);
  assert.deepEqual([...drops(0.8)], ["/"]);
  assert.ok(pace({ ...now, wind: 1 }).fallen > pace({ ...now, wind: 0 }).fallen && pace({ ...now, wind: 1 }).slid > pace({ ...now, wind: 0.3 }).slid);
});

test("lightning is one unbroken zigzag", () => {
  for (let seed = 0; seed < 20; seed++) bolt(seed, 9).forEach(({ char, column }, i, all) => {
    if (i) assert.equal(column - all[i - 1].column, char !== all[i - 1].char ? 0 : char === "/" ? -1 : 1);
  });
});

test("the slider shows a colour for each spell that is not clear", () => {
  const day = (...kinds) => (_, hour) => ({ kind: kinds[hour / 3] ?? "clear" });
  assert.equal(strip(day(), new Date()), "none");
  const wet = strip(day("clear", "rain"), new Date());
  assert.match(wet, /transparent 0% 12\.5%, #579ff2 12\.5% 25%, transparent 25% 37\.5%/);
  assert.equal(strip(forecast, new Date(2027, 0, 3)).match(/%, |%\)/g)?.length ?? 8, 8);
});

test("the page has a button for every kind, and the app has them too", () => {
  const controls = readFileSync("index.html", "utf8").match(/<!-- garden app: controls -->[^]*?<!-- \/garden app -->/)[0];
  assert.deepEqual([...controls.matchAll(/data-kind="(\w+)" aria-label="\w+"/g)].map((match) => match[1]), ["auto", ...KINDS]);
});
