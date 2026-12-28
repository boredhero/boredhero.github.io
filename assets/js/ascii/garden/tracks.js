// A short, independent trail for each walker. Measure ground actually covered,
// so walking against a fence or turning on the spot leaves no new prints.
import { BED, GLASS } from "./plan.js";

const LIMIT = 24;
const EMPTY = { uPrintCount: [0] };

class Trail {
  marks = [];
  side = 1;
  distance = 0;

  constructor(cat) {
    this.cat = cat;
    this.stride = cat ? 0.265 : 0.54;
  }

  move(x, y, z, walking, step, pack) {
    const dx = x - this.x, dz = z - this.z;
    const distance = this.x === undefined ? Infinity : Math.hypot(dx, dz);
    this.x = x;
    this.z = z;
    // Reset after a jump, an unseen change of place, or a day without snow.
    if (distance > step * (this.cat ? 2.7 : 4.3) || !walking ||
        y > 0.035 && y < BED.height - 0.035) {
      this.distance = 0;
      return;
    }
    this.distance += distance;
    if (this.distance < this.stride) return;
    // Even at a run the longest game frame is shorter than one stride.
    this.distance -= this.stride;
    const fx = dx / distance, fz = dz / distance;
    const side = this.side, offset = side * (this.cat ? 0.066 : 0.125);
    x += fz * offset - fx * this.distance;
    z -= fx * offset + fz * this.distance;
    this.side = -this.side;
    if (Math.abs(x) < GLASS.half && z > GLASS.from && z < GLASS.to) return;
    // The swept centre of the winter walk needs fresh snow. Leave the
    // irregular borders and patchy cover to the shader's exact surface test.
    if (pack.depth < 0.08 && y < 0.04) {
      const edge = 0.98 + 0.05 * Math.sin(z * 2.3);
      const reach = this.cat ? 0.14 : 0.13 * Math.abs(fz) + 0.22 * Math.abs(fx) + 0.026;
      if (Math.abs(x) + reach < edge) return;
    }
    if (this.marks.length === LIMIT) this.marks.shift();
    this.marks.push({ x, z, y, fx, fz, depth: pack.depth, fill: 0, foot: this.cat ? 0 : side });
  }
}

export class Tracks {
  boots = new Trail(false);
  paws = new Trail(true);
  trails = [this.boots, this.paws];
  data = new Float32Array(LIMIT * 8);
  bounds = [0, 0, 0, 0];
  // Reuse the same storage and views, including when the camera turns.
  uploads = Array.from({ length: LIMIT + 1 }, (_, n) => ({
    uPrintCount: [n], uPrintBounds: this.bounds, uPrints: this.data.subarray(0, n * 8),
  }));

  update({ roam, step = 0 }, { eye }, { uPercy, uPercyState, uSeason }, pack, air) {
    const { boots, paws } = this;
    const winter = uSeason[3] > 0.5;
    const dry = !winter && pack.depth < 0.08;
    if (dry && this.dry) return EMPTY;
    this.dry = dry;
    const reset = this.day !== pack.day || this.keep !== pack.keep || dry;
    if (reset) {
      this.day = pack.day;
      this.keep = pack.keep;
      boots.marks.length = paws.marks.length = 0;
      boots.x = paws.x = undefined;
      if (dry) return EMPTY;
    }
    // Continued snowfall fills even a fully covered path. Rain erases the
    // impressions faster, while a quiet flurry leaves them legible for longer.
    const fill = (pack.step ?? step) * (1 / 60 + air.snow / 7 + air.rain / 4);
    for (const trail of this.trails) {
      for (const mark of trail.marks) {
        mark.fill += fill;
        mark.depth = Math.min(mark.depth, pack.depth); // thawed prints cannot return after a new storm
      }
      while (trail.marks[0]?.fill >= 1) trail.marks.shift();
    }
    if (!roam) boots.x = undefined;
    else if (step > 0) boots.move(roam.x, roam.y, roam.z, roam.vy === null, step, pack);
    if (step > 0) {
      paws.move(uPercy[0], uPercy[1], uPercy[2], uPercyState[2] > this.stride, step, pack);
      this.stride = uPercyState[2];
    }

    // Alternate the newest impressions of both trails. Skip distant marks
    // before uploading, and bound the shader search to their footprint.
    let count = 0, left = Infinity, right = -Infinity, near = Infinity, far = -Infinity;
    for (let i = 1; i <= Math.max(boots.marks.length, paws.marks.length); i++) {
      for (const trail of this.trails) {
        const mark = trail.marks[trail.marks.length - i];
        if (!mark || (mark.x - eye[0]) ** 2 + (mark.z - eye[2]) ** 2 > 36) continue;
        const { x, z, fx, fz, y, depth, fill } = mark;
        left = Math.min(left, x); right = Math.max(right, x);
        near = Math.min(near, z); far = Math.max(far, z);
        const j = count * 8, data = this.data;
        data[j] = x; data[j + 1] = z; data[j + 2] = fx; data[j + 3] = fz;
        data[j + 4] = y; data[j + 5] = depth; data[j + 6] = fill; data[j + 7] = mark.foot;
        if (++count === LIMIT) break;
      }
      if (count === LIMIT) break;
    }
    if (!count) return EMPTY;
    this.bounds[0] = left - 0.22; this.bounds[1] = near - 0.22;
    this.bounds[2] = right + 0.22; this.bounds[3] = far + 0.22;
    return this.uploads[count];
  }
}

export const TRACKS = `
uniform float uPrintCount;
uniform vec4 uPrintBounds, uPrints[${LIMIT * 2}];
void tracks(vec3 at, float pad, float needed, inout vec4 c) {
  if (pad > 0.10 || any(lessThan(at.xz, uPrintBounds.xy)) || any(greaterThan(at.xz, uPrintBounds.zw))) return;
  for (int i = 0; i < int(uPrintCount); i++) {
    vec4 mark = uPrints[i * 2];
    vec2 delta = at.xz - mark.xy;
    if (dot(delta, delta) > 0.0484) continue;
    vec4 state = uPrints[i * 2 + 1];
    // A bare patch which later fills in must not reveal earlier steps.
    if (abs(state.x - at.y) > 0.04 || state.y < needed) continue;
    vec2 p = vec2(dot(delta, vec2(mark.w, -mark.z)), dot(delta, mark.zw));
    bool cat = state.w == 0.0;
    float dist;
    if (cat) {
      // Three lobes on the central pad and four toes in an arc.
      float paw = length((p - vec2(0.0, -0.032)) / vec2(0.055, 0.039)) - 1.0;
      paw += 0.14 * cos(p.x * 135.0) * smoothstep(0.027, 0.055, -p.y);
      vec2 toe = vec2(abs(p.x), p.y);
      float inner = length((toe - vec2(0.024, 0.056)) / vec2(0.019, 0.026));
      float outer = length((toe - vec2(0.066, 0.028)) / vec2(0.017, 0.022));
      dist = min(paw * 0.045, (min(inner, outer) - 1.0) * 0.021);
    } else {
      float heel = length(max(abs(p - vec2(0.0, -0.117)) - vec2(0.034, 0.019), 0.0)) - 0.032;
      float ball = length((p - vec2(-0.008 * state.w, 0.065)) / vec2(0.082, 0.115)) - 1.0;
      dist = min(heel, ball * 0.08);
    }
    float aa = clamp(pad * 0.65, 0.005, 0.025);
    if (dist > aa + 0.023) continue;
    float remains = 1.0 - smoothstep(0.12, 1.0, state.z);
    dist += (noise(at.xz * 100.0) - 0.5) * 0.009 + (1.0 - remains) * 0.014;
    float hole = (1.0 - smoothstep(-aa, aa, dist)) * remains;
    float rim = (1.0 - smoothstep(0.0, aa + 0.009, abs(dist - aa))) * remains * remains;
    float tread = cat ? 0.0 : smoothstep(0.67, 0.96, cos(144.0 * (p.y - 0.51 * abs(p.x))));
    dye.rgb = mix(dye.rgb, vec3(1.0, 1.0, 1.0), rim);
    dye.rgb = mix(dye.rgb, vec3(0.31, 0.41, 0.64) + 0.19 * tread, hole);
    c.x = mix(c.x + 0.45 * rim, 0.29 + 0.20 * tread, hole);
    if (hole > 0.5) return;
  }
}`;
