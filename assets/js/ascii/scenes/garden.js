// A vegetable garden at night: corn, staked tomatoes, peppers, a cucumber
// A-frame and herbs in raised beds, under one warm grow light.
import { orbit } from "../path.js";

const FOCAL = 3.3;

export default {
  id: "garden",
  name: "Garden",
  colors: { flowLo: "#3f5239", flowHi: "#a8cf87", accent: "#ffd0a0" },
  camera: orbit({ center: [0.15, 0.2], aim: 1.35, radius: 9.6, height: 2.1, lift: 0.3, focal: FOCAL }),
  mist: 0.2,
  body: `
const float FOCAL = ${FOCAL.toFixed(2)};
const vec3 LAMP = vec3(0.0, 2.72, 0.1);
vec3 eye; vec2 side, toward; // horizontal screen axis, and the direction to the camera

// x, z, height, kind: 0 corn, 1 tomato, 2 pepper, 3 basil, 4 chives, 5 rosemary (+10 = in a pot)
const int PLANTS = 27;
const vec4 PLANT[PLANTS] = vec4[PLANTS](
  vec4(-3.7, 2.0, 2.45, 0.0), vec4(-2.95, 2.65, 2.7, 0.0), vec4(-2.35, 1.95, 2.3, 0.0), vec4(-3.4, 3.1, 2.5, 0.0),
  vec4(2.3, 2.7, 2.55, 0.0), vec4(3.0, 2.1, 2.35, 0.0), vec4(3.65, 2.75, 2.65, 0.0), vec4(3.9, 1.95, 2.3, 0.0),
  vec4(-1.1, 0.1, 1.85, 1.0), vec4(0.0, 0.1, 2.0, 1.0), vec4(1.1, 0.1, 1.8, 1.0),
  vec4(-3.3, -1.0, 1.0, 2.0), vec4(-2.6, -1.35, 1.1, 2.0), vec4(-1.95, -0.95, 0.95, 2.0),
  vec4(-1.05, -2.3, 0.55, 3.0), vec4(-0.5, -2.35, 0.6, 4.0), vec4(0.05, -2.25, 0.5, 3.0), vec4(0.6, -2.35, 0.62, 5.0), vec4(1.1, -2.3, 0.52, 4.0),
  vec4(-0.7, 2.75, 0.62, 5.0), vec4(-0.05, 2.7, 0.55, 3.0), vec4(0.65, 2.75, 0.65, 4.0),
  vec4(2.05, -2.55, 0.5, 13.0), vec4(-2.15, -2.75, 0.62, 15.0), vec4(-4.45, 0.35, 0.9, 12.0), vec4(4.35, 0.5, 0.55, 14.0), vec4(1.75, 1.4, 0.5, 13.0)
);
// Raised beds: centre x, centre z, half width, half depth
const int BEDS = 7;
const vec4 BED[BEDS] = vec4[BEDS](
  vec4(-3.05, 2.5, 1.15, 0.95), vec4(3.1, 2.4, 1.15, 0.85), vec4(0.0, 0.1, 1.65, 0.5), vec4(-2.65, -1.15, 1.05, 0.55),
  vec4(2.9, -0.75, 1.15, 0.7), vec4(0.05, -2.3, 1.5, 0.36), vec4(0.0, 2.75, 1.15, 0.36)
);

bool box(vec3 rd, vec3 c, vec3 h, inout float best, out vec3 n) {
  vec3 m = 1.0 / rd, k = abs(m) * h, o = m * (eye - c), a = -o - k, b = -o + k;
  float tn = max(max(a.x, a.y), a.z), tf = min(min(b.x, b.y), b.z);
  n = vec3(0);
  if (tn > tf || tn < 0.0 || tn > best) return false;
  best = tn;
  n = -sign(rd) * step(a.yzx, a.xyz) * step(a.zxy, a.xyz);
  return true;
}
float lampAt(vec3 q) {
  vec3 d = q - LAMP;
  return 1.0 / (1.0 + dot(d, d) * 0.24) * smoothstep(0.35, -0.5, d.y);
}
vec2 aim(float a) { return vec2(cos(a), sin(a)); }

// One arching leaf, seen from wherever the camera is. front keeps the nearest one.
void leaf(vec2 q, vec2 from, vec2 dir, float len, float rise, float droop, float wide, float rib, float pad, inout vec4 c, inout float front) {
  float e = dot(dir, side) * len, near = dot(dir, toward);
  if (abs(e) < 0.07) e = e < 0.0 ? -0.07 : 0.07;
  float s = (q.x - from.x) / e;
  if (s <= 0.0 || s >= 1.0 || near < front) return;
  float slope = (rise - 2.0 * droop * s) / e;
  float th = max(wide * 2.3 * sqrt(s) * (1.0 - s * s), pad) * min(sqrt(1.0 + slope * slope), 2.6);
  float d = (q.y - from.y - rise * s + droop * s * s) / th;
  if (abs(d) > 1.0) return;
  front = near;
  float lum = 0.3 + 0.36 * smoothstep(-0.8, 1.0, d) + 0.16 * near;
  if (abs(d) < rib) lum += 0.26;
  c = vec4(lum, STROKE, 0.0, atan(slope) / 3.14159 + 1.0);
}
void fruit(vec2 q, vec2 at, vec2 r, float pad, inout vec4 c) {
  vec2 d = (q - at) / max(r, vec2(pad));
  float k = dot(d, d);
  if (k < 1.0) c = vec4(0.3 + 0.7 * smoothstep(1.35, 0.1, length(d - vec2(-0.3, 0.35))), LIGHT, 1.0, 0.0);
}

vec4 corn(vec2 q, float h, float seed, float pad) {
  vec4 c = vec4(0);
  float front = -2.0, row = seed * 40.0;
  if (q.y < h && abs(q.x) < max(0.034, pad)) c = vec4(0.5 + 0.2 * step(0.85, fract(q.y * 4.0)), STROKE, 0.0, 0.5);
  for (int i = 0; i < 9; i++) { // leaves alternate either side of the stalk
    float f = float(i), r = hash(vec2(f, row));
    float len = 0.95 - 0.045 * abs(f - 4.0) - 0.05 * r;
    leaf(q, vec2(0.0, h * (0.1 + f * 0.092)), aim(row + f * 3.14159 + (r - 0.5) * 1.1),
         len, 0.62 + 0.05 * f, 0.95 + 0.25 * r - 0.03 * f, 0.047, 0.16, pad * 0.75, c, front);
  }
  // Ears with silk, then the tassel
  for (int i = 0; i < 2; i++) {
    float f = float(i);
    vec2 e = aim(row + 0.7 + f * 2.9), at = vec2(dot(e, side) * 0.09, h * (0.44 + 0.13 * f));
    vec2 d = q - at; d.x -= d.y * 0.25 * sign(at.x);
    float w = 0.062 * sqrt(max(0.0, 1.0 - pow(abs(d.y) / 0.17, 2.0)));
    if (abs(d.y) < 0.17 && abs(d.x) < max(w, pad * 0.8)) c = d.y > 0.1 ? vec4(0.8, LIGHT, 0.9, 0.0) : vec4(0.8, STROKE, 0.08, 0.53);
  }
  float up = q.y - h * 0.97;
  if (up > 0.0 && up < 0.36) for (int i = 0; i < 5; i++) {
    float a = (float(i) - 2.0) * 0.3;
    if (abs(q.x - up * a - up * up * a * 1.6) < max(0.014, pad * 0.55)) c = vec4(0.66, STROKE, 0.35, 0.5 - a * 0.3);
  }
  return c;
}
vec4 tomato(vec2 q, float h, float seed, float pad) {
  vec4 c = vec4(0);
  float front = -2.0, row = seed * 31.0;
  float stem = 0.05 * sin(q.y * 5.0 + row);
  if (q.y < h * 0.9 && abs(q.x - stem) < max(0.024, pad * 0.8)) c = vec4(0.5, STROKE, 0.0, 0.5);
  for (int i = 0; i < 11; i++) { // wide, ragged, drooping leaves
    float f = float(i), r = hash(vec2(f, row)), k = f / 10.0;
    float len = (0.6 - 0.27 * k * k * k) * (0.8 + 0.35 * r), rag = 0.65 + 0.5 * hash(vec2(floor(q.x * 17.0), f + row));
    leaf(q, vec2(0.0, h * (0.16 + k * 0.78)), aim(row + f * 2.4), len, 0.3 + 0.22 * r, 0.36 + 0.2 * r, 0.1 * rag, 0.1, pad * 0.7, c, front);
  }
  if (abs(q.x - 0.07) < max(0.018, pad * 0.55) && q.y < h * 1.08 && (c.y < 0.5 || front < 0.1)) c = vec4(0.72, SOLID, 0.12, 0.0);
  for (int i = 0; i < 8; i++) { // fruit in loose trusses
    float f = float(i), r = hash(vec2(f + 3.0, row));
    vec2 e = aim(row + floor(f / 2.0) * 2.1 + mod(f, 2.0) * 0.5);
    if (dot(e, toward) < -0.55) continue;
    fruit(q, vec2(dot(e, side) * (0.2 + 0.1 * r), h * (0.24 + 0.17 * floor(f / 2.0)) - 0.13 * mod(f, 2.0)), vec2(0.074 + 0.03 * r), pad * 1.2, c);
  }
  return c;
}
vec4 pepper(vec2 q, float h, float seed, float pad) {
  vec4 c = vec4(0);
  float front = -2.0, row = seed * 23.0;
  if (q.y < h * 0.5 && abs(q.x) < max(0.026, pad * 0.8)) c = vec4(0.45, STROKE, 0.0, 0.5);
  float fork = (q.y - h * 0.35) * 0.55;
  if (q.y > h * 0.35 && q.y < h * 0.85 && abs(abs(q.x) - fork) < max(0.016, pad * 0.6)) c = vec4(0.45, STROKE, 0.0, 0.5 - sign(q.x) * 0.15);
  for (int i = 0; i < 12; i++) {
    float f = float(i), r = hash(vec2(f, row));
    vec2 d = aim(row + f * 2.4);
    leaf(q, vec2(dot(d, side) * 0.13, h * (0.42 + 0.047 * f)), d, 0.34 + 0.1 * r, 0.2 + 0.15 * r, 0.3, 0.075, 0.14, pad * 0.7, c, front);
  }
  for (int i = 0; i < 5; i++) { // tapering peppers, hanging
    float f = float(i);
    vec2 e = aim(row + 1.0 + f * 1.9);
    if (dot(e, toward) < -0.4) continue;
    vec2 at = q - vec2(dot(e, side) * 0.25, h * (0.42 + 0.08 * f));
    float k = -at.y / 0.24;
    if (k > 0.0 && k < 1.0 && abs(at.x - 0.02 * k * k) < max(0.052 * sqrt(1.0 - k * k) , pad * 0.6)) c = vec4(0.95 - 0.35 * k, LIGHT, 0.95, 0.0);
  }
  return c;
}
vec4 herb(vec2 q, float h, float kind, float seed, float pad) {
  vec4 c = vec4(0);
  if (kind < 3.5) { // basil: a dome of cupped leaves
    float front = -2.0;
    for (int i = 0; i < 11; i++) {
      float f = float(i), r = hash(vec2(f, seed * 9.0));
      vec2 d = aim(seed * 20.0 + f * 2.4);
      leaf(q, vec2(dot(d, side) * 0.09, h * (0.2 + 0.065 * f)), d, 0.3 - 0.011 * f, 0.2, 0.26, 0.07, 0.12, pad * 0.7, c, front);
    }
  } else if (kind < 4.5) { // chives: a spray of blades with round flowers
    for (int i = 0; i < 13; i++) {
      float f = float(i), a = (f - 6.0) / 6.0 + (hash(vec2(f, seed)) - 0.5) * 0.12, top = h * (1.15 - 0.4 * a * a);
      float k = q.y / top;
      if (k < 1.0 && abs(q.x - a * (0.07 + 0.3 * k * k)) < max(0.01, pad * 0.5)) c = vec4(0.35 + 0.45 * k, STROKE, 0.0, 0.5 - a * k * 0.32);
      if (mod(f, 4.0) < 0.5 && length(q - vec2(a * 0.37, top)) < max(0.045, pad)) return vec4(0.7, SPARK, 0.0, 0.0);
    }
  } else { // rosemary: upright needled spikes
    for (int i = 0; i < 7; i++) {
      float f = float(i), a = (f - 3.0) / 3.0, top = h * (1.1 - 0.35 * abs(a) - 0.15 * hash(vec2(f, seed)));
      float k = q.y / top, x = q.x - a * (0.1 + 0.2 * k);
      if (k < 1.0 && abs(x) < max(0.04 * (1.15 - k), pad * 0.6)) c = vec4(0.3 + 0.4 * k, STROKE, 0.0, 0.5 - sign(x) * 0.17);
    }
  }
  return c;
}
vec4 plant(vec2 q, vec4 it, float seed, float pad) {
  float kind = it.w;
  if (kind > 9.5) { // clay pot
    kind -= 10.0;
    if (q.y < 0.36) {
      float w = 0.17 + 0.16 * q.y + (q.y > 0.28 ? 0.035 : 0.0);
      if (abs(q.x) > w) return vec4(0);
      return vec4((q.y > 0.28 ? 0.6 : 0.36) * (0.65 + 0.5 * smoothstep(w, -w, q.x)), SOLID, 0.35, 0.0);
    }
    q.y -= 0.36;
  } else q.y -= 0.38;
  if (q.y < 0.0) return vec4(0);
  if (kind < 0.5) return corn(q, it.z, seed, pad);
  if (kind < 1.5) return tomato(q, it.z, seed, pad);
  if (kind < 2.5) return pepper(q, it.z, seed, pad);
  return herb(q, it.z, kind, seed, pad);
}

// Cucumbers climb a leaning lattice on each side of an A-frame.
void trellis(vec3 rd, float cell, inout float best, inout vec4 c) {
  for (int i = 0; i < 2; i++) {
    float lean = i == 0 ? 1.0 : -1.0;
    vec3 n = normalize(vec3(0.0, 0.3, -lean));
    float den = dot(rd, n);
    if (abs(den) < 1e-3) continue;
    float t = dot(vec3(2.9, 2.3, -0.75) - eye, n) / den;
    if (t < 0.0 || t > best) continue;
    vec3 q = eye + rd * t;
    vec2 u = vec2(q.x - 2.9, q.y - 0.38);
    float pad = cell * t;
    if (abs(u.x) > 1.02 || u.y < 0.0 || u.y > 1.95) continue;
    vec4 hit = vec4(0);
    vec2 g = abs(fract(vec2(u.x / 0.34, u.y / 0.325)) - 0.5);
    if (1.02 - abs(u.x) < max(0.045, pad) || 1.95 - u.y < max(0.05, pad)) hit = vec4(0.62, SOLID, 0.12, 0.0);
    else if (0.5 - g.x < max(0.03, pad * 0.45) || 0.5 - g.y < max(0.02, pad * 0.4)) hit = vec4(0.3, SOLID, 0.05, 0.0);
    // Broad lobed leaves on wandering vines
    vec2 k = u / vec2(0.33, 0.29), id = floor(k);
    float r = hash(id + float(i) * 13.0 + 2.0);
    vec2 d = (fract(k) - 0.5 - (vec2(r, hash(id + 5.0)) - 0.5) * 0.3) * vec2(0.33, 0.29);
    d.x += 0.012 * sin(uTime * 0.9 + id.x * 2.0 + id.y);
    float a = atan(d.x, -d.y), len = length(d), lobe = 0.142 + 0.028 * cos(a * 5.0);
    if (r > 0.13 + 0.16 * u.y && len < lobe) {
      float vein = step(abs(sin(a * 2.5)), 0.2) * 0.2;
      hit = vec4(0.36 + 0.36 * smoothstep(-0.12, 0.12, d.y) + vein, STROKE, 0.0, fract(0.5 - a / 3.14159 + 1.0));
    }
    vec2 kc = vec2(u.x / 0.5 + 0.2, u.y / 0.62), ic = floor(kc);
    vec2 dc = (fract(kc) - vec2(0.5, 0.5)) * vec2(0.5, 0.62);
    float rc = hash(ic + float(i) * 7.0 + 11.0);
    if (rc > 0.5 && u.y < 1.8) { // hanging cucumbers
      float y = abs(dc.y) / 0.23, w = 0.06 * sqrt(max(0.0, 1.0 - y * y * y));
      if (y < 1.0 && abs(dc.x - 0.02 * y) < w + 0.035) hit = vec4(0.06, SOLID, 0.0, 0.0); // dark gap, so they stand out
      if (y < 1.0 && abs(dc.x - 0.02 * y) < max(w, pad * 0.8)) hit = vec4(0.98 - 0.3 * step(0.0, dc.x), STROKE, 0.1, 0.5);
    }
    if (hit.y > 0.0) { best = t; c = hit; c.x *= i == (eye.z < -0.75 ? 0 : 1) ? 1.0 : 0.5; }
  }
}
float mote(vec2 at, float grid, float rarity) { // one-character points scattered on a grid
  vec2 g = floor(at * grid), one = vec2(0.6, 1.0) * cellHeight() / FOCAL * grid;
  float s = hash(g + 3.0);
  vec2 away = abs(fract(at * grid) - vec2(hash(g + 7.0), hash(g + 9.0)) * 0.7 - 0.15);
  return s > rarity && all(lessThan(away, one * 0.5)) ? (s - rarity) / (1.0 - rarity) + 0.01 : 0.0;
}
vec4 beyond(vec3 rd) {
  vec2 way = normalize(rd.xz);
  float az = atan(way.x, way.y), el = rd.y / length(rd.xz);
  float trees = 0.03 + 0.06 * noise(way * 3.5 + 9.0) + 0.045 * noise(way * 13.0) + 0.015 * noise(way * 60.0);
  if (el < trees) return vec4(0.05 + 0.035 * noise(vec2(az * 30.0, el * 50.0)) + 0.03 * uSky.y, STROKE, 0.0, 0.5 + 0.35 * (noise(way * 40.0 + el * 30.0) - 0.5));
  float glow = exp(-(el - trees) * 9.0) * (uSky.z + 0.5 * uSky.x);
  float drift = noise(way * 3.0 + vec2(uTime * 0.012, el * 14.0)) * 0.6 + noise(way * 8.0 + vec2(el * 30.0, -uTime * 0.015)) * 0.4;
  float cover = smoothstep(0.5, 0.85, drift) * (0.06 + 0.42 * uSky.y + 0.22 * uSky.z + 0.25 * uSky.x);
  if (cover + glow * 0.3 > 0.07) return vec4(cover * 0.5 + glow * 0.28, WATER, glow * 0.75, 0.0);
  float s = mote(vec2(az, el), 22.0, 0.88);
  if (s > 0.0) return vec4((0.35 + 0.2 * sin(uTime * 0.5 + s * 90.0) + 0.3 * s) * (uSky.w + 0.25), SPARK, 0.0, 0.0);
  return vec4(0);
}
vec4 scene(vec2 p) {
  eye = uEye;
  vec3 f = normalize(uTarget - eye), r = normalize(cross(vec3(0, 1, 0), f)), up = cross(f, r);
  vec3 rd = normalize(r * p.x + up * p.y + f * FOCAL);
  rd += vec3(1e-5); // keep the slab tests away from division by zero
  side = r.xz;
  toward = normalize(eye.xz - uTarget.xz);
  float cell = 0.5 * cellHeight() / FOCAL; // half a character, per unit of distance
  float sky = 0.8 + 0.35 * uSky.y + 0.2 * uSky.z + 0.1 * uSky.x;
  float middle = length(eye.xz - uTarget.xz);

  float best = 1e4;
  vec4 c = vec4(0);
  vec3 n;
  bool own = false; // carries its own light
  // Lamp, its hood, and the timber frame it hangs from
  if (box(rd, LAMP, vec3(0.72, 0.045, 0.13), best, n)) { c = vec4(1.0, LIGHT, 0.75, 0.0); own = true; }
  if (box(rd, LAMP + vec3(0, 0.1, 0), vec3(0.8, 0.05, 0.18), best, n)) { c = vec4(0.42, SOLID, 0.2, 0.0); own = true; }
  for (int i = 0; i < 2; i++) {
    float s = i == 0 ? -1.0 : 1.0;
    if (box(rd, vec3(s * 1.95, 1.6, 0.1), vec3(0.055, 1.6, 0.055), best, n)) c = vec4(0.62, SOLID, 0.12, 0.0);
    if (box(rd, vec3(s * 0.55, 2.98, 0.1), vec3(0.012 + cell * 4.0, 0.17, 0.012), best, n)) { c = vec4(0.4, SOLID, 0.1, 0.0); own = true; }
  }
  if (box(rd, vec3(0.0, 3.2, 0.1), vec3(2.15, 0.055, 0.055), best, n)) { c = vec4(0.5, SOLID, 0.12, 0.0); own = true; }
  for (int i = 0; i < BEDS; i++) {
    vec4 b = BED[i];
    if (!box(rd, vec3(b.x, 0.19, b.y), vec3(b.z, 0.19, b.w), best, n)) continue;
    vec3 q = eye + rd * best;
    own = false;
    if (n.y > 0.5) {
      vec2 rim = vec2(b.z, b.w) - abs(q.xz - b.xy);
      c = min(rim.x, rim.y) < 0.055 ? vec4(0.7, SOLID, 0.1, 0.0) : vec4(0.12 + 0.12 * noise(q.xz * 14.0), SOLID, 0.0, 0.0);
    } else {
      float along = abs(n.x) > 0.5 ? q.z : q.x, board = fract(q.y / 0.19);
      c = vec4((board < 0.18 ? 0.08 : 0.55) * (0.8 + 0.4 * noise(vec2(along * 1.5, floor(q.y / 0.19) * 9.0 + float(i)))) * (abs(n.x) > 0.5 ? 0.7 : 1.0), SOLID, 0.08, 0.0);
    }
  }
  trellis(rd, cell, best, c);
  for (int i = 0; i < PLANTS; i++) {
    vec4 it = PLANT[i];
    float t = dot(it.xy - eye.xz, toward) / min(dot(rd.xz, toward), -1e-3);
    if (t < 0.5 || t > best) continue;
    vec3 q = eye + rd * t;
    vec2 u = vec2(dot(q.xz - it.xy, side), q.y);
    if (abs(u.x) > 1.05 || u.y < 0.0 || u.y > it.z + 0.85) continue;
    float seed = hash(it.xy + 4.0);
    float gust = noise(vec2(uTime * 0.45 + it.x * 0.4, it.y)) - 0.5;
    u.x -= (gust * 0.11 + 0.012 * sin(uTime * 1.6 + seed * 40.0)) * u.y * u.y * 0.4;
    vec4 hit = plant(u, it, seed, cell * t);
    if (hit.y > 0.5) { best = t; c = hit; own = hit.y == LIGHT; }
  }

  bool ground = false;
  if (c.y < 0.5) {
    if (rd.y > -0.002) c = beyond(rd);
    else {
      best = -eye.y / rd.y;
      vec3 q = eye + rd * best;
      float far = length(q.xz);
      if (far > 19.0) c = beyond(rd);
      else { // bark paths
        ground = true;
        float chip = noise(q.xz * vec2(9.0, 9.0));
        c = vec4(0.05 + 0.15 * smoothstep(0.45, 0.9, chip) * smoothstep(17.0, 5.0, far), SOLID, 0.0, 0.0);
      }
    }
  }
  if (best < 1e3) {
    vec3 q = eye + rd * best;
    float lit = lampAt(q), deep = best - middle;
    // Behind the lamp sinks into the dark; nearer than it stays crisp and cooler
    float air = mix(1.12, 0.5, smoothstep(-1.0, 4.2, deep));
    if (ground) { c.x += lit * 0.75 * (0.35 + 0.65 * noise(q.xz * 7.0)); c.z = lit * 0.9; }
    else if (!own) {
      c.x = c.x * (0.82 * sky * air + 1.0 * lit);
      c.z = clamp(c.z + lit * 0.42, 0.0, 0.6);
    } else if (c.y == LIGHT && q.y < LAMP.y - 0.2) c.x *= 0.62 * air + 0.55 * lit;
    c.z = max(c.z, uSky.z * 0.14);
  }

  // Fireflies wander the beds, each fading in and out over several seconds
  for (int i = 0; i < 9; i++) {
    float k = float(i);
    vec3 at = vec3(4.2 * sin(k * 2.4 + uTime * 0.05), 0.9 + 0.5 * mod(k, 4.0) + 0.25 * sin(uTime * 0.4 + k), 3.6 * cos(k * 1.7 + uTime * 0.043));
    vec3 v = at - eye;
    float z = dot(v, f);
    if (z < 1.0 || z > best) continue;
    vec2 d = abs(p - vec2(dot(v, r), dot(v, up)) * FOCAL / z);
    float blink = smoothstep(0.1, 0.9, sin(uTime * 0.7 + k * 2.1));
    if (d.x < 0.32 * cellHeight() && d.y < 0.5 * cellHeight() && blink > 0.02)
      return vec4(blink * (0.95 - 0.5 * uSky.y), LIGHT, 1.0, 0.0);
  }
  return c;
}`,
};
