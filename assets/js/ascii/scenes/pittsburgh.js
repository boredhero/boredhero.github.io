// Downtown Pittsburgh from Mount Washington: the Point, the skyline,
// Fort Pitt Bridge, the incline and the river between them.
export default {
  id: "pittsburgh",
  name: "Pittsburgh",
  colors: { flowLo: "#3d2742", flowHi: "#a98bb0", accent: "#ffb454" },
  horizon: 0.5,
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
void skyline(vec3 ro, vec3 rd, inout Hit h) {
  // Gateway Center, near the Point
  box(ro, rd, vec2(-1.55, 3.9), vec2(0.34, 0.2), 0.0, 1.45, 1.0, h);
  box(ro, rd, vec2(-0.95, 4.9), vec2(0.34, 0.2), 0.0, 1.5, 2.0, h);
  box(ro, rd, vec2(-0.75, 3.5), vec2(0.2, 0.34), 0.0, 1.3, 3.0, h);
  // Fifth Avenue Place: stepped crown and mast
  box(ro, rd, vec2(-0.1, 5.4), vec2(0.4, 0.4), 0.0, 2.7, 4.0, h);
  box(ro, rd, vec2(-0.1, 5.4), vec2(0.28, 0.28), 2.7, 3.0, 4.0, h);
  box(ro, rd, vec2(-0.1, 5.4), vec2(0.15, 0.15), 3.0, 3.25, 4.0, h);
  box(ro, rd, vec2(-0.1, 5.4), vec2(0.035, 0.035), 3.25, 4.0, 20.0, h);
  // PPG Place: glass tower with corner spires
  box(ro, rd, vec2(0.85, 4.2), vec2(0.36, 0.36), 0.0, 2.75, 5.0, h);
  for (int i = 0; i < 5; i++) {
    vec2 s = i == 4 ? vec2(0) : vec2(i % 2 == 0 ? -1.0 : 1.0, i < 2 ? -1.0 : 1.0) * 0.29;
    box(ro, rd, vec2(0.85, 4.2) + s, vec2(0.07), 2.75, i == 4 ? 3.3 : 3.12, 5.0, h);
  }
  // One Oxford Centre and neighbours along the Mon
  box(ro, rd, vec2(1.75, 3.7), vec2(0.36, 0.3), 0.0, 1.5, 6.0, h);
  box(ro, rd, vec2(3.3, 4.6), vec2(0.4, 0.34), 0.0, 2.65, 7.0, h);
  box(ro, rd, vec2(2.5, 4.1), vec2(0.28, 0.28), 0.0, 1.9, 8.0, h);
  // BNY Mellon Center: chamfered top
  box(ro, rd, vec2(2.55, 6.3), vec2(0.42, 0.42), 0.0, 3.35, 9.0, h);
  box(ro, rd, vec2(2.55, 6.3), vec2(0.3, 0.3), 3.35, 3.62, 9.0, h);
  // U.S. Steel Tower: the big dark slab
  box(ro, rd, vec2(3.75, 7.0), vec2(0.66, 0.56), 0.0, 4.05, 10.0, h);
  // Gulf Tower: stepped pyramid with a lit crown
  box(ro, rd, vec2(1.55, 7.6), vec2(0.38, 0.38), 0.0, 2.95, 11.0, h);
  box(ro, rd, vec2(1.55, 7.6), vec2(0.28, 0.28), 2.95, 3.17, 21.0, h);
  box(ro, rd, vec2(1.55, 7.6), vec2(0.15, 0.15), 3.17, 3.42, 21.0, h);
  for (int i = 0; i < 9; i++) {
    float f = float(i), r = hash(vec2(f, 3.0));
    box(ro, rd, vec2(-0.5 + f * 0.68, 5.9 + 1.5 * r), vec2(0.24 + 0.1 * r, 0.22), 0.0, 0.85 + 1.2 * hash(vec2(f, 8.0)), 12.0 + f * 0.5, h);
  }
  for (int i = 0; i < 6; i++) {
    float f = float(i);
    box(ro, rd, vec2(4.5 + f * 0.72, 4.4 + hash(vec2(f, 2.0))), vec2(0.28, 0.24), 0.0, 0.5 + 0.8 * hash(vec2(f, 6.0)), 17.0 + f * 0.3, h);
  }
}
vec4 building(Hit h, vec3 q, float dist) {
  if (h.id == 20.0) return vec4(0.75, LIGHT, 0.7, 0.0);
  if (h.id == 21.0) return vec4(0.7 + 0.2 * sin(uTime * 0.6), LIGHT, 1.0, 0.0);
  bool side = abs(h.n.x) > 0.5;
  float face = abs(h.n.y) > 0.5 ? 0.6 : side ? 0.12 : 0.34;
  if (h.id == 10.0) face *= 0.72;
  if (h.id == 5.0) face *= 1.3;
  vec2 u = vec2(side ? q.z - h.c.z : q.x - h.c.x, q.y);
  float up = 0.72 + 0.4 * q.y / 4.0;
  float lum = face * up * (0.82 + 0.3 * noise(u * 5.0 + h.id)) * (0.75 + 0.35 * uSky.y + 0.25 * uSky.z);
  vec4 c = vec4(lum, SOLID, uSky.z * (side ? 0.0 : 0.16), 0.0);
  float line = 0.62 * cellHeight() / focal * dist;
  float half_ = side ? h.h.z : h.h.x;
  if (abs(h.n.y) < 0.5 && (h.c.y + h.h.y - q.y < line || (!side && half_ - abs(u.x) < line * 0.6)))
    return vec4(lum + 0.3, SOLID, c.z, 0.0);
  if (abs(h.n.y) < 0.5) {
    vec2 g = vec2(0.17, 0.25), w = floor(u / g), r = fract(u / g);
    float s = hash(w + h.id * 7.0 + (side ? 31.0 : 0.0));
    float beat = floor(uTime * 0.07 + s * 11.0);
    float on = step(0.86, s) * hash(w + beat) + (1.0 - step(0.86, s)) * hash(w * 1.7 + h.id);
    float lit = 0.08 * uSky.y + 0.17 * uSky.x + 0.32 * uSky.z + 0.27 * uSky.w;
    if (on > 1.0 - lit && r.x < 0.6 && r.y < 0.6 && q.y > 0.15 && q.y < h.c.y + h.h.y - 0.06)
      c = vec4(0.42 + 0.5 * hash(w + 2.0), LIGHT, 0.8, 0.0);
  }
  return c;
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
    if (abs(u) > 1.25) continue;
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
vec4 heavens(vec3 rd) {
  float az = rd.x / rd.z, el = rd.y / rd.z;
  float ridge = 0.016 + 0.045 * noise(vec2(az * 3.0 + 4.0, 1.0)) + 0.008 * noise(vec2(az * 22.0, 2.0));
  if (el < ridge) {
    if (el < ridge * 0.8 && dot_(vec2(az, el), 34.0, 0.9) > 0.0) return vec4(0.42, LIGHT, 0.75, 0.0);
    return vec4(0.05 + 0.1 * noise(vec2(az, el) * 60.0), STROKE, 0.0, 0.5 + 0.1 * sin(az * 30.0));
  }
  float glow = exp(-(el - ridge) * 13.0) * (uSky.z + 0.55 * uSky.x);
  float cloud = noise(vec2(az * 4.0 + uTime * 0.012, el * 22.0)) * 0.6 + noise(vec2(az * 11.0 + uTime * 0.02, el * 48.0)) * 0.4;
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
  box(ro, rd, vec2(3.2, 6.0), vec2(5.4, 3.2), 0.0, 4.2, 0.0, bound);
  if (bound.t < 1e4) skyline(ro, rd, h);
  dist = h.t;
  if (dist < 1e4) c = building(h, ro + rd * dist, dist);
  bridge(ro, rd, vec2(-6.6, 0.3), vec2(-2.5, 3.0), 1.3, dist, c);
  // A riverboat working its way past the Point
  Hit boat = Hit(dist, vec3(0), vec3(0), vec3(0), 0.0);
  float bx = mod(uTime * 0.12 + 4.0, 24.0) - 12.0;
  box(ro, rd, vec2(bx, 0.4), vec2(0.42, 0.1), 0.0, 0.1, 30.0, boat);
  box(ro, rd, vec2(bx - 0.05, 0.4), vec2(0.28, 0.07), 0.1, 0.24, 31.0, boat);
  if (boat.t < dist) { dist = boat.t; c = boat.id > 30.5 ? vec4(0.85, LIGHT, 0.95, 0.0) : vec4(0.4, SOLID, 0.2, 0.0); }
  return c;
}
float shore(vec2 g) { // > 0 on land
  float dx = g.x + 3.1;
  float point = min(g.y - (2.2 + 0.05 * dx), 2.2 + 1.15 * dx - g.y);
  return max(max(point, g.y - 10.4), -3.6 - g.y);
}
vec4 scene(vec2 p) {
  focal = 2.95;
  float drift = uScroll * 1.5 + sin(uTime * 0.05) * 0.5;
  eye = vec3(-0.3 + drift + uPointer.x * 0.16 * uPointerOn, 2.45 + uScroll * 0.7, -9.6 + uScroll * 0.9);
  vec3 f = normalize(vec3(0.45, 1.95, 5.0) - eye), r = normalize(cross(vec3(0, 1, 0), f));
  vec3 rd = normalize(r * p.x + cross(f, r) * p.y + f * focal);

  // The hillside we are standing on, with the incline running down it
  float crest = -0.86 + 0.09 * noise(vec2(p.x * 3.0 + uScroll, 1.0)) + 0.05 * p.x * p.x - uScroll * 0.05;
  float wind = noise(vec2(p.x * 1.6 - uTime * 0.35, p.y * 2.0));
  vec2 rail = normalize(vec2(1.0, -0.62)), at = p - vec2(0.62, -0.74);
  float along = dot(at, rail), off = abs(dot(at, vec2(-rail.y, rail.x)));
  if (p.y < crest + 0.02 * noise(vec2(p.x * 60.0, 3.0))) {
    float car = min(abs(along - 0.3 - 0.2 * sin(uTime * 0.13)), abs(along - 0.3 + 0.2 * sin(uTime * 0.13)));
    if (along > 0.0 && off < 0.035) return car < 0.045 ? vec4(0.95, LIGHT, 1.0, 0.0) : vec4(0.34, SOLID, 0.15, 0.0);
    float lum = 0.16 + 0.34 * noise(p * vec2(11.0, 15.0)) + 0.18 * wind;
    return vec4(lum * (0.8 + 0.3 * uSky.y), STROKE, 0.0, 0.5 - 0.2 * (wind - 0.35) + 0.12 * (hash(floor(p * 50.0)) - 0.5));
  }

  float dist;
  vec4 c = world(eye, rd, dist);
  if (dist < 1e4) return c;
  if (rd.y > -0.004) return heavens(rd);

  float t = -eye.y / rd.y;
  vec3 g = eye + rd * t;
  float land = shore(g.xz);
  if (land > 0.0) {
    float lamps = step(0.93, hash(floor(g.xz * vec2(3.2, 2.2))));
    if (land < 0.13 && g.z > -1.0) return vec4(step(0.45, fract(g.x * 1.7)) * 0.4 + 0.15, LIGHT, 0.6, 0.0);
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
