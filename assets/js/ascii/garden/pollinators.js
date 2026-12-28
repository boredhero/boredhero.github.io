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
  if (!patch) patches.push(patch = { bed, plants: [] });
  patch.plants.push(plant);
}

function blossom(plants, index, stage, frame, ripe) {
  for (let i = 0; i < plants.length; i++) {
    const p = plants[(index + i) % plants.length];
    // Prefer the highest blossom, easier to reach above the other stems.
    let top = -1;
    for (let j = 0; j < p.slots.length; j++) {
      if ((top < 0 || p.slots[j][1] > p.slots[top][1]) && ripe(p, j, stage) > 0.65) top = j;
    }
    if (top < 0) continue;
    return bloomAt(p, p.slots[top], p.scale * stage.size, frame);
  }
}

export function pollinators({ time = 0, sky, calm, nearby }, eye, fwd, air, growth, ripe, frame) {
  const light = Math.max(0, Math.min(sky[1], 1 - 8 * (air.rain + air.snow), 2.5 - 4 * air.wind, 1 - air.fog));
  const flights = [], butterflies = [];
  if (nearby) nearby.buzz = 0;
  if (light < 0.02) return { flights, butterflies };
  const t = calm ? 0 : time;
  for (const { bed: [x, z], plants } of patches) {
    if ((eye[0] - x) ** 2 + (eye[2] - z) ** 2 > 121) continue;
    const first = plants[0], stage = growth(first);
    if (stage.ripe <= 0.65) continue;
    const visitors = first.name === "zinnia" ? 3 : first.name === "marigold" ? 2 : 1;
    for (let i = 0; i < visitors; i++) {
      const monarch = i === 0 && visitors > 1, seed = plants[i % plants.length].seed;
      const leg = t / ((monarch ? 3.3 : 2.1) + seed * 0.4) + seed * plants.length;
      const index = Math.floor(leg), stride = monarch ? first.crop.cols + 1 : 1;
      const from = blossom(plants, index * stride, stage, frame, ripe);
      if (!from) break;
      const to = blossom(plants, (index + 1) * stride, stage, frame, ripe);
      const progress = Math.max(0, (leg - index - 0.36) / 0.64), arc = Math.sin(progress * Math.PI);
      const along = 0.5 - 0.5 * Math.cos(progress * Math.PI);
      const px = from[0] + (to[0] - from[0]) * along + arc * 0.08 * Math.sin(t * 5);
      const py = from[1] + (to[1] - from[1]) * along + (monarch ? 0.066 : 0.034) + arc * ((monarch ? 0.36 : 0.23) + 0.04 * Math.cos(t * 9));
      const pz = from[2] + (to[2] - from[2]) * along + arc * 0.07 * Math.cos(t * 4);
      const distance = Math.hypot(px - eye[0], py - eye[1], pz - eye[2]);
      if (distance >= 8) continue;
      if (monarch) butterflies.push([px, py, pz]);
      // Listen before frustum culling. A bee behind your shoulder still buzzes.
      if (nearby && !monarch && distance < 3.5) {
        const buzz = light * (1 - distance / 3.5) ** 2 * (0.24 + 0.76 * arc);
        if (buzz > nearby.buzz) { nearby.buzz = buzz; nearby.beeX = px; nearby.beeZ = pz; }
      }
      if ((px - eye[0]) * fwd[0] + (pz - eye[2]) * fwd[1] < -1.5) continue;
      const dir = (to[0] - from[0]) * fwd[1] < (to[2] - from[2]) * fwd[0] ? -1 : 1;
      const flap = 0.5 + 0.5 * Math.cos(t * (monarch ? 5 : 28) + seed * 6 + 4 * arc);
      flights.push({ distance, pose: [px, py, pz, monarch ? 2 : dir, flap, light * Math.min(1, 8 - distance)] });
    }
  }
  // The sprite pass blends back to front. Keep the nearest if the garden expands.
  flights.sort((a, b) => b.distance - a.distance);
  const poses = [];
  for (let i = Math.max(0, flights.length - LIMIT); i < flights.length; i++) poses.push(...flights[i].pose);
  return { flights: poses, butterflies };
}
