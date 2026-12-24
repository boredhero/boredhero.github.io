// Endless turning pillars on a still, reflective floor.
// Pillars stand on a grid; each ray walks the grid and only marches inside
// a pillar's bounding cylinder, so twisted shapes stay cheap and hole-free.
import { orbit } from "../path.js";

const FOCAL = 2.1;

export default {
  id: "pillars",
  name: "Pillars",
  colors: { flowLo: "#4a3048", flowHi: "#b58fae", accent: "#ff9d8a" },
  camera: orbit({ center: [0, 0], aim: 3.3, radius: 16, height: 2.5, lift: 0.6, focal: FOCAL }),
  mist: 0.34,
  body: `
const float STEP = 3.7;      // grid spacing
const float FAR = 58.0;
vec3 eye; float focal; vec3 lamp;

struct Pillar { vec2 at; float r; float kind; float seed; };

// Which pillar stands in a grid square. r = 0 means none.
Pillar pillar(vec2 id) {
  float s = hash(id + 41.0), k = hash(id + 87.0);
  float ring = length(id) * STEP;
  Pillar p = Pillar(id * STEP, 0.0, floor(k * 4.0), s);
  if (ring < 0.1) { p.r = 1.7; p.kind = 2.0; return p; } // the centrepiece
  if (ring > 9.0 && ring < 21.0) return p;               // clear path for the camera
  if (ring < 9.0) { if (s < 0.5) return p; p.r = 0.62 + 0.3 * s; if (p.kind == 2.0) p.kind = 1.0; return p; }
  if (s < 0.2) return p;
  p.at += (vec2(hash(id + 3.0), hash(id + 5.0)) - 0.5) * 1.3;
  p.r = 0.75 + 0.55 * k;
  return p;
}
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

// Signed distance (approximate) to a pillar, in its own space.
float carve(vec3 q, Pillar p) {
  float r = p.r, y = q.y, way = p.seed > 0.6 ? 1.0 : -1.0;
  if (p.kind != 2.0) { // some hang from above, some stop short of it
    if (p.seed > 0.84) r *= smoothstep(1.3, 4.2, y);
    else if (p.seed > 0.7) r *= 1.0 - smoothstep(3.6, 6.6, y);
    if (r < 0.02) return 0.3;
  }
  float spin = uTime * 0.07 * way + p.seed * 6.0;
  if (p.kind < 0.5) { // sharp-edged flutes
    float a = atan(q.z, q.x) - y * 0.6 * way - spin;
    r *= 1.0 + 0.1 * sin(y * 0.9 + p.seed * 9.0);
    return length(q.xz) - r * (0.8 + 0.2 * (1.0 - abs(sin(a * 4.0))));
  }
  if (p.kind < 1.5) { // a square shaft, wrung like cloth
    vec2 u = abs(turn(y * 0.72 * way + spin) * q.xz) - r * 0.66;
    return max(u.x, u.y);
  }
  if (p.kind < 2.5) { // three strands with air between them
    float d = 1e3, w = r * (0.5 + 0.1 * sin(y * 0.8 - uTime * 0.15));
    for (int i = 0; i < 3; i++) {
      float a = y * 0.62 * way + spin + float(i) * 2.0944;
      d = min(d, length(q.xz - w * vec2(cos(a), sin(a))) - r * 0.34);
    }
    return d;
  }
  // floating drums, neighbours turning against each other
  float h = 1.25, n = floor(y / h), f = (fract(y / h) - 0.5) * h;
  float a = spin * (mod(n, 2.0) < 0.5 ? 2.0 : -2.0) + n * 0.9;
  vec2 u = turn(a) * q.xz, v = abs(u), g = abs(turn(1.0472) * u), m = abs(turn(-1.0472) * u);
  return max(max(v.x, max(g.x, m.x)) - r * 0.8, abs(f) - h * 0.41);
}
struct Hit { float t; vec3 n; Pillar p; };

// Walks grid squares front to back. budget limits total march steps.
Hit trace(vec3 ro, vec3 rd, float reach, int squares, int budget) {
  Hit none = Hit(1e4, vec3(0), Pillar(vec2(0), 0.0, 0.0, 0.0));
  vec2 d = rd.xz; d += vec2(lessThan(abs(d), vec2(1e-5))) * 2e-5;
  float flat_ = dot(d, d);
  vec2 id = floor(ro.xz / STEP + 0.5), s = sign(d);
  vec2 next = ((id + 0.5 * s) * STEP - ro.xz) / d, hop = STEP / abs(d);
  int used = 0;
  for (int i = 0; i < 18; i++) {
    if (i >= squares || used >= budget) break;
    Pillar p = pillar(id);
    if (p.r > 0.0) {
      vec2 o = ro.xz - p.at;
      float b = dot(o, d) / flat_, bound = p.r * 1.12;
      float disc = b * b - (dot(o, o) - bound * bound) / flat_;
      if (disc > 0.0) {
        float w = sqrt(disc), t = max(-b - w, 0.0), end = min(-b + w, reach);
        for (int j = 0; j < 22; j++) {
          if (t > end || used >= budget) break;
          used++;
          vec3 q = ro + rd * t; q.xz -= p.at;
          float f = carve(q, p);
          if (f < 0.004 + t * 0.0012) {
            vec2 e = vec2(0.012 + t * 0.001, 0.0);
            vec3 n = vec3(carve(q + e.xyy, p) - f, carve(q + e.yxy, p) - f, carve(q + e.yyx, p) - f);
            return Hit(t, n / max(length(n), 1e-5), p);
          }
          t += max(f * 0.66, 0.014);
        }
      }
    }
    float leave = min(next.x, next.y);
    if (leave > reach) break;
    if (next.x < next.y) { id.x += s.x; next.x += hop.x; } else { id.y += s.y; next.y += hop.y; }
  }
  return none;
}
float ambient() { return 0.85 + 0.3 * uSky.x + 0.5 * uSky.y + 0.1 * uSky.z; }

// Stone under a cool side light and rim, plus the wandering lamp.
vec4 stone(Hit h, vec3 q, vec3 rd, vec3 side) {
  vec3 key = normalize(-side * 0.85 + vec3(0, 0.4, 0) - vec3(rd.x, 0, rd.z) * 0.35);
  float fog = exp(-max(h.t - 13.0, 0.0) * 0.11);
  float lit = 0.12 + 0.88 * max(dot(h.n, key), 0.0);
  float rim = pow(1.0 - clamp(dot(h.n, -rd), 0.0, 1.0), 3.0);
  float seam = 1.0;
  if (h.p.kind > 0.5 && h.p.kind < 1.5) seam = fract(q.y / 0.62) < 0.12 ? 0.3 : 1.0; // courses
  if (h.p.kind > 1.5 && h.p.kind < 2.5) seam = 0.8 + 0.35 * step(0.5, fract(q.y * 1.3 + h.p.seed));
  float cool = (0.02 + 0.72 * lit * lit + 0.26 * lit + 0.22 * rim) * seam * ambient();
  cool *= 0.45 + 0.55 * smoothstep(11.0, 4.0, q.y); // tops dissolve into the dark
  vec3 to = lamp - q; float far2 = dot(to, to);
  float warm = max(dot(h.n, to / sqrt(far2 + 1e-4)), 0.0) * 3.8 / (1.0 + far2 * 0.5) * seam;
  // Distant stone keeps a faint, even tone so its outline still reads against the void
  float tone = mix(0.035 + 0.2 * lit, cool, fog) + warm;
  tone *= mix(smoothstep(FAR, FAR * 0.55, h.t), 1.0, fog);
  float glow = uSky.z * 0.8 * (1.0 - fog) * smoothstep(7.0, 0.5, q.y); // dusk behind the far rows
  tone += glow * 0.2;
  return vec4(tone, SOLID, clamp(warm / (cool * fog + warm + 0.12) + glow, 0.0, 0.92), 0.0);
}
vec4 scene(vec2 p) {
  focal = ${FOCAL.toFixed(2)};
  eye = uEye;
  vec3 f = normalize(uTarget - eye), side = normalize(cross(vec3(0, 1, 0), f));
  vec3 rd = normalize(side * p.x + cross(f, side) * p.y + f * focal);
  // The lamp threads the gap between the centre and its neighbours
  float la = uTime * 0.11 + 1.4;
  lamp = vec3(cos(la) * 2.2, 2.7 + 1.1 * sin(uTime * 0.17), sin(la) * 2.2);
  lamp += side * uPointer.x * 0.5 * uPointerOn;

  float ground = rd.y < -1e-3 ? -eye.y / rd.y : 1e4;
  Hit h = trace(eye, rd, min(ground, FAR), 18, 42);
  float near = min(h.t, ground);

  vec3 toLamp = lamp - eye; float lt = dot(toLamp, rd);
  float miss = length(toLamp - rd * lt);
  if (lt < near && miss < 0.2) return vec4(1.0, LIGHT, 0.75, 0.0);

  // Ribbons hanging in the gaps, always turned towards us
  vec4 cloth = vec4(0); float clothT = near;
  for (int i = 0; i < 7; i++) {
    float k = float(i), a = k * 2.39996 + 0.5, r = 2.7 + 5.2 * hash(vec2(k, 2.0));
    vec2 at = vec2(cos(a), sin(a)) * r, face = normalize(eye.xz - at);
    float den = dot(rd.xz, face); if (abs(den) < 1e-4) continue;
    float t = dot(at - eye.xz, face) / den;
    if (t < 0.0 || t > clothT) continue;
    vec3 q = eye + rd * t;
    float low = 0.9 + 2.0 * hash(vec2(k, 6.0)), hang = q.y - low;
    if (hang < 0.0 || q.y > 11.0) continue;
    float free_ = exp(-hang * 0.32), wave = q.y * 1.5 + k * 2.0 - uTime * 0.5;
    float x = dot(q.xz - at, vec2(-face.y, face.x)) + sin(wave) * 0.3 * free_ + sin(uTime * 0.21 + k) * 0.25 * free_;
    float lean = cos(wave) * 0.45 * free_;
    float w = (0.09 + 0.1 * abs(sin(q.y * 0.8 + k + uTime * 0.2))) * smoothstep(0.0, 0.7, hang);
    if (abs(x) > w) continue;
    vec3 v = lamp - q; float warm = 1.5 / (1.0 + dot(v, v) * 1.1);
    float fold = 0.5 + 0.5 * sin(x * 26.0 + q.y * 2.0);
    float tone = (0.26 + 0.36 * fold) * exp(-max(t - 14.0, 0.0) * 0.1) * ambient() * smoothstep(11.0, 5.0, q.y);
    cloth = vec4(tone + warm * 0.7, STROKE, clamp(warm * 1.3, 0.0, 0.85), 0.5 - atan(lean) / 3.14159 * (dot(side.xz, vec2(-face.y, face.x)) > 0.0 ? -1.0 : 1.0));
    clothT = t;
  }
  if (cloth.y > 0.0) return cloth;
  if (h.t < ground) return stone(h, eye + rd * h.t, rd, side);

  if (ground < FAR) { // still water
    vec3 g = eye + rd * ground;
    float from = length(g.xz), slow = noise(g.xz * vec2(1.3) + uTime * 0.12);
    float wave = sin(from * 5.0 - uTime * 0.7 + slow * 2.0);
    vec2 out_ = g.xz / max(from, 0.01);
    vec3 n = normalize(vec3(out_.x * wave * 0.012, 1.0, out_.y * wave * 0.012) + vec3(slow - 0.5, 0, noise(g.zx * 1.7 - uTime * 0.1) - 0.5) * 0.03);
    vec3 up = reflect(rd, n); up.y = max(up.y, 0.002);
    Hit m = trace(g + vec3(0, 0.02, 0), up, FAR * 0.7, 11, 22);
    float fade = exp(-ground * 0.02);
    float ring = smoothstep(0.86, 1.0, wave) * smoothstep(0.42, 0.7, slow) * exp(-ground * 0.045);
    vec2 pool = lamp.xz - g.xz; float warm = 0.5 / (1.0 + dot(pool, pool) * 0.7);
    vec4 c = vec4(0.05 * fade + ring * 0.26 + warm * (0.35 + 0.65 * ring), WATER, clamp(warm * 2.2 + uSky.z * 0.25 * (1.0 - fade), 0.0, 0.85), 0.0);
    if (m.t < 1e3) {
      m.t += ground;
      vec4 s = stone(m, g + up * (m.t - ground), up, side);
      float keep = 0.5 + 0.22 * wave;
      if (s.x * keep > c.x) c = vec4(s.x * keep, WATER, s.z, 0.0);
    }
    vec3 lr = lamp * vec3(1, -1, 1) - eye; float along = dot(lr, rd);
    if (length((lr - rd * along) * vec3(1, 0.35, 1)) < 0.15) c = vec4(0.85, WATER, 0.9, 0.0);
    return c;
  }
  // Air: slow fog bands low down, drifting motes above
  float el = rd.y / length(rd.xz);
  vec2 way = normalize(rd.xz);
  float bank = noise(way * 5.0 + vec2(uTime * 0.02, el * 9.0)) * 0.6 + noise(way * 13.0 + vec2(el * 26.0, uTime * 0.03)) * 0.4;
  float low = exp(-max(el, 0.0) * 5.5);
  float fogs = smoothstep(0.45, 0.8, bank) * low * (0.1 + 0.3 * uSky.x + 0.26 * uSky.y) + low * (0.34 * uSky.z + 0.05 * uSky.x);
  float az = atan(way.x, way.y);
  vec2 u = vec2(az * 20.0, el * 20.0 - uTime * 0.02), one = vec2(0.6, 1.0) * cellHeight() / focal * 20.0, id = floor(u);
  float s = hash(id + 13.0);
  if (s > 0.93 && all(lessThan(abs(fract(u) - 0.5), one * 0.5)))
    return vec4(0.25 + 0.3 * hash(id) + 0.14 * sin(uTime * 0.6 + s * 400.0), SPARK, 0.25, 0.0);
  if (fogs > 0.035) return vec4(fogs, WATER, uSky.z * low * 0.75, 0.0);
  return vec4(0);
}`,
};
