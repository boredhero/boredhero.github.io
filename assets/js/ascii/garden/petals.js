// Petals shaken loose by a visitor or by Percy. Once free, they keep their
// place in the garden even if the viewer turns or the flower is picked.
import { BED, BEDS } from "./plan.js";
import { air } from "./weather.js";

export const LOOSE = 10;
const BURSTS = 3, EACH = 8, STRIDE = 10;
const bursts = [];
const data = new Float32Array(BURSTS * EACH * STRIDE); // five vec2s per petal, one instanced draw
const clamp = (x) => Math.max(0, Math.min(1, x));

export function clearPetals() { bursts.length = 0; }

export function scatter(plant, scale, color, blooms) {
  if (!blooms.length || bursts.some((b) => b.plant === plant && plant.shaken - b.when < 0.7)) return;
  if (bursts.length === BURSTS) bursts.shift();
  const petals = [];
  const [windX, windZ] = air.breeze;
  // A short gust at release, weaker down between the stems.
  const drift = 0.16 / (1 + Math.hypot(windX, windZ) * 0.4);
  for (let i = 0; i < EACH; i++) {
    const [sx, sy, sz, radius] = blooms[i % blooms.length];
    const phase = (plant.seed * 6.28 + plant.shaken * 1.9 + i * 2.4) % (2 * Math.PI);
    const dx = Math.cos(phase), dz = Math.sin(phase);
    const x = plant.x + sx * scale + radius * dx, z = plant.z + sz * scale + radius * dz;
    const high = sy * scale, fall = 0.64 + high * (1.03 + 0.23 * dz);
    const across = dx * 0.24 + windX * drift * fall, along = dz * 0.24 + windZ * drift * fall;
    const soil = BEDS.some(([bx, bz]) => Math.abs(x + across - bx) <= BED.width && Math.abs(z + along - bz) <= BED.length);
    petals.push({ x, z, high, fall, across, along, soil, phase, delay: i * 0.042, size: Math.min(0.053, radius * 0.56) });
  }
  bursts.push({ plant, when: plant.shaken, color, petals });
}

export function loosePetals({ time, calm }) {
  if (!bursts.length) return;
  if (calm) return clearPetals();
  let n = 0;
  for (let i = bursts.length - 1; i >= 0; i--) {
    const burst = bursts[i], [r, g, b] = burst.color;
    burst.start ??= time; // use the animation clock so pause also freezes a fall
    let done = true;
    for (const p of burst.petals) {
      const age = time - burst.start - p.delay, down = age - p.fall;
      // If carried beyond the rim, drop the rest of the way to the path.
      const landed = down - (p.soil ? 0 : 0.48);
      if (landed >= 2.8) continue;
      done = false;
      if (age < 0) continue;
      const t = clamp(age / p.fall), flutter = p.phase + 9 * t;
      const reach = t * (2 - t), sway = 0.09 * Math.sin(flutter) * Math.sin(t * Math.PI);
      const height = (1 - t) * (p.high + 0.14 * Math.sin(6.28 * t));
      const floor = p.soil ? BED.height : BED.height * (1 - clamp(down / 0.48));
      data[n++] = p.x + p.across * reach + sway;
      data[n++] = p.z + p.along * reach - 0.5 * sway;
      data[n++] = floor + height + 0.012;
      data[n++] = p.size;
      data[n++] = p.phase + t * 1.6;
      data[n++] = 1.45 * Math.cos(flutter) * clamp(-landed * 3.5);
      data[n++] = r;
      data[n++] = g;
      data[n++] = b;
      data[n++] = clamp(age * 12) * clamp(2.8 - landed);
    }
    if (done) bursts.splice(i, 1);
  }
  if (n) return { count: n / STRIDE, arrays: { uLoose: data.subarray(0, n) } };
}

export const PETAL_UNIFORM = `uniform vec2 uLoose[${data.length / 2}];`;
export const PETAL_PLACEMENT = `
    int i = ${STRIDE / 2} * gl_InstanceID;
    at = vec3(uLoose[i].x, uLoose[i+1].x, uLoose[i].y);
    size = uLoose[i+1].y;
    float yaw = uLoose[i+2].x, tilt = uLoose[i+2].y;
    vec2 dir = vec2(cos(yaw), sin(yaw));
    u = vec3(-dir.y, 0.0, dir.x);
    v = vec3(dir.x * cos(tilt), sin(tilt), dir.y * cos(tilt));
    facing = dot(cross(u, v), normalize(uEye - at));
    tone = vec3(uLoose[i+3], uLoose[i+4].x);
    solid = uLoose[i+4].y;
`;
