// The nearest pumpkin and squash vines have large, low leaves. Follow
// their tips in plant coordinates, then let each falling drop travel alone.
import { hash, sway } from "./bloom.js";
import { waveAt } from "./gust.js";
import { BED } from "./plan.js";

export const DRIP = 11;
const LIMIT = 24;
const fract = x => x - Math.floor(x);

export function vineDrips(plants, order, scale) {
  const data = new Float32Array(4 * LIMIT);
  const views = Array.from({ length: LIMIT + 1 }, (_, n) => data.subarray(0, n * 4));
  const released = new Map();
  let last;

  return function drops({ time, calm }, ids, wet, frame) {
    if (wet <= 0.04 || calm) {
      if (released.size) released.clear();
      return;
    }
    if (time < last) released.clear();
    last = time;
    for (const [key, drop] of released) if (time >= drop.end) released.delete(key);
    let n = 0;
    const { eye, wind, gust } = frame;
    for (const id of ids) {
      const d2 = order.distanceSquared(id);
      if (d2 > 4.5 * 4.5) break;
      const plant = plants[id];
      if (!plant || plant.inside) continue;
      const { x, z, crop, seed } = plant, kind = crop.shape;
      if (kind !== 41 && kind !== 42 && kind !== 60) continue;
      const size = scale(id);
      if (size < 0.45) continue;
      const dx = x - eye[0] + 1e-4, dz = z - eye[2] + 1e-4, far = Math.hypot(dx, dz);
      if (far < 0.35) continue;
      const sx = dz / far, sz = -dx / far, turn = Math.atan2(sz, sx);
      const tilt = Math.min(0.35, 0.45 * Math.max(0, Math.atan2(eye[1] - BED.height, far) - 0.21));
      const tall = crop.tall * size, age = frame.now - plant.shaken;
      const shake = age < 0 || age > 2.5 ? 0 : Math.exp(-age * 5) * Math.sin(age * 15) * 0.04;
      const breeze = sway(frame.time, seed) * (0.034 + 0.13 * wind * wind) - 0.1 * wind * wind * sx;
      const along = waveAt(x, z, gust, tall) * (gust[0] * sx + gust[1] * sz);
      const bend = (breeze + shake + along + 0.65 * frame.lean(plant)) * tall;
      // Match fieldPalm in draw/field.js and the smaller white pumpkins
      // in draw/market.js. Only outward leaves pointing down hold a bead.
      const row = Math.fround(Math.fround(seed) * 37), mini = kind === 60;
      for (let i = 0; i < 12; i++) {
        const r = mini ? fract(i * 0.618 + row * 0.37) : hash(i, row);
        const s = (Math.floor(i / 3) + 0.7) / 4;
        const e = row + (i % 3) * 2.0944 - turn + (r > 0.5 ? 1 : -1) * (mini ? 0.4 : 0.35) * (1.2 - s);
        for (let lobe = -1; lobe <= 1; lobe++) {
          const tip = e + (r - 0.5) * 2 + 0.95 * lobe, down = -Math.sin(tip);
          const key = (id * 12 + i) * 3 + lobe, prev = released.get(key);
          if (!prev && (down < 0.45 || fract(r + lobe * 0.38) > wet)) continue;
          const period = 2.2 + 1.7 * r;
          const elapsed = fract(time / period + seed * 27 + i * 0.618 + lobe * 0.347) * period;
          const fall = elapsed - period + 0.56;
          const near = -Math.sin(e) * s;
          const radius = (1 - 0.055 * lobe * lobe) * (mini ? 0.115 + 0.035 * r : kind === 42 ? 0.175 + 0.055 * r : 0.145 + 0.045 * r);
          const height = (mini ? 0.05 : 0.06) - (mini ? 0.16 : 0.22) * near +
            crop.tall * (0.4 + (mini ? 0.4 : 0.36) * fract(r * 7)) - radius * (kind === 42 ? 0.72 : 0.74) * down;
          if (!prev && height < 0.04) continue;
          const side = Math.cos(e) * s * (mini ? 0.64 : kind === 42 ? 0.86 : 0.78) + (mini ? 0.04 : 0.05) * (r - 0.5);
          const across = size * (side + radius * Math.cos(tip)) + bend * (height / crop.tall) ** 2;
          const depth = height * size * Math.sin(tilt);
          const px = x + sx * across - sz * depth, pz = z + sz * across + sx * depth;
          const y = height * size * Math.cos(tilt);
          if (!prev && fall > 0) released.set(key, { x: px, z: pz, y, end: time + period - elapsed });
          const above = (prev?.y ?? y) - 2.15 * Math.max(0, fall) ** 2;
          if (BED.height + above < 0.01) continue; // the depth buffer hides drops behind a bed
          data[n++] = prev?.x ?? px;
          data[n++] = prev?.z ?? pz;
          data[n++] = BED.height + above;
          data[n++] = fall < 0 ? fall / (period - 0.56) : fall;
          if (n === data.length) return data;
        }
      }
    }
    if (n) return views[n / 4];
  };
}

// Drips and loose petals render in separate batches, reusing the same vec2 array.
export const DRIP_VERTEX = `
  if (kind == ${DRIP}) {
    int i = gl_InstanceID * 2;
    vec3 off = vec3(uLoose[i].x, uLoose[i + 1].x, uLoose[i].y) - uEye;
    float deep = dot(off, ahead);
    if (deep < 0.35) return;
    float phase = uLoose[i + 1].y, fall = max(phase, 0.0);
    float grow = smoothstep(-1.0, -0.03, phase);
    float hang = smoothstep(-0.24, 0.0, phase) * (1.0 - smoothstep(0.015, 0.11, fall));
    vAway = length(off) - 0.025; // clear the lip of the leaf
    float height = clamp(pixels(0.022 + 0.037 * grow, deep), 1.15 * uCell.y, 2.75 * uCell.y);
    vMiddle = vec2(dot(off, aside), dot(off, above)) * uFocal * uScale / deep + uCenter;
    vMiddle.y -= height * (0.13 + 0.37 * hang);
    float opacity = (0.67 + 0.33 * grow) * smoothstep(-1.0, -0.85, phase) * (1.0 - smoothstep(0.38, 0.56, fall));
    opacity *= smoothstep(0.04, 0.38, uAfterRain) * smoothstep(0.35, 0.7, deep) * (1.0 - smoothstep(3.0, 4.5, vAway));
    vShape = vec4(uKind, hang, fall, height);
    vTone = vec4(vec3(0.70, 0.94, 1.0) * (1.0 - 0.45 * uSky.w), opacity);
    vOnto = vec4(0.0);
    gl_Position = vec4((vMiddle + (q * vec2(0.35, 0.76) + vec2(0, 0.25)) * height) / uCanvas * 2.0 - 1.0, 0.0, 1.0);
    return;
  }`;

export const dripInk = at => `
  if (kind == ${DRIP}) {
    float hang = vShape.y, fall = vShape.z;
    vec2 p = d / px;
    float bead = letter(${at("o")}, p, px);
    float glimmer = letter(${at(".")}, p + vec2(0.0, 0.02), px);
    float trail = letter(${at("|")}, vec2(p.x, p.y - 0.51), px);
    float ink = solid * max(mix(bead, glimmer, smoothstep(0.02, 0.20, fall)),
      trail * (0.52 * hang + 0.68 * smoothstep(0.11, 0.23, fall)));
    if (ink < 0.02) discard;
    outColor = vec4(mix(tone, vec3(tone.b), hang * 0.60) * ink, ink);
    return;
  }`;
