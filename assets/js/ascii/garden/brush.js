import { BED, GLASS } from "./plan.js";

// Only the nearest few plants can touch the walker. The visible list is
// already sorted by distance, and a stem can finish rebounding out of sight.
export function createBrush(plants, order, height) {
  const moving = new Map(), angle = new Float32Array(plants.length);
  let walker, x, z, last;

  function update({ roam, time, calm, nearby }, ids) {
    if (!roam || calm || walker !== roam || time < last) {
      if (moving.size) { angle.fill(0); moving.clear(); }
      walker = calm ? undefined : roam;
      if (walker) { x = roam.x; z = roam.z; last = time; }
      return;
    }
    const dt = time - last, dx = roam.x - x, dz = roam.z - z;
    x = roam.x; z = roam.z; last = time;
    if (!dt) return; // paused
    const step = Math.hypot(dx, dz);
    if (step > 0.03 * dt && step < 1) {
      // Push away from the line of travel, including when strafing.
      const sx = dz / step, sz = -dx / step;
      const inside = Math.abs(x) < GLASS.half && z > GLASS.from && z < GLASS.to;
      for (const id of ids) {
        const d2 = order.distanceSquared(id);
        if (d2 > 1.6 * 1.6) break;
        const plant = plants[id];
        if (!plant || plant.inside !== inside || plant.crop.whole) continue;
        const rx = plant.x - x, rz = plant.z - z;
        const ahead = rz * sx - rx * sz, across = rx * sx + rz * sz;
        const tall = height(id), reach = Math.min(0.8, 0.28 + 0.68 * plant.crop.wide);
        if (ahead < 0 || Math.abs(across) >= reach || tall < 0.35 || tall + BED.height < roam.y) continue;
        const pressure = Math.min(1, (1.6 - Math.sqrt(d2)) * Math.min(1, tall),
          (reach - Math.abs(across)) * 2 / reach);
        if (nearby && !nearby.leaves && pressure > 0.12) nearby.leaves = plant;
        let stem = moving.get(id);
        if (!stem) {
          stem = { x: 0, z: 0, vx: 0, vz: 0, targetX: 0, targetZ: 0 };
          moving.set(id, stem);
        }
        // The walker can cross the stem while it is still returning.
        // Redirect the push without snapping the current lean or velocity.
        const side = across < 0 ? -1 : 1;
        const push = side * (0.275 + 0.042 * plant.seed) * pressure * pressure * (3 - 2 * pressure);
        stem.targetX = sx * push;
        stem.targetZ = sz * push;
      }
    }
    // Exact damped spring over this frame, with each stem's own frequency.
    // When contact ends the target returns to zero and the tip swings back.
    for (const [id, stem] of moving) {
      const plant = plants[id], w = 8.3 + 1.9 * plant.seed;
      const drag = stem.targetX || stem.targetZ ? 8 : 3.7, decay = Math.exp(-drag * dt);
      const s = decay * Math.sin(w * dt) / w, c = decay * Math.cos(w * dt);
      const ox = stem.x - stem.targetX, oz = stem.z - stem.targetZ;
      const stiffness = (w * w + drag * drag) * s;
      stem.x = stem.targetX + ox * (c + drag * s) + stem.vx * s;
      stem.z = stem.targetZ + oz * (c + drag * s) + stem.vz * s;
      stem.vx = stem.vx * (c - drag * s) - ox * stiffness;
      stem.vz = stem.vz * (c - drag * s) - oz * stiffness;
      stem.targetX = stem.targetZ = 0;
      if (Math.abs(stem.x) + Math.abs(stem.z) < 0.0005 && Math.abs(stem.vx) + Math.abs(stem.vz) < 0.005) {
        moving.delete(id);
        angle[id] = 0;
        continue;
      }
      // Project the current lean onto the card's current sideways axis.
      const rx = plant.x - x, rz = plant.z - z;
      const lean = (stem.x * rz - stem.z * rx) / Math.sqrt(Math.max(0.01, rx * rx + rz * rz));
      angle[id] = Math.min(0.36, Math.max(-0.36, lean));
    }
  }

  // aId is a float rounded to the nearest integer in the vertex shader.
  // The fraction carries a signed angle, leaving the pick ID unchanged.
  function bend(ids, count) {
    if (!moving.size) return;
    for (let i = 0; i < count; i++) ids[i] += angle[ids[i]] || 0;
  }

  // Only a few stems can be moving when a butterfly lands or petals fall.
  function lean(plant) {
    for (const id of moving.keys()) if (plants[id] === plant) return angle[id];
    return 0;
  }

  return { update, bend, lean };
}
