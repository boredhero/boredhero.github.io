// Landing and release points for the few flowers visited this frame.
// Match the bends in draw/cards.js without reading positions back from the GPU.
import { DISTANCE } from "./draw/zinnia.js";
import { BED } from "./plan.js";
import { waveAt } from "./gust.js";

function smooth(t) {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
}

// The small, continuous sway from shaders.js. Keep the hash in float precision.
const f = Math.fround;
const fract = x => x - Math.floor(x);
function hash(x, y) {
  x = fract(f(x * f(123.34)));
  y = fract(f(y * f(456.21)));
  const d = f(f(x * f(x + f(45.32))) + f(y * f(y + f(45.32))));
  return fract(f(f(x + d) * f(y + d)));
}
function sway(time, seed) {
  const x = time * 0.45 + seed * 40, y = seed * 9;
  const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
  return (1 - v) * ((1 - u) * hash(i, j) + u * hash(i + 1, j)) +
    v * ((1 - u) * hash(i, j + 1) + u * hash(i + 1, j + 1)) - 0.5;
}

export function bloomAt(p, [dx, dy, dz], scale, frame) {
  const high = dy * scale;
  if (!frame) return [p.x + dx * scale, BED.height + high, p.z + dz * scale];
  const { eye, wind, time, now, gust, lean } = frame;
  const x = p.x - eye[0] + 1e-4, z = p.z - eye[2] + 1e-4;
  const far = Math.hypot(x, z) || 1e-4, sx = z / far, sz = -x / far;
  const tall = p.crop.tall * scale, age = now - p.shaken;
  const shake = age < 0 || age > 2.5 ? 0 : Math.exp(-age * 5) * Math.sin(age * 15) * 0.04;
  const breeze = sway(time, p.seed) * (0.034 + 0.13 * wind * wind) - 0.1 * wind * wind * sx;
  const gustStrength = waveAt(p.x, p.z, gust, tall);
  const along = gustStrength * (gust[0] * sx + gust[1] * sz);
  const bend = lean(p), sun = p.name === "sunflower";
  const bow = sun ? 0 : along + 0.65 * bend;
  const curve = (breeze + shake + bow) * Math.min(tall, 1.2) + (sun ? 0.155 * Math.sin(bend) * tall : 0);
  const across = (dx * sx + dz * sz) * scale + curve * (high / tall) ** 2;
  if (sun) {
    // Flowering sunflowers pivot at the root for both touch and wind.
    const up = high / Math.hypot(1, gustStrength), wide = across / Math.hypot(1, along);
    const side = wide + (Math.cos(bend) - 1) * across + Math.sin(bend) * high;
    const y = up - along * wide + (Math.cos(bend) - 1) * high - Math.sin(bend) * across;
    return [p.x + side * sx + up * gustStrength * gust[0], BED.height + y, p.z + side * sz + up * gustStrength * gust[1]];
  }
  const tilt = p.name === "marigold" ? Math.min(0.35, 0.45 * Math.max(0, Math.atan2(eye[1] - BED.height, far) - 0.21)) : 0;
  const depth = p.name === "zinnia" ? (dz * sx - dx * sz) * scale * smooth((DISTANCE - far) / (DISTANCE - 2.5)) : high * Math.sin(tilt);
  return [p.x + sx * across - sz * depth, BED.height + high * Math.cos(tilt), p.z + sz * across + sx * depth];
}
