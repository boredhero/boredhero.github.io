// Downtown Pittsburgh from Mount Washington: the Point, the skyline,
// Fort Pitt Bridge, the incline and the river between them.
import { orbit } from "../path.js";

const FOCAL = 2.95;

export default {
  id: "pittsburgh",
  name: "Pittsburgh",
  colors: { flowLo: "#3d2742", flowHi: "#a98bb0", accent: "#ffb454" },
  camera: orbit({ center: [0.6, 5.6], aim: 1.95, radius: 17.4, height: 2.35, lift: 1.1, focal: FOCAL }),
  mist: 0.3,
  body: `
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
// Building footprints measured from the Pittsburgh photo on this site:
// centre x, centre z, half width, half depth, then height and facade style.
const int COUNT = 63;
const vec4 PLAN[COUNT] = vec4[COUNT](
  vec4(-2.69, 5.00, 0.42, 0.36), vec4(-1.64, 4.60, 0.55, 0.47), vec4(0.46, 4.20, 0.86, 0.50),
  vec4(2.65, 4.20, 0.71, 0.50), vec4(1.74, 5.40, 0.91, 0.50), vec4(3.71, 4.70, 0.27, 0.23),
  vec4(5.16, 5.00, 0.48, 0.41), vec4(4.55, 4.00, 0.64, 0.50), vec4(6.49, 5.00, 0.46, 0.39),
  vec4(7.42, 5.60, 0.25, 0.21), vec4(-4.58, 8.60, 0.35, 0.30), vec4(-2.89, 7.20, 0.48, 0.41),
  vec4(-2.05, 8.20, 0.70, 0.50), vec4(-2.33, 7.50, 0.36, 0.31), vec4(-0.73, 6.00, 0.61, 0.50),
  vec4(-0.10, 6.90, 0.38, 0.32), vec4(-0.45, 5.40, 0.72, 0.50), vec4(0.66, 7.20, 0.34, 0.29),
  vec4(1.32, 8.40, 0.50, 0.42), vec4(1.41, 6.30, 0.43, 0.36), vec4(2.61, 7.60, 0.29, 0.25),
  vec4(3.39, 6.20, 0.60, 0.50), vec4(5.21, 6.40, 0.29, 0.25), vec4(5.50, 6.00, 0.25, 0.21),
  vec4(5.98, 6.60, 0.13, 0.11), vec4(4.39, 6.60, 0.31, 0.26), vec4(-8.00, 7.60, 0.44, 0.37),
  vec4(-5.76, 7.00, 0.54, 0.46), vec4(-7.15, 7.80, 0.40, 0.34), vec4(-6.51, 6.20, 0.45, 0.39),
  vec4(-5.40, 6.00, 0.53, 0.45), vec4(-4.90, 7.20, 0.38, 0.33), vec4(-3.86, 5.40, 0.52, 0.44),
  vec4(-9.75, 6.52, 0.21, 0.30), vec4(-9.66, 7.10, 0.33, 0.20), vec4(-9.06, 7.68, 0.37, 0.23),
  vec4(-7.42, 6.31, 0.36, 0.23), vec4(-7.16, 7.49, 0.35, 0.29), vec4(-6.61, 7.64, 0.35, 0.25),
  vec4(-5.98, 7.81, 0.20, 0.24), vec4(-5.32, 8.60, 0.29, 0.24), vec4(-4.70, 8.33, 0.41, 0.27),
  vec4(-3.68, 6.83, 0.35, 0.25), vec4(-2.76, 7.16, 0.22, 0.30), vec4(-2.11, 5.63, 0.30, 0.22),
  vec4(-1.19, 5.66, 0.22, 0.21), vec4(-0.86, 8.21, 0.33, 0.21), vec4(-0.13, 7.01, 0.37, 0.29),
  vec4(1.09, 7.54, 0.21, 0.23), vec4(1.38, 7.72, 0.40, 0.23), vec4(2.04, 5.78, 0.21, 0.21),
  vec4(3.12, 7.42, 0.40, 0.28), vec4(3.68, 5.96, 0.24, 0.19), vec4(5.03, 8.49, 0.22, 0.27),
  vec4(5.39, 7.91, 0.30, 0.27), vec4(6.32, 8.57, 0.40, 0.26), vec4(6.57, 6.84, 0.40, 0.21),
  vec4(7.48, 7.30, 0.34, 0.24), vec4(8.49, 8.21, 0.33, 0.27), vec4(8.90, 6.71, 0.30, 0.28),
  vec4(9.06, 5.67, 0.31, 0.21), vec4(10.48, 7.72, 0.28, 0.27), vec4(12.01, 8.65, 0.41, 0.26));
const vec2 SIZE[COUNT] = vec2[COUNT](
  vec2(1.36, 0.0), vec2(1.35, 5.0), vec2(1.16, 5.0), vec2(1.18, 1.0), vec2(1.53, 6.0), vec2(1.06, 0.0),
  vec2(1.16, 1.0), vec2(0.51, 0.0), vec2(1.95, 1.0), vec2(1.29, 4.0), vec2(1.94, 0.0), vec2(2.40, 0.0),
  vec2(4.83, 2.0), vec2(2.99, 1.0), vec2(2.47, 0.0), vec2(2.53, 6.0), vec2(1.68, 0.0), vec2(3.11, 0.0),
  vec2(4.18, 0.0), vec2(2.71, 4.0), vec2(2.05, 0.0), vec2(3.49, 3.0), vec2(3.57, 4.0), vec2(3.29, 4.0),
  vec2(2.53, 6.0), vec2(1.60, 1.0), vec2(2.15, 0.0), vec2(1.87, 5.0), vec2(1.56, 1.0), vec2(1.07, 0.0),
  vec2(0.96, 6.0), vec2(1.39, 0.0), vec2(0.61, 0.0), vec2(0.51, 0.0), vec2(0.90, 1.0), vec2(0.91, 6.0),
  vec2(1.03, 0.0), vec2(0.99, 6.0), vec2(0.75, 0.0), vec2(0.83, 5.0), vec2(0.71, 0.0), vec2(0.85, 5.0),
  vec2(1.07, 6.0), vec2(0.85, 0.0), vec2(1.26, 6.0), vec2(1.04, 6.0), vec2(1.20, 1.0), vec2(1.18, 0.0),
  vec2(0.65, 0.0), vec2(1.35, 0.0), vec2(1.13, 0.0), vec2(1.03, 0.0), vec2(0.73, 0.0), vec2(1.24, 0.0),
  vec2(1.05, 5.0), vec2(0.90, 1.0), vec2(1.05, 0.0), vec2(0.93, 5.0), vec2(0.95, 1.0), vec2(0.57, 0.0),
  vec2(0.90, 1.0), vec2(0.81, 6.0), vec2(0.81, 0.0));
// Facades: 0 plain, 1 floors, 2 U.S. Steel, 3 PPG Place, 4 glass, 5 speckled, 6 dark, 7 lit crown, 8 stone crown
void skyline(vec3 ro, vec3 rd, inout Hit h) {
  for (int i = 0; i < COUNT; i++) box(ro, rd, PLAN[i].xy, PLAN[i].zw, 0.0, SIZE[i].x, float(i), h);
  for (int i = 0; i < 6; i++) {
    float s = float(i), k = 1.0 - s / 6.0;
    box(ro, rd, vec2(-4.58, 8.60), vec2(0.35, 0.30) * k, 1.94 + s * 0.15, 1.94 + s * 0.15 + 0.15, 107.0, h);
    box(ro, rd, vec2(-0.73, 6.00), vec2(0.61, 0.50) * 0.8 * k, 2.47 + s * 0.12, 2.47 + s * 0.12 + 0.12, 108.0, h);
  }
  box(ro, rd, vec2(-0.73, 6.00), vec2(0.03), 3.17, 4.22, 107.5, h);
  box(ro, rd, vec2(-2.89, 7.20), vec2(0.29, 0.24), 2.40, 2.62, 108.0, h);
  box(ro, rd, vec2(1.32, 8.40), vec2(0.40, 0.34), 4.18, 4.34, 108.0, h);
  box(ro, rd, vec2(1.32, 8.40), vec2(0.22, 0.19), 4.34, 4.50, 107.0, h);
  for (int i = 0; i < 4; i++) { // PPG Place spires
    vec2 c = vec2(i % 2 == 0 ? -1.0 : 1.0, i < 2 ? -1.0 : 1.0) * vec2(0.53, 0.43);
    box(ro, rd, vec2(3.39, 6.20) + c, vec2(0.075), 3.49, 3.79, 107.5, h);
    box(ro, rd, vec2(3.39, 6.20) + c * vec2(0.35, 1.0), vec2(0.05), 3.49, 3.65, 107.5, h);
  }
}
// "UPMC" in lights on the U.S. Steel Tower, five rows of twenty columns.
float sign_(vec2 u) {
  if (any(lessThan(u, vec2(0))) || any(greaterThanEqual(u, vec2(20, 5)))) return 0.0;
  int rows[5] = int[5](0x97227, 0x94B68, 0x972A8, 0x94228, 0x64227);
  return float((rows[4 - int(u.y)] >> (19 - int(u.x))) & 1);
}
vec4 building(Hit h, vec3 q, float dist) {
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
  float deep = length(h.c.xz - eye.xz) - length(uTarget.xz - eye.xz); // behind or in front of centre
  float haze = 1.15 - 0.45 * smoothstep(-1.6, 3.2, deep); // nearer rows stand out
  float lum = (roof ? 0.42 : side ? 0.17 : 0.27) * tone * haze;
  float street = exp(-q.y * 4.5); // warm glow from the streets
  // Rows further back sink into haze below the roofline in front of them
  float back = smoothstep(-0.8, 1.4, deep);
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
// A bowstring arch bridge standing on the line from a to b.
void bridge(vec3 ro, vec3 rd, vec2 a, vec2 b, float rise, inout float best, inout vec4 c) {
  vec2 d = b - a; float len = length(d); d /= len;
  vec2 n = vec2(-d.y, d.x);
  for (int i = 0; i < 2; i++) {
    float den = dot(rd.xz, n);
    if (abs(den) < 1e-3) return;
    float t = dot(a + n * (float(i) * 0.36 - 0.18) - ro.xz, n) / den;
    if (t < 0.0 || t > best) continue;
    vec3 q = ro + rd * t;
    float s = dot(q.xz - a, d), u = s / len * 2.0 - 1.0;
    if (abs(u) > 1.6) continue;
    float pad = 0.55 * cellHeight() / focal * t, deck = 0.62;
    float arch = deck - 0.28 + (rise + 0.28) * (1.0 - u * u);
    float dim = i == 0 ? 1.0 : 0.4;
    vec4 hit = vec4(0);
    if (abs(q.y - deck) < max(0.07, pad)) {
      float cars = step(0.8, hash(vec2(floor((s - uTime * (i == 0 ? 0.35 : -0.3)) * 3.2), float(i))));
      hit = vec4(0.5 + 0.45 * cars, LIGHT, 0.75, 0.0);
    } else if (abs(u) < 1.0 && abs(q.y - arch) < max(0.075, pad)) hit = vec4(0.82, LIGHT, 1.0, 0.0);
    else if (i == 0 && abs(u) < 1.0 && q.y > deck && q.y < arch && fract(s * 2.2) < 0.16) hit = vec4(0.24, LIGHT, 0.8, 0.0);
    else if (q.y < deck && q.y > 0.0 && abs(abs(u) - 1.0) < 0.045) hit = vec4(0.42, SOLID, 0.1, 0.0);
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
  float ridge = 0.016 + 0.05 * noise(way * 2.6 + 7.0) + 0.008 * noise(way * 20.0);
  if (el < ridge) {
    if (el < ridge * 0.8 && dot_(vec2(az, el), 34.0, 0.945) > 0.0) return vec4(0.42, LIGHT, 0.75, 0.0);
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
  Hit h = Hit(1e4, vec3(0), vec3(0), vec3(0), 0.0);
  vec4 c = vec4(0);
  // Everything downtown fits in this slab, so most rays skip the loop.
  Hit bound = h;
  box(ro, rd, vec2(0.3, 6.6), vec2(13.0, 3.1), 0.0, 5.3, 0.0, bound);
  if (bound.t < 1e4) skyline(ro, rd, h);
  dist = h.t;
  if (dist < 1e4) c = building(h, ro + rd * dist, dist);
  bridge(ro, rd, vec2(-8.0, 2.2), vec2(-4.2, 3.9), 0.85, dist, c); // Fort Duquesne
  bridge(ro, rd, vec2(6.7, 3.4), vec2(10.6, 1.2), 0.95, dist, c); // Fort Pitt
  bridge(ro, rd, vec2(-9.6, -5.2), vec2(-3.4, -6.4), 1.25, dist, c); // West End
  bridge(ro, rd, vec2(-8.9, 7.6), vec2(-13.0, 8.2), 0.7, dist, c); // over the Allegheny
  bridge(ro, rd, vec2(9.6, 7.8), vec2(13.6, 7.2), 0.7, dist, c); // over the Mon
  // A riverboat working its way past the Point
  Hit boat = Hit(dist, vec3(0), vec3(0), vec3(0), 0.0);
  float bx = mod(uTime * 0.12 + 4.0, 24.0) - 12.0;
  box(ro, rd, vec2(bx, -1.6), vec2(0.42, 0.1), 0.0, 0.1, 30.0, boat);
  box(ro, rd, vec2(bx - 0.05, -1.6), vec2(0.28, 0.07), 0.1, 0.24, 31.0, boat);
  if (boat.t < dist) { dist = boat.t; c = boat.id > 30.5 ? vec4(0.85, LIGHT, 0.95, 0.0) : vec4(0.4, SOLID, 0.2, 0.0); }
  return c;
}
float shore(vec2 g) { // > 0 on land: downtown is a wedge between two rivers
  float wedge = min(g.y - min(2.0 + 0.34 * abs(g.x - 2.2), 4.7), 9.2 - abs(g.x - 0.4));
  float outside = max(-8.6 - g.y, abs(g.x - 0.4) - 12.6);
  return max(wedge, outside);
}
vec4 scene(vec2 p) {
  focal = ${FOCAL.toFixed(2)};
  eye = uEye;
  vec3 f = normalize(uTarget - eye), r = normalize(cross(vec3(0, 1, 0), f));
  vec3 rd = normalize(r * p.x + cross(f, r) * p.y + f * focal);

  // The hillside we are standing on, with the incline running down it
  float away = 9.0 * min(uScroll, 1.0 - uScroll);
  float crest = -0.86 + 0.09 * noise(vec2(p.x * 3.0 + uScroll, 1.0)) + 0.05 * p.x * p.x - away;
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
  vec2 base = vec2(2.2, 2.55), facing = normalize(eye.xz - base);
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
    // Street lights: about one character each, however close the camera gets
    vec2 block = g.xz * vec2(2.6, 1.9), away = abs(fract(block) - 0.5);
    float one = cellHeight() / focal * t;
    vec2 reach = vec2(0.5 * one * 2.6, 0.6 * one * 1.9 * max(1.0, -1.0 / rd.y * 0.35));
    float lamps = step(0.62, hash(floor(block))) * step(away.x, max(reach.x, 0.03)) * step(away.y, min(reach.y, 0.3));
    if (land < 0.09 && g.z > -1.0) return vec4(fract(g.x * 2.4) < 0.3 ? 0.6 : 0.2, LIGHT, 0.6, 0.0);
    if (lamps > 0.0) return vec4(0.6, LIGHT, 0.85, 0.0);
    return vec4(0.12 + 0.2 * noise(g.xz * 3.0), STROKE, 0.0, 0.5 + 0.1 * sin(g.x * 3.0 + uTime * 0.4));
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
