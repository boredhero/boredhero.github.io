import assert from "node:assert/strict";
import test from "node:test";
import { CROPS } from "../assets/js/ascii/garden/crops.js";
import { crowns } from "../assets/js/ascii/garden/draw/canopy.js";
import { BED, PLANTS } from "../assets/js/ascii/garden/plan.js";

const limit = new Map(crowns.flatMap(group => group.shapes.map(shape => [shape, group.limit])));
const selected = Object.keys(CROPS).filter(key => limit.has(CROPS[key].shape));

test("the new crown angles cover only the intended short plants", () => {
  assert.deepEqual(selected.sort(), [
    "banana", "beet", "bell", "carrot", "cayenne", "dill", "dragonbean", "fava",
    "garlic", "greenbean", "habanero", "jalapeno", "kale", "lavender", "leek",
    "onion", "poblano", "potato", "rosemary", "scallion", "shishito", "sweetpotato", "thaichili",
  ]);
  assert.equal(limit.size, crowns.flatMap(group => group.shapes).length);
});

// Check every actual scale in the planting plan. A tilt that shows more
// of a low plant can shorten a tall one by pushing its tip too far away.
test("each tilted crown spans a larger angle at the top of a jump", () => {
  const away = 1.1, eye = 1.42 + 0.55;
  for (const { name, scale, crop } of PLANTS) {
    const s = limit.get(crop.shape);
    if (!s) continue;
    assert.ok(Math.asin(s) <= 20 * Math.PI / 180, name);
    const height = crop.tall * scale;
    const upright = Math.atan2(eye - height, away);
    const inclined = Math.atan2(eye - height * Math.sqrt(1 - s * s), away + s * height);
    assert.ok(inclined < upright, name);
  }
});

test("moving between path and overhead preserves the picked slot and its regrowth", async t => {
  globalThis.location = { search: "" };
  t.after(() => { delete globalThis.location; });
  let now = 1000;
  t.mock.method(performance, "now", () => now * 1000);
  const { cards, press, setDate } = await import("../assets/js/ascii/garden/play.js");
  for (const name of selected) {
    const id = PLANTS.findIndex(p => p.name === name), { x, z, slots, crop } = PLANTS[id];
    const month = (crop.season[2] + crop.season[3]) / 2;
    setDate(new Date(2026, Math.floor(month), 1 + Math.floor(28 * (month % 1))));
    const raised = { roam: { x, z: z - 1.1, y: BED.height + 0.55, yaw: 0 }, pitch: -0.85 };
    const path = { roam: { x, z: z - 1.85, y: 0, yaw: 0 }, pitch: 0 };
    const hit = [{ id, part: crop.whole ? 0 : slots.length }];
    assert.ok(cards.update(raised).ids.includes(id) && cards.inReach(id), name);
    assert.equal(press(hit).picked, name);
    assert.deepEqual(cards.update(path).dirty, [id], name);
    assert.equal(press(hit).shaken, true, name);
    if (!crop.whole) assert.equal(press([{ id, part: 1 }]).picked, name);
    now += cards.regrow;
    cards.update(raised);
    assert.equal(press(hit).picked, name);
  }
});
