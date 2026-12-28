// Downtown Pittsburgh from Mount Washington: the Point, the skyline,
// Fort Pitt Bridge, the incline and the river between them.
import { orbit } from "../path.js";

const FOCAL = 6;

export default {
  id: "pittsburgh",
  name: "Pittsburgh",
  colors: { flowLo: "#3d2742", flowHi: "#a98bb0", accent: "#ffb454" },
  camera: orbit({ center: [1.0, 16.7], aim: 1.4, radius: 33, height: 2.3, lift: 1.3, focal: FOCAL }),
  mist: 0.3,
  body: /* glsl */ `
struct Hit { float t; vec3 n; vec3 c; vec3 h; float id; };
vec3 eye; mat3 look; float focal;

void box(vec3 ro, vec3 rd, vec2 at, vec2 half_, float base, float top, float id, inout Hit hit) {
  vec3 h = vec3(half_.x, (top - base) * 0.5, half_.y), c = vec3(at.x, (top + base) * 0.5, at.y);
  vec3 m = 1.0 / rd, k = abs(m) * h, o = m * (ro - c);
  vec3 a = -o - k, b = -o + k;
  float tn = max(max(a.x, a.y), a.z), tf = min(min(b.x, b.y), b.z);
  if (tn > tf || tn < 0.0 || tn > hit.t) return;
  hit = Hit(tn, -sign(rd) * step(a.yzx, a.xyz) * step(a.zxy, a.xyz), c, h, id);
}
// Downtown from OpenStreetMap (c OpenStreetMap contributors, ODbL): real positions,
// footprints and heights. Boxes are stored in the frame of whichever of the two street
// grids they follow: centre, half size; then height and facade style.
const int COUNT = 94, GRID_A = 65;
const vec4 PLAN[94] = vec4[94](
  vec4(10.44, -23.15, 0.68, 0.61), vec4(6.83, -23.13, 0.79, 0.66), vec4(12.22, -21.67, 0.38, 0.51),
  vec4(2.58, -12.92, 0.39, 0.39), vec4(5.21, -17.22, 0.50, 0.43), vec4(6.66, -20.44, 0.56, 0.29),
  vec4(8.23, -16.04, 0.28, 0.44), vec4(2.55, -22.73, 0.44, 0.33), vec4(11.20, -21.65, 0.26, 0.49),
  vec4(6.65, -16.16, 0.57, 0.33), vec4(9.42, -20.54, 0.49, 0.26), vec4(6.28, -14.76, 0.18, 0.73),
  vec4(15.94, -21.50, 0.53, 0.34), vec4(-0.57, -10.50, 0.29, 0.54), vec4(8.05, -18.95, 0.55, 0.30),
  vec4(14.01, -21.68, 0.59, 0.50), vec4(11.08, -19.86, 0.36, 0.24), vec4(10.83, -20.58, 0.63, 0.34),
  vec4(5.16, -21.77, 0.58, 0.26), vec4(3.46, -11.11, 0.68, 0.32), vec4(4.09, -20.96, 0.23, 0.15),
  vec4(2.77, -16.91, 0.20, 0.21), vec4(2.78, -17.36, 0.21, 0.25), vec4(10.58, -21.63, 0.35, 0.51),
  vec4(1.63, -17.30, 0.31, 0.61), vec4(3.52, -15.65, 0.30, 0.17), vec4(3.48, -20.98, 0.27, 0.18),
  vec4(3.41, -16.26, 0.20, 0.18), vec4(5.79, -9.99, 0.44, 0.44), vec4(-0.49, -12.21, 0.40, 0.41),
  vec4(4.94, -28.50, 0.47, 0.32), vec4(3.42, -15.05, 0.20, 0.16), vec4(6.66, -21.54, 0.63, 0.56),
  vec4(-0.61, -13.04, 0.28, 0.27), vec4(9.21, -21.86, 0.30, 0.24), vec4(4.08, -15.46, 0.36, 0.56),
  vec4(4.14, -35.65, 0.58, 0.69), vec4(6.68, -18.66, 0.60, 0.54), vec4(12.07, -20.07, 0.33, 0.46),
  vec4(2.37, -17.01, 0.21, 0.32), vec4(2.04, -9.33, 0.66, 0.38), vec4(3.50, -16.92, 0.32, 0.22),
  vec4(2.78, -17.76, 0.21, 0.16), vec4(4.71, -36.86, 0.22, 0.21), vec4(1.64, -13.27, 0.30, 0.49),
  vec4(0.55, -11.06, 0.42, 0.35), vec4(-0.28, -16.86, 0.19, 0.22), vec4(3.33, -19.02, 0.17, 0.16),
  vec4(8.06, -17.06, 0.55, 0.24), vec4(-0.19, -30.30, 0.67, 1.07), vec4(9.52, -18.72, 0.62, 0.56),
  vec4(3.54, -26.08, 1.05, 0.77), vec4(9.54, -17.88, 0.60, 0.30), vec4(1.93, -11.17, 0.51, 0.27),
  vec4(3.75, -12.17, 0.51, 0.29), vec4(-0.72, -19.63, 0.20, 0.23), vec4(1.54, -24.48, 0.36, 0.15),
  vec4(5.64, -12.88, 0.17, 0.32), vec4(3.74, -23.23, 0.48, 0.78), vec4(-0.49, -13.50, 0.40, 0.19),
  vec4(13.01, -21.67, 0.41, 0.51), vec4(13.21, -23.07, 1.32, 0.51), vec4(0.19, -16.89, 0.13, 0.24),
  vec4(1.62, -21.03, 0.30, 0.27), vec4(0.55, -28.57, 0.29, 0.42), vec4(12.70, -3.97, 0.57, 0.59),
  vec4(15.99, -5.48, 0.48, 0.26), vec4(16.42, -4.30, 0.70, 0.32), vec4(8.43, -1.31, 0.65, 0.20),
  vec4(8.40, -3.08, 0.67, 0.71), vec4(18.18, -4.39, 0.44, 0.22), vec4(18.21, -2.86, 0.13, 0.23),
  vec4(24.28, -10.87, 0.50, 0.61), vec4(24.98, -13.56, 0.24, 0.27), vec4(17.13, -1.30, 0.32, 0.47),
  vec4(17.30, -4.28, 0.18, 0.35), vec4(26.66, -14.22, 0.35, 0.35), vec4(23.08, -12.60, 1.37, 0.88),
  vec4(15.22, -2.71, 0.31, 0.41), vec4(11.42, -1.58, 0.26, 0.63), vec4(17.18, -2.35, 0.28, 0.16),
  vec4(13.60, -4.35, 0.13, 0.29), vec4(23.99, -3.67, 0.13, 0.27), vec4(21.55, -2.68, 0.26, 0.41),
  vec4(18.63, -2.54, 0.24, 0.55), vec4(22.93, -16.24, 0.33, 0.49), vec4(20.21, -4.34, 0.13, 0.30),
  vec4(13.03, -1.81, 0.26, 0.27), vec4(20.88, -1.13, 0.29, 0.58), vec4(20.89, -1.88, 0.29, 0.24),
  vec4(13.89, -3.69, 0.19, 0.29), vec4(29.29, -21.56, 0.32, 0.25), vec4(-1.02, 10.08, 1.92, 1.58),
  vec4(12.37, 5.68, 1.42, 1.25));
const vec2 SIZE[94] = vec2[94](
  vec2(5.57, 2.0), vec2(4.80, 1.0), vec2(3.86, 6.0), vec2(3.61, 3.0), vec2(3.61, 4.0), vec2(3.48, 5.0),
  vec2(3.39, 4.0), vec2(3.24, 1.0), vec2(3.15, 5.0), vec2(2.80, 0.0), vec2(2.61, 0.0), vec2(2.39, 4.0),
  vec2(2.37, 1.0), vec2(2.35, 1.0), vec2(2.30, 0.0), vec2(2.26, 0.0), vec2(2.26, 0.0), vec2(2.24, 5.0),
  vec2(2.20, 0.0), vec2(2.02, 0.0), vec2(1.98, 6.0), vec2(1.98, 6.0), vec2(1.98, 5.0), vec2(1.85, 5.0),
  vec2(1.82, 5.0), vec2(1.73, 1.0), vec2(1.73, 0.0), vec2(1.72, 0.0), vec2(1.65, 0.0), vec2(1.65, 0.0),
  vec2(1.57, 1.0), vec2(1.57, 1.0), vec2(1.57, 5.0), vec2(1.49, 5.0), vec2(1.49, 5.0), vec2(1.49, 6.0),
  vec2(1.40, 0.0), vec2(1.40, 0.0), vec2(1.32, 5.0), vec2(1.32, 5.0), vec2(1.32, 6.0), vec2(1.32, 0.0),
  vec2(1.24, 0.0), vec2(1.24, 5.0), vec2(1.16, 0.0), vec2(1.07, 0.0), vec2(1.07, 5.0), vec2(1.07, 0.0),
  vec2(1.07, 1.0), vec2(1.07, 6.0), vec2(1.07, 5.0), vec2(1.07, 1.0), vec2(1.07, 1.0), vec2(1.07, 5.0),
  vec2(0.99, 1.0), vec2(0.99, 0.0), vec2(0.99, 0.0), vec2(0.99, 6.0), vec2(0.95, 1.0), vec2(0.91, 1.0),
  vec2(0.91, 6.0), vec2(0.83, 1.0), vec2(0.74, 5.0), vec2(0.74, 1.0), vec2(0.74, 0.0), vec2(3.34, 0.0),
  vec2(2.96, 0.0), vec2(2.85, 4.0), vec2(2.23, 1.0), vec2(2.20, 5.0), vec2(2.07, 0.0), vec2(1.90, 0.0),
  vec2(1.65, 5.0), vec2(1.57, 0.0), vec2(1.49, 0.0), vec2(1.49, 1.0), vec2(1.32, 1.0), vec2(1.16, 6.0),
  vec2(1.07, 5.0), vec2(1.07, 1.0), vec2(0.99, 1.0), vec2(0.99, 1.0), vec2(0.99, 0.0), vec2(0.99, 0.0),
  vec2(0.99, 5.0), vec2(0.91, 5.0), vec2(0.91, 1.0), vec2(0.83, 1.0), vec2(0.83, 5.0), vec2(0.83, 0.0),
  vec2(0.74, 0.0), vec2(0.74, 1.0), vec2(0.83, 9.0), vec2(0.65, 9.0));
// Facades: 0 plain, 1 floors, 2 U.S. Steel, 3 PPG Place, 4 glass, 5 speckled, 6 dark, 9 ballpark
const vec2 AU = vec2(-0.8988, 0.4384), AV = vec2(-0.4384, -0.8988);
const vec2 BU = vec2(-0.3256, 0.9455), BV = vec2(-0.9455, -0.3256);
vec3 gridA(vec3 p) { return vec3(dot(p.xz, AU), p.y, dot(p.xz, AV)); }
vec3 gridB(vec3 p) { return vec3(dot(p.xz, BU), p.y, dot(p.xz, BV)); }
void skylineA(vec3 ro, vec3 rd, inout Hit h) {
  for (int i = 0; i < GRID_A; i++) box(ro, rd, PLAN[i].xy, PLAN[i].zw, 0.0, SIZE[i].x, float(i), h);
  for (int i = 0; i < 6; i++) { // Gulf Tower's lit pyramid
    float s = float(i) * 0.13;
    box(ro, rd, vec2(12.22, -21.67), vec2(0.38, 0.51) * (1.0 - float(i) / 6.0), 3.86 + s, 3.99 + s, 107.0, h);
  }
  box(ro, rd, vec2(11.20, -21.65), vec2(0.16, 0.29), 3.15, 3.40, 108.0, h);
  box(ro, rd, vec2(2.55, -22.73), vec2(0.05), 3.24, 3.79, 107.0, h);
  box(ro, rd, vec2(6.83, -23.13), vec2(0.63, 0.53), 4.80, 4.98, 108.0, h);
  box(ro, rd, vec2(6.83, -23.13), vec2(0.35, 0.30), 4.98, 5.16, 107.0, h);
  for (int i = 0; i < 4; i++) { // PPG Place spires
    vec2 c = vec2(i % 2 == 0 ? -1.0 : 1.0, i < 2 ? -1.0 : 1.0) * vec2(0.32, 0.32);
    box(ro, rd, vec2(2.58, -12.92) + c, vec2(0.08), 3.61, 4.03, 107.5, h);
    box(ro, rd, vec2(2.58, -12.92) + c * vec2(0.3, 1.0), vec2(0.05), 3.61, 3.83, 107.5, h);
  }
}
void skylineB(vec3 ro, vec3 rd, inout Hit h) {
  for (int i = GRID_A; i < COUNT; i++) box(ro, rd, PLAN[i].xy, PLAN[i].zw, 0.0, SIZE[i].x, float(i), h);
  for (int i = 0; i < 5; i++) { // Fifth Avenue Place
    float s = float(i) * 0.15;
    box(ro, rd, vec2(12.70, -3.97), vec2(0.48, 0.50) * (1.0 - float(i) / 5.5), 3.34 + s, 3.49 + s, 108.0, h);
  }
  box(ro, rd, vec2(12.70, -3.97), vec2(0.045), 4.09, 5.09, 107.5, h);
}
// "UPMC" in lights on the U.S. Steel Tower, five rows of twenty columns.
float sign_(vec2 u) {
  if (any(lessThan(u, vec2(0))) || any(greaterThanEqual(u, vec2(20, 5)))) return 0.0;
  int rows[5] = int[5](0x97227, 0x94B68, 0x972A8, 0x94228, 0x64227);
  return float((rows[4 - int(u.y)] >> (19 - int(u.x))) & 1);
}
vec4 building(Hit h, vec3 q, float dist, float away) {
  float sky = 0.75 + 0.35 * uSky.y + 0.25 * uSky.z;
  if (h.id == 107.5) return vec4(0.95, LIGHT, 0.3, 0.0); // white crown lights
  if (h.id == 107.0) return vec4(0.72 + 0.14 * sin(uTime * 0.6 + h.c.x), LIGHT, 1.0, 0.0);
  bool side = abs(h.n.x) > 0.5, roof = abs(h.n.y) > 0.5;
  if (h.id == 108.0) return vec4((side ? 0.3 : 0.85) * sky, SOLID, 0.15, 0.0);
  int kind = int(SIZE[int(h.id)].y);
  float cell = cellHeight() / focal * dist; // world height of one character here
  float half_ = side ? h.h.z : h.h.x, top = h.c.y + h.h.y;
  vec2 u = vec2(side ? q.z - h.c.z : q.x - h.c.x, q.y);
  float tone = 0.35 + 1.25 * hash(vec2(h.id, 4.0));
  float deep = away - length(uTarget.xz - eye.xz); // behind or in front of centre
  float haze = 1.2 - 0.5 * smoothstep(-9.0, 9.0, deep); // nearer rows stand out
  float lum = (roof ? 0.42 : side ? 0.17 : 0.27) * tone * haze;
  float street = exp(-q.y * 4.5); // warm glow from the streets
  // Rows further back sink into haze below the roofline in front of them
  float back = smoothstep(-6.0, 6.0, deep);
  float fade = mix(1.0, smoothstep(0.7, top, q.y) * 1.15 + 0.1, back);
  float warm = max(uSky.z * (side ? 0.0 : 0.2), street * 0.75);
  if (roof) return vec4(lum * sky, SOLID, warm, 0.0);

  vec2 pane = vec2(0.075, 0.115) * (cell > 0.085 ? 2.0 : 1.0);
  float spread = 0.6, busy = 1.0;
  if (kind == 2) { // U.S. Steel: dark, vertical ribs, rooftop sign
    lum = side ? 0.09 : 0.13;
    if (abs(fract(u.x / 0.2) - 0.5) < 0.17) lum += side ? 0.05 : 0.12;
    busy = 1.25;
    float below = top - q.y;
    if (below < 0.6) {
      float across = u.x * (side ? sign(h.n.x) : -sign(h.n.z));
      if (sign_((vec2(across, u.y) - vec2(-0.5, top - 0.5)) / vec2(0.05, 0.068)) > 0.5) return vec4(1.0, LIGHT, 0.12, 0.0);
      if (below > 0.08) return vec4(0.03, SOLID, 0.0, 0.0);
    }
  } else if (kind == 3) { // PPG Place: mirrored glass between bright piers
    float sheen = noise(vec2(u.x * 3.0 + u.y * 1.4 + eye.x * 0.5, u.y * 0.8));
    lum = (side ? 0.12 : 0.24) + 0.26 * smoothstep(0.35, 0.8, sheen);
    if (abs(fract(u.x / 0.21) - 0.5) < 0.16) lum += 0.22;
    busy = 0.8;
  } else if (kind == 4) { // pale glass towers
    lum = (side ? 0.16 : 0.4) + 0.2 * noise(vec2(u.x * 2.0 - u.y, u.y * 0.7 + h.id));
    busy = 0.7;
  } else if (kind == 1) { // strong floor lines
    lum *= fract(u.y / 0.2) < 0.45 ? 1.75 : 0.6;
  } else if (kind == 5) {
    lum *= 0.8 + 0.8 * step(0.5, hash(floor(u / pane) + h.id));
    busy = 0.8;
  } else if (kind == 6) lum *= 0.4;
  else if (kind == 9) return vec4(top - q.y < 0.22 ? 0.9 : 0.3 + 0.3 * step(0.5, fract(u.x * 2.2)), top - q.y < 0.22 ? LIGHT : SOLID, 0.45, 0.0);
  lum *= sky * fade;
  float edge = 0.62 * cell;
  if (top - q.y < edge || half_ - abs(u.x) < edge * 0.6)
    return vec4(lum + (side ? 0.28 : 0.4) * haze * (0.3 + 0.7 * fade), SOLID, warm, 0.0);

  vec2 w = floor(u / pane), r = fract(u / pane);
  float s = hash(w + h.id * 7.0 + (side ? 31.0 : 0.0));
  float beat = floor(uTime * 0.07 + s * 11.0);
  float on = s > 0.9 ? hash(w + beat) : hash(w * 1.7 + h.id);
  on = mix(on, hash(vec2(w.y, h.id)), 0.5); // whole floors tend to be lit together
  float lit = (0.12 * uSky.y + 0.2 * uSky.x + 0.44 * uSky.z + 0.41 * uSky.w) * busy;
  if (on > 1.0 - lit && r.x < spread && r.y < 0.6 && q.y > 0.1)
    return vec4((0.42 + 0.5 * hash(w + 2.0)) * (side ? 0.8 : 1.0) * (0.55 + 0.45 * fade), LIGHT, 0.55 + 0.4 * hash(vec2(h.id, 2.0)), 0.0);
  return vec4(lum * (0.88 + 0.24 * noise(u * 9.0 + h.id)) + street * 0.22, SOLID, warm, 0.0);
}
// Bridge from a to b, both on land. Kinds: 0 arch, 1 suspension, 2 plain truss, 3 lens truss.
void bridge(vec3 ro, vec3 rd, vec2 a, vec2 b, float rise, int kind, inout float best, inout vec4 c) {
  vec2 d = b - a; float len = length(d); d /= len;
  vec2 n = vec2(-d.y, d.x);
  float den = dot(rd.xz, n);
  if (abs(den) < 1e-4) return;
  for (int i = 0; i < 2; i++) {
    float t = dot(a + n * (float(i) * 0.3 - 0.15) - ro.xz, n) / den;
    if (t < 0.0 || t > best) continue;
    vec3 q = ro + rd * t;
    float s = dot(q.xz - a, d), u = s / len * 2.0 - 1.0;
    if (abs(u) > 1.0 || q.y > 2.2 || q.y < 0.0) continue;
    float pad = 0.55 * cellHeight() / focal * t;
    float deck = 0.36 * smoothstep(1.0, 0.72, abs(u)) + 0.03; // ramps come down to the ground
    float dim = i == 0 ? 1.0 : 0.45, beam = max(0.035, pad);
    float m = u / 0.62, top = -1.0; // the main span
    if (kind == 0 && abs(m) < 1.0) top = deck - 0.12 + (rise + 0.12) * (1.0 - m * m);
    if (kind == 1) {
      float span = u / 0.42;
      top = deck + 0.04 + rise * (abs(u) < 0.42 ? span * span : max(0.0, 1.0 - (abs(u) - 0.42) / 0.3));
    }
    if (kind == 2 && abs(m) < 1.0) top = deck + max(rise, 0.1);
    if (kind == 3 && abs(m) < 1.0) top = deck + rise * abs(sin(m * 3.14159));
    vec4 hit = vec4(0);
    if (abs(q.y - deck) < beam) {
      float cars = step(0.78, hash(vec2(floor((s - uTime * (i == 0 ? 0.3 : -0.26)) * 4.0), float(i))));
      hit = vec4(0.42 + 0.5 * cars, LIGHT, 0.75, 0.0);
    } else if (top > 0.0 && abs(q.y - top) < beam) hit = vec4(0.8, LIGHT, 1.0, 0.0);
    else if (kind == 1 && abs(abs(u) - 0.42) * len * 0.5 < max(0.06, pad * 0.6) && q.y < deck + rise + 0.08) hit = vec4(0.85, LIGHT, 1.0, 0.0);
    else if (top > 0.0 && q.y > deck && q.y < top && fract(s * 3.0) < 0.2) hit = vec4(0.28, LIGHT, 0.85, 0.0);
    else if (q.y < deck && abs(fract(u * 1.6 + 0.5) - 0.5) < 0.03) hit = vec4(0.36, SOLID, 0.1, 0.0);
    if (hit.y > 0.0) { hit.x *= dim; best = t; c = hit; }
  }
}
// A point one character wide, scattered through a grid. Returns 0 or a random value.
float dot_(vec2 at, float grid, float rarity) {
  vec2 g = floor(at * grid), one = vec2(0.6, 1.0) * cellHeight() / focal * grid;
  float s = hash(g + 3.0);
  vec2 away = abs(fract(at * grid) - vec2(hash(g + 7.0), hash(g + 9.0)) * 0.7 - 0.15);
  return s > rarity && all(lessThan(away, one * 0.5)) ? (s - rarity) / (1.0 - rarity) + 0.01 : 0.0;
}
float clouds(float az, float el) {
  return noise(vec2(az * 4.0 + uTime * 0.012, el * 22.0)) * 0.6 + noise(vec2(az * 11.0 + uTime * 0.02, el * 48.0)) * 0.4;
}
vec4 heavens(vec3 rd) {
  vec2 way = normalize(rd.xz);
  float az = atan(way.x, way.y), el = rd.y / length(rd.xz);
  float ridge = 0.004 + 0.034 * noise(way * 2.6 + 7.0) + 0.004 * noise(way * 34.0);
  if (el < ridge) {
    if (el < ridge * 0.8 && dot_(vec2(az, el), 62.0, 0.93) > 0.0) return vec4(0.42, LIGHT, 0.75, 0.0);
    return vec4(0.05 + 0.1 * noise(vec2(az, el) * 60.0), STROKE, 0.0, 0.5 + 0.1 * sin(az * 30.0));
  }
  float glow = exp(-(el - ridge) * 13.0) * (uSky.z + 0.55 * uSky.x);
  float cloud = mix(clouds(az, el), clouds(az - sign(az) * 6.28318, el), 0.5 * smoothstep(2.5, 3.14159, abs(az)));
  float cover = smoothstep(0.52, 0.85, cloud) * (0.12 + 0.4 * uSky.y + 0.32 * uSky.z + 0.2 * uSky.x);
  if (cover + glow * 0.3 > 0.07) return vec4(cover * 0.62 + glow * 0.3, WATER, glow * 0.7, 0.0);
  float s = dot_(vec2(az, el), 26.0, 0.88);
  if (s > 0.0) return vec4((0.35 + 0.3 * sin(uTime * 0.5 + s * 90.0) + 0.3 * s) * (uSky.w + 0.25), SPARK, 0.0, 0.0);
  return vec4(0);
}
vec4 world(vec3 ro, vec3 rd, out float dist) {
  Hit none = Hit(1e4, vec3(0), vec3(0), vec3(0), 0.0);
  vec4 c = vec4(0);
  dist = 1e4;
  // Everything downtown fits in this slab, so most rays skip the loops.
  Hit bound = none;
  box(ro, rd, vec2(1.53, 14.29), vec2(13.42, 21.22), 0.0, 6.4, 0.0, bound);
  if (bound.t < 1e4) {
    Hit h = none;
    vec3 oa = gridA(ro), da = gridA(rd), ob = gridB(ro), db = gridB(rd);
    skylineA(oa, da, h);
    float ta = h.t;
    skylineB(ob, db, h);
    dist = h.t;
    if (dist < 1e4) {
      vec3 q = h.t < ta ? ob + db * dist : oa + da * dist;
      c = building(h, q, dist, length(ro.xz + rd.xz * dist - eye.xz));
    }
  }
  bridge(ro, rd, vec2(-13.42, -14.65), vec2(-4.05, -21.77), 1.15, 0, dist, c); // West End
  bridge(ro, rd, vec2(-8.05, 4.60), vec2(-1.85, 5.22), 0.80, 0, dist, c); // Fort Duquesne
  bridge(ro, rd, vec2(7.90, -1.43), vec2(2.13, 5.47), 0.80, 0, dist, c); // Fort Pitt
  bridge(ro, rd, vec2(-9.40, 12.68), vec2(-4.52, 14.08), 0.55, 1, dist, c); // Roberto Clemente
  bridge(ro, rd, vec2(-10.80, 15.32), vec2(-5.50, 16.50), 0.55, 1, dist, c); // Andy Warhol
  bridge(ro, rd, vec2(-11.32, 17.37), vec2(-6.63, 19.32), 0.55, 1, dist, c); // Rachel Carson
  bridge(ro, rd, vec2(-14.87, 21.92), vec2(-8.47, 25.07), 0.30, 2, dist, c); // Fort Wayne
  bridge(ro, rd, vec2(16.80, 12.83), vec2(9.75, 16.63), 0.35, 3, dist, c); // Smithfield Street
  bridge(ro, rd, vec2(23.28, 20.23), vec2(12.08, 22.53), 0.00, 2, dist, c); // Panhandle
  bridge(ro, rd, vec2(23.32, 19.52), vec2(11.15, 25.57), 0.00, 2, dist, c); // Liberty
  bridge(ro, rd, vec2(-20.58, 28.63), vec2(-13.37, 35.17), 0.60, 0, dist, c); // 16th Street
  // A riverboat working its way past the Point
  Hit boat = none;
  boat.t = dist;
  vec2 at = mix(vec2(-4.6, -12.0), vec2(2.0, -1.6), 0.5 - 0.5 * cos(uTime * 0.02));
  box(ro, rd, at, vec2(0.42, 0.2), 0.0, 0.1, 30.0, boat);
  box(ro, rd, at, vec2(0.3, 0.14), 0.1, 0.24, 31.0, boat);
  if (boat.t < dist) { dist = boat.t; c = boat.id > 30.5 ? vec4(0.85, LIGHT, 0.95, 0.0) : vec4(0.4, SOLID, 0.2, 0.0); }
  return c;
}
// The Ohio, Monongahela and Allegheny as centre lines with half widths.
const vec4 RIVER[16] = vec4[16](
  vec4(-2.23, -6.10, -6.13, -15.95), vec4(-6.13, -15.95, -9.27, -21.77), vec4(-9.27, -21.77, -16.95, -29.53),
  vec4(-16.95, -29.53, -33.90, -34.13), vec4(-2.23, -6.10, 1.65, -2.18), vec4(1.65, -2.18, 6.57, 4.22),
  vec4(6.57, 4.22, 12.00, 13.43), vec4(12.00, 13.43, 16.07, 22.93), vec4(16.07, 22.93, 16.75, 35.37),
  vec4(16.75, 35.37, 15.98, 55.42), vec4(-2.23, -6.10, -3.40, 1.37), vec4(-3.40, 1.37, -6.90, 13.22),
  vec4(-6.90, 13.22, -11.28, 23.27), vec4(-11.28, 23.27, -17.98, 31.18), vec4(-17.98, 31.18, -30.15, 43.05),
  vec4(-30.15, 43.05, -44.02, 55.52));
const float REACH[16] = float[16](
  2.83, 2.83, 2.83, 2.83, 2.75, 2.08, 2.08, 2.08,
  2.08, 2.08, 2.33, 2.25, 2.25, 2.33, 2.50, 2.67);
float shore(vec2 g) { // > 0 on land
  float d = 1e3;
  for (int i = 0; i < 16; i++) {
    vec2 a = RIVER[i].xy, b = RIVER[i].zw - a, p = g - a;
    d = min(d, length(p - b * clamp(dot(p, b) / dot(b, b), 0.0, 1.0)) - REACH[i]);
  }
  return d;
}
vec4 scene(vec2 p) {
  focal = ${FOCAL.toFixed(2)};
  eye = uEye;
  vec3 f = normalize(uTarget - eye), r = normalize(cross(vec3(0, 1, 0), f));
  vec3 rd = normalize(r * p.x + cross(f, r) * p.y + f * focal);

  // The hillside we are standing on, with the incline running down it
  float away = 9.0 * min(uScroll, 1.0 - uScroll);
  float crest = -0.93 + 0.09 * noise(vec2(p.x * 3.0 + uScroll, 1.0)) + 0.05 * p.x * p.x - away;
  float wind = noise(vec2(p.x * 1.6 - uTime * 0.35, p.y * 2.0));
  vec2 rail = normalize(vec2(1.0, -0.62)), at = p - vec2(0.62, -0.74 - away);
  float along = dot(at, rail), off = abs(dot(at, vec2(-rail.y, rail.x)));
  if (p.y < crest + 0.02 * noise(vec2(p.x * 60.0, 3.0))) {
    float car = min(abs(along - 0.3 - 0.2 * sin(uTime * 0.13)), abs(along - 0.3 + 0.2 * sin(uTime * 0.13)));
    if (along > 0.0 && off < 0.035) return car < 0.045 ? vec4(0.95, LIGHT, 1.0, 0.0) : vec4(0.34, SOLID, 0.15, 0.0);
    float lum = 0.16 + 0.34 * noise(p * vec2(11.0, 15.0)) + 0.18 * wind;
    return vec4(lum * (0.8 + 0.3 * uSky.y), STROKE, 0.0, 0.5 - 0.2 * (wind - 0.35) + 0.12 * (hash(floor(p * 50.0)) - 0.5));
  }

  float dist;
  vec4 c = world(eye, rd, dist);
  // Fountain at the tip of the Point
  vec2 base = vec2(0.0), facing = normalize(eye.xz - base);
  float ft = dot(base - eye.xz, facing) / dot(rd.xz, facing);
  if (ft > 0.0 && ft < dist) {
    vec3 q = eye + rd * ft - vec3(base.x, 0.05, base.y);
    q.x = dot(q.xz, vec2(-facing.y, facing.x));
    float jet = 0.62 + 0.05 * sin(uTime * 1.3), spray = 0.035 + 0.12 * q.y;
    if (q.y > 0.0 && q.y < jet && abs(q.x) < spray)
      return vec4(0.75 - 0.4 * q.y + 0.2 * hash(vec2(floor(q.x * 40.0), floor(q.y * 20.0 - uTime * 6.0))), STROKE, 0.3, 0.5 - q.x * 1.5);
  }
  if (dist < 1e4) return c;
  if (rd.y > -0.004) return heavens(rd);

  float t = -eye.y / rd.y;
  vec3 g = eye + rd * t;
  float land = shore(g.xz);
  if (land > 0.0) {
    // Neighbourhoods: streets of lamps between blocks of dark roofs
    float one = cellHeight() / focal * t; // one character, in world units
    vec3 local = g.x > -2.0 ? gridA(g) : gridB(g);
    vec2 size = vec2(1.15, 0.72), lot = floor(local.xz / size), in_ = (fract(local.xz / size) - 0.5) * size;
    vec2 gap = size * 0.5 - abs(in_); // distance to the street on each side
    float town = smoothstep(0.2, 0.6, noise(g.xz * 0.13 + 3.0) + 0.1);
    float near = min(gap.x, gap.y), along = gap.x < gap.y ? local.z : local.x;
    float tall = one * min(1.0 / max(-rd.y, 0.05), 6.0) * 0.5;
    if (land < 0.09) return vec4(fract((g.x + g.z) * 1.7) < 0.3 ? 0.6 : 0.2, LIGHT, 0.6, 0.0);
    // Far away many lamps share a character, so keep only some and dim them
    float far = smoothstep(22.0, 60.0, t), keep = hash(floor(local.xz * 1.3) + 11.0);
    if (keep < far * 1.05) return vec4(0.06 + 0.08 * noise(g.xz), STROKE, 0.0, 0.5);
    if (land > 0.35 && town > 0.3 && near < max(0.03, tall * 0.5) && fract(along * 1.9 + hash(lot)) < max(0.05, one * 1.2))
      return vec4((0.34 + 0.3 * hash(lot + 5.0)) * (1.0 - 0.6 * far), LIGHT, 0.8, 0.0);
    if (land > 0.35 && near > 0.09 && hash(lot + 2.0) < town * 0.75) {
      vec2 house = floor(local.xz * vec2(9.0, 11.0));
      if (hash(house) > 0.9) return vec4(0.42 * (1.0 - 0.6 * far), LIGHT, 0.75, 0.0);
      return vec4(0.07 + 0.16 * hash(house + 1.0), SOLID, 0.12, 0.0);
    }
    return vec4(0.1 + 0.17 * noise(g.xz * 2.0), STROKE, 0.0, 0.5 + 0.1 * sin(g.x * 3.0 + uTime * 0.4));
  }
  // River: reflect the city through moving ripples
  float calm = noise(g.xz * vec2(1.1, 3.4) + vec2(uTime * 0.14, uTime * 0.3));
  float chop = noise(g.xz * vec2(2.6, 9.0) - vec2(uTime * 0.2, uTime * 0.5));
  vec3 n = normalize(vec3((calm - 0.5) * 0.07, 1.0, (chop - 0.5) * 0.16));
  float rt;
  vec4 m = world(g + vec3(0, 0.01, 0), reflect(rd, n), rt);
  float broken = smoothstep(0.3, 0.62, chop);
  float flow = smoothstep(0.7, 0.9, chop) * 0.34 + 0.09;
  return vec4(max(m.x * (0.3 + 0.62 * broken), flow), WATER, m.z * (0.35 + 0.6 * broken), 0.0);
}`,
};
