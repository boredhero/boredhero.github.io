import assert from "node:assert/strict";
import test from "node:test";
import { CROPS } from "../assets/js/ascii/garden/crops.js";

test("harvest rows reflect deferred picks on opening and survive unchanged layout updates", async (t) => {
  let folded, expanded, click, builds = 0;
  const rows = [], notes = [], stored = new Map([["harvest", '{"beet":1,"carrot":"many"}']]);
  const total = {};
  const toggle = {
    addEventListener(_, fn) { click = fn; },
    setAttribute(_, value) { expanded = value; },
  };
  const list = {
    replaceChildren(...items) { builds++; rows.splice(0, rows.length, ...items); },
  };
  const board = {
    hidden: true,
    classList: {
      contains: () => folded,
      toggle(_, value = !folded) { folded = value; return folded; },
    },
    querySelector: (name) => ({ ul: list, "#harvest-toggle": toggle, "#harvest-total": total })[name],
  };
  let playing = false;
  const globals = {
    document: {
      querySelector: () => board,
      documentElement: { classList: { contains: () => playing } },
      body: { append: (note) => notes.push(note) },
      createElement: () => ({
        style: { setProperty() {} }, setAttribute() {},
        append(...children) { this.text = children.map((c) => c.textContent); },
      }),
    },
    innerWidth: 390,
    localStorage: { getItem: (k) => stored.get(k) ?? null, setItem: (k, v) => stored.set(k, v) },
    sessionStorage: { getItem: () => null, setItem() {} },
  };
  for (const [key, value] of Object.entries(globals)) {
    const prior = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => { if (prior) Object.defineProperty(globalThis, key, prior); else delete globalThis[key]; });
  }
  t.mock.method(globalThis, "setTimeout", () => {});
  const { showBoard, add } = await import("../assets/js/harvest.js");
  const pick = (id) => add({ picked: id, crop: CROPS[id], count: 1 }, 100, 50);

  assert.equal(showBoard(true, false), 1);
  assert.equal(toggle.disabled, true);
  assert.equal(expanded, false);
  assert.equal(total.textContent, "1");
  playing = true;
  showBoard(true, true);
  pick("carrot");
  pick("carrot");
  assert.equal(showBoard(true, true), 3);
  assert.equal(builds, 0);
  assert.equal(total.textContent, "3 picked");
  assert.equal(notes.length, 2);
  assert.equal(JSON.parse(stored.get("harvest")).carrot, 2);

  click();
  assert.equal(expanded, true);
  assert.deepEqual(rows.map((row) => row.text), [["carrots", 2], ["beet", 1]]);
  showBoard(true, true);
  click();
  click();
  assert.equal(builds, 1);
  pick("beet");
  showBoard(true, true);
  assert.deepEqual(rows.map((row) => row.text), [["beets", 2], ["carrots", 2]]);

  assert.equal(showBoard(false, true), 4); // small screens still show the count in the scene name
  showBoard(true, true);
  assert.equal(expanded, false);
  pick("beet");
  assert.equal(showBoard(true, false), 5);
  assert.equal(expanded, true);
  assert.deepEqual(rows[0].text, ["beets", 3]);
  assert.equal(builds, 3);

  stored.set("harvest", '{"beet":3,"carrot":2,"pea":4}'); // picked in another tab
  pick("carrot");
  assert.deepEqual(JSON.parse(stored.get("harvest")), { beet: 3, carrot: 3, pea: 4 });
  assert.equal(showBoard(true, false), 10);
});
