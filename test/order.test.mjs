import assert from "node:assert/strict";
import test from "node:test";
import { createDrawOrder } from "../assets/js/ascii/garden/order.js";
import { PLANTS } from "../assets/js/ascii/garden/plan.js";
import { decorations } from "../assets/js/ascii/garden/holidays.js";

const origin = [0, 1, 0], ahead = [0, 1, 1];

test("distance bands preserve exact depth, ID ties and Percy's position", () => {
  const plants = [70, 1.000000001, 1, 1.125, 1, 64, 1.124, 68].map(z => ({ x: 0, z }));
  const order = createDrawOrder(plants, () => true);
  assert.deepEqual([...order.visible(origin, ahead, 1, 1)], [2, 4, 8, 1, 6, 3, 5, 7, 0]);
  assert.deepEqual([...order.visible(origin, ahead, 1)], [2, 4, 1, 6, 3, 5, 7, 0]);
});

test("active plants refresh for both the camera and the full shadow map", () => {
  const plants = [-2, 5, 4].map(z => ({ x: 0, z }));
  const active = new Set([0, 1]);
  const order = createDrawOrder(plants, id => active.has(id));
  assert.deepEqual([...order.visible(origin, ahead, 1)], [1]);
  assert.deepEqual(order.casters(), [0, 1]);
  active.delete(1);
  active.add(2);
  order.invalidate();
  assert.deepEqual(order.casters(), [0, 2]);
  assert.deepEqual([...order.visible(origin, ahead, 1)], [2]);
  active.clear();
  order.invalidate();
  assert.deepEqual([...order.visible(origin, ahead, 1)], []);
  assert.deepEqual([...order.visible(origin, ahead, 1, 0)], [3]);
});

test("camera jumps match the original stable distance sort across the garden", () => {
  const plants = [...PLANTS, ...decorations];
  const active = id => id % 5 !== 0;
  const order = createDrawOrder(plants, active);
  for (let i = 0; i < 120; i++) {
    const eye = [7 * Math.sin(i), 1.42, (i * 19) % 65 - 14];
    const target = [eye[0] + Math.sin(i * 2.4), 1, eye[2] + Math.cos(i * 2.4)];
    const x = target[0] - eye[0], z = target[2] - eye[2], flat = Math.hypot(x, z);
    const fx = x / flat, fz = z / flat, half = i % 2 ? 0.42 : 1.6;
    const cat = i % 3 ? i / 5 : undefined;
    const near = [];
    plants.forEach((plant, id) => {
      if (!active(id)) return;
      const dx = plant.x - eye[0], dz = plant.z - eye[2], depth = dx * fx + dz * fz;
      if (depth > -0.6 && Math.abs(dx * fz - dz * fx) < Math.max(depth, 0) * half + 1.4) {
        near.push([dx * dx + dz * dz, id]);
      }
    });
    if (cat !== undefined) near.push([cat ** 2, plants.length]);
    near.sort((a, b) => a[0] - b[0]);
    assert.deepEqual([...order.visible(eye, target, half, cat)], near.map(([, id]) => id));
  }
});
