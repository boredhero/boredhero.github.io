// A little circuit per flower patch. Keep the same routes when a flower is
// picked, but skip its stop until the bloom grows back.
import { bloomAt } from "./bloom.js";
import { BED, BEDS, PLANTS } from "./plan.js";

export const POLLINATOR = 7, LIMIT = 16;
const patches = [];
for (const plant of PLANTS) {
  if (plant.inside || !["zinnia", "marigold", "sunflower"].includes(plant.name)) continue;
  const bed = BEDS.find(([x, z]) => Math.abs(x - plant.x) < BED.width && Math.abs(z - plant.z) < BED.length);
  // One bed can hold two different kinds of flower.
  let patch = patches.find((p) => p.bed === bed && p.plants[0].name === plant.name);
  if (!patch) {
    // Every plant in a patch has the same order by height. Check the
    // highest blooms first, preserving slot order on ties.
    const order = plant.slots.map((_, i) => i).sort((a, b) => plant.slots[b][1] - plant.slots[a][1]);
    patches.push(patch = { bed, plants: [], order });
  }
  patch.plants.push(plant);
}

function blossom(plants, order, index, stage, frame, ripe) {
  for (let i = 0; i < plants.length; i++) {
    const p = plants[(index + i) % plants.length];
    for (const slot of order) {
      if (ripe(p, slot, stage) > 0.65) return bloomAt(p, p.slots[slot], p.scale * stage.size, frame);
    }
  }
}

export function pollinators({ time = 0, sky, calm, nearby }, eye, fwd, air, growth, ripe, frame) {
  const light = Math.max(0, Math.min(sky[1], 1 - 8 * (air.rain + air.snow), 2.5 - 4 * air.wind, 1 - air.fog));
  const flights = [], butterflies = [];
  if (nearby) nearby.buzz = 0;
  if (light < 0.02) return { flights, butterflies };
  const t = calm ? 0 : time;
  const swayX = Math.sin(t * 5), swayZ = Math.cos(t * 4), rise = 0.04 * Math.cos(t * 9);
  for (const { bed: [x, z], plants, order } of patches) {
    if ((eye[0] - x) ** 2 + (eye[2] - z) ** 2 > 121) continue;
    const first = plants[0], stage = growth(first);
    if (stage.ripe <= 0.65) continue;
    const visitors = first.name === "zinnia" ? 3 : first.name === "marigold" ? 2 : 1;
    for (let i = 0; i < visitors; i++) {
      const monarch = i === 0 && visitors > 1, seed = plants[i % plants.length].seed;
      const leg = t / ((monarch ? 3.3 : 2.1) + seed * 0.4) + seed * plants.length;
      const index = Math.floor(leg), stride = monarch ? first.crop.cols + 1 : 1;
      const from = blossom(plants, order, index * stride, stage, frame, ripe);
      if (!from) break;
      // At rest only the current flower matters. A visible bee also
      // needs its destination to face the right way, checked below.
      const next = (index + 1) * stride;
      const progress = Math.max(0, (leg - index - 0.36) / 0.64);
      let to = progress ? blossom(plants, order, next, stage, frame, ripe) : from;
      const arc = progress ? Math.sin(progress * Math.PI) : 0;
      const along = progress ? 0.5 - 0.5 * Math.cos(progress * Math.PI) : 0;
      const px = from[0] + (to[0] - from[0]) * along + arc * 0.08 * swayX;
      const py = from[1] + (to[1] - from[1]) * along + (monarch ? 0.066 : 0.034) + arc * ((monarch ? 0.36 : 0.23) + rise);
      const pz = from[2] + (to[2] - from[2]) * along + arc * 0.07 * swayZ;
      const distance = Math.hypot(px - eye[0], py - eye[1], pz - eye[2]);
      if (distance >= 8) continue;
      if (monarch) butterflies.push([px, py, pz]);
      // Listen before frustum culling. A bee behind your shoulder still buzzes.
      if (nearby && !monarch && distance < 3.5) {
        const buzz = light * (1 - distance / 3.5) ** 2 * (0.24 + 0.76 * arc);
        if (buzz > nearby.buzz) { nearby.buzz = buzz; nearby.beeX = px; nearby.beeZ = pz; }
      }
      if ((px - eye[0]) * fwd[0] + (pz - eye[2]) * fwd[1] < -1.5) continue;
      let dir = 2;
      if (!monarch) {
        if (!progress) to = blossom(plants, order, next, stage, frame, ripe);
        dir = (to[0] - from[0]) * fwd[1] < (to[2] - from[2]) * fwd[0] ? -1 : 1;
      }
      const flap = 0.5 + 0.5 * Math.cos(t * (monarch ? 5 : 28) + seed * 6 + 4 * arc);
      flights.push({ distance, pose: [px, py, pz, dir, flap, light * Math.min(1, 8 - distance)] });
    }
  }
  // The sprite pass blends back to front. Keep the nearest if the garden expands.
  flights.sort((a, b) => b.distance - a.distance);
  const poses = [];
  for (let i = Math.max(0, flights.length - LIMIT); i < flights.length; i++) poses.push(...flights[i].pose);
  return { flights: poses, butterflies };
}
