// More beans: fava, dragon tongue, cranberry (borlotti), scarlet runner and yardlong beans.
// Bean leaves, flowers and strokes come from market.js, fruiting.js and kit.js.
// Pod stalks use the same angles as the fruit slots in crops.js, where s is row / 37.
export default `
float beansRow, beansPad; // set by beansPlant, read by beansFruit
vec2 beansAt;

// Which fruit slot k belongs to, so that every cluster can differ and lean away from its stem.
int beansSlot(vec2 k) {
  int slot = 0;
  float best = 1e3;
  for (int i = 0; i < 6; i++) {
    if (vFruit[i].z <= beansPad * 0.5) continue;
    vec2 d = beansAt - vFruit[i].xy - k * max(vFruit[i].z, beansPad * 1.1);
    float off = dot(d, d);
    if (off < best) { best = off; slot = i; }
  }
  return slot;
}
// A fava leaf: two pairs of smooth oval leaflets, ending in a short point instead of a tendril.
void beansFavaLeaf(vec2 q, vec2 at, vec2 way, float len, float near, float pad, vec3 rgb, inout Ink ink) {
  vec2 d = q - at, across = vec2(-way.y, way.x);
  float s = dot(d, way), v = dot(d, across);
  if (s < -0.2 * len || s > 1.5 * len || abs(v) > 0.85 * len || near < ink.front) return;
  float side = v < 0.0 ? -1.0 : 1.0;
  frLine(q, at, at + way * len * 0.8, 0.0, 0.004, pad, 0.6, rgb * vec3(1.08, 1.08, 0.86), near, ink);
  for (int i = 0; i < 2; i++) {
    float f = float(i);
    vec2 dir = normalize(way * (0.62 + 0.5 * f) + across * side * (0.9 - 0.2 * f));
    frBlade(q, at + way * len * (0.26 + 0.46 * f), dir, len * (0.72 + 0.04 * f), len * 0.285, vec3(0.52, 0.6, 2.17), 0.1, 4.0, 0.0, 0.0, near + 0.01 * f, pad, rgb * (0.94 + 0.1 * f), 0.0, ink);
  }
}
// White, with grey lines on the hood and a black blotch on each wing.
void beansFavaFlower(vec2 q, vec2 at, float side, float r, float pad, inout Ink ink) {
  vec2 d = (q - at) / max(r, pad * 1.3);
  d.x *= side;
  if (dot(d, d) > 3.4 || ink.front > 1.2) return;
  vec2 u = vec2(d.x * 0.88 + d.y * 0.47, d.y * 0.88 - d.x * 0.47); // the hood is tipped back
  float hood = length((u - vec2(0.35, 0.55)) / vec2(0.52, 0.95)), wing = length((d - vec2(0.5, -0.42)) / vec2(0.78, 0.42)), tube = length((d + vec2(0.5, 0.1)) / vec2(0.6, 0.27));
  if (min(min(hood, wing), tube) > 1.0) return;
  float blot = smoothstep(1.15, 0.7, length((d - vec2(0.62, -0.36)) / vec2(0.42, 0.36)));
  ink.front = 1.2;
  ink.rgb = mix(hood < 1.0 || wing < 1.0 ? vec3(1.0, 0.97, 0.95) : vec3(0.86, 0.92, 0.72), vec3(0.2, 0.13, 0.2), blot);
  ink.c = vec4(mix(0.98 - 0.22 * smoothstep(0.6, 1.0, min(hood, wing)), 0.24, blot), PETAL, 0.0, 0.0);
}
// An upright spray of scarlet flowers, open at the bottom and in bud at the top. way: the lean of the stalk.
void beansSpray(vec2 q, vec2 at, float lean, float len, float seed, float pad, inout Ink ink) {
  vec2 d = q - at;
  if (d.y < -0.03 || d.y > len * 1.1 || abs(d.x) > 0.09 + abs(lean)) return;
  frLine(q, at, at + vec2(lean, len), 0.0, 0.004, pad, 0.6, vec3(0.62, 0.74, 0.4), 1.0, ink);
  float step_ = len * 0.72 / 6.0, i0 = floor((d.y - len * 0.26) / step_ + 0.5);
  for (int j = -1; j < 2; j++) { // only the flowers near this height
    float i = i0 + float(j);
    if (i < 0.0 || i > 6.0) continue;
    float t = i / 6.0, y = len * 0.26 + i * step_, side = mod(i, 2.0) < 0.5 ? -1.0 : 1.0, r = mix(0.029, 0.012, t * t);
    vec2 e = (d - vec2(lean * y / len + side * mix(0.032, 0.012, t), y)) / max(r, pad * 0.95);
    e.x *= side;
    if (dot(e, e) > 2.2) continue;
    float hood = length((e - vec2(-0.1, 0.3)) / vec2(0.72, 0.8)), wing = length((e - vec2(0.3, -0.35)) / vec2(0.88, 0.62));
    if (min(hood, wing) > 1.0) continue;
    float open = 1.0 - smoothstep(0.55, 0.8, t);
    ink.front = 1.1;
    ink.c = vec4(wing < 1.0 ? 0.96 - 0.24 * smoothstep(0.5, 1.0, wing) : 0.72 - 0.2 * smoothstep(0.5, 1.0, hood), PETAL, 0.0, 0.0);
    ink.rgb = mix(vec3(0.92, 0.16, 0.13), wing < 1.0 ? vec3(1.0, 0.27, 0.19) : vec3(0.94, 0.12, 0.12), open);
  }
}
// A cane from the soil to its tip, with a stem twining round it.
void beansCane(vec2 q, vec2 foot, vec2 tip, float turns, float ph, float pad, vec3 vine, inout Ink ink) {
  float s = (q.y - foot.y) / (tip.y - foot.y);
  if (s < 0.0 || s > 1.0) return;
  float x = q.x - mix(foot.x, tip.x, s), a = q.y * turns + ph, w = max(0.0065, pad * 0.7);
  if (abs(x) < max(0.011, pad * 0.6) && ink.front < -0.3) { ink.c = vec4(0.5, WOOD, 0.1, 0.0); ink.rgb = vec3(0.88, 0.76, 0.54); ink.front = -0.3; }
  if (s < 0.93 && abs(x - 0.024 * sin(a)) < w && 0.6 * cos(a) - 0.3 > ink.front) { ink.c = vec4(0.58 + 0.14 * cos(a), STROKE, 0.0, atan(1.0, 0.024 * turns * cos(a)) / 3.14159); ink.rgb = vine; ink.front = 0.6 * cos(a) - 0.3; }
}

bool beansPlant(vec2 q, int kind, float h, float row, float pad, vec3 rgb, float dry, inout Ink ink) {
  if (kind < 85 || kind > 89) return false;
  float grow = max(vHow.x, 0.05), s0 = row / 37.0, limp = 0.55 * dry, live = 1.0 - 0.3 * dry;
  beansRow = row; beansAt = q * grow; beansPad = pad * grow;
  if (kind == 85) { // fava: stiff square stems, unbranched
    for (int i = 0; i < 2; i++) {
      float f = float(i), top = h * (0.955 - 0.195 * f), x = f * 0.085 * (cos(row) < 0.0 ? -1.0 : 1.0) + 0.02 * f * q.y, w = max(0.0115, pad * 0.75), e = (q.x - x) / w;
      if (q.y > 0.0 && q.y < top && abs(e) < 1.0 && ink.front < 0.12 - 0.3 * f) { // two flat faces, one in shade, and a ridge between
        ink.front = 0.12 - 0.3 * f;
        ink.c = vec4((0.46 + 0.26 * smoothstep(0.2, -0.2, e) * detail(w, pad) + 0.06 * detail(w, pad)) * (1.0 - 0.6 * smoothstep(0.55, 1.0, abs(e))), w > pad * 1.2 ? WOOD : STROKE, 0.0, 0.5);
        ink.rgb = mix(rgb, vec3(0.8, 0.9, 0.56), 0.55);
      }
    }
    for (int i = 0; i < 14; i++) {
      float f = float(i), second = i > 8 ? 1.0 : 0.0, k = second > 0.5 ? (f - 9.0) / 4.0 : f / 8.0, r = fract(f * 0.618 + row * 0.37), d = row + f * 2.6 - turn, side = cos(d), near = -sin(d);
      vec2 at = vec2(second * 0.085 * (cos(row) < 0.0 ? -1.0 : 1.0) + 0.015 * side, h * (0.1 + 0.84 * k) * (1.0 - 0.2 * second));
      if (abs(q.y - at.y) > 0.24) continue;
      vec2 way = normalize(vec2(side + (side < 0.0 ? -0.22 : 0.22), 0.45 + 0.7 * k * k - 0.35 * max(near, 0.0) - 2.0 * limp));
      beansFavaLeaf(q, at, way, 0.128 * live * (0.84 + 0.25 * r) * (1.0 - 0.3 * k * k), near * 0.8 - 0.2 * second, pad, rgb * (0.93 + 0.14 * r), ink);
    }
    if (dry < 0.25) for (int i = 0; i < 4; i++) { // tucked in where the leaves meet the stem
      float f = float(i), y = h * (0.5 + 0.115 * f), side = mod(f, 2.0) < 0.5 ? 1.0 : -1.0;
      if (abs(q.y - y) > 0.08) continue;
      beansFavaFlower(q, vec2(side * 0.036, y), side, 0.024, pad, ink);
      if (i % 2 == 0) beansFavaFlower(q, vec2(side * 0.034, y - 0.042), side, 0.021, pad, ink);
    }
  } else if (kind == 86) { // dragon tongue: a low, open bush
    for (int i = 0; i < 12; i++) {
      float f = float(i), r = fract(f * 0.618 + row * 0.37), k = f / 11.0, d = row + f * 2.4 - turn, side = cos(d), near = -sin(d);
      vec2 at = vec2(side * (0.21 - 0.08 * k), h * (0.56 + 0.4 * k + 0.06 * r) - 0.06 * near - 0.12 * limp);
      frLine(q, vec2(side * 0.015, 0.0), at, 0.03, 0.005, pad, 0.5, mix(rgb, vec3(0.9, 0.9, 0.55), 0.35), near - 0.4, ink);
      marketTrefoil(q, at, normalize(vec2(side * 0.85, 0.15 + 0.35 * k - 0.6 * max(near, 0.0) - limp)), 0.138 * live * (0.82 + 0.3 * r), near, pad, rgb * (0.92 + 0.14 * r), ink);
    }
    if (dry < 0.25) for (int i = 0; i < 3; i++) { float f = float(i); marketPea(q, vec2(0.15 * sin(row + f * 2.3), h * (0.8 + 0.1 * f)), 0.018, 1.2, pad, vec3(0.9, 0.76, 0.98), ink); }
  } else { // climbers
    bool cran = kind == 87, run = kind == 88;
    vec3 vine = run ? mix(rgb, vec3(0.66, 0.5, 0.4), 0.35) : mix(rgb, vec3(0.84, 0.86, 0.5), 0.35);
    float e = cos(row - turn) * 0.17;
    if (cran) { // two canes leaning together, tied near the top
      beansCane(q, vec2(-e, 0.0), vec2(e * 0.16, h * 1.06), 13.0, row, pad, vine, ink);
      beansCane(q, vec2(e, 0.0), vec2(-e * 0.16, h * 1.03), 12.0, row + 2.0, pad, vine, ink);
      if (abs(q.y - h * 0.9) < max(0.014, pad) && abs(q.x) < 0.034) { ink.c = vec4(0.72, STROKE, 0.0, 0.1); ink.rgb = vec3(0.86, 0.72, 0.5); ink.front = 0.7; }
    } else {
      beansCane(q, vec2(0.0), vec2(0.0, h * 1.03), 13.0, row, pad, vine, ink);
      beansCane(q, vec2(0.0), vec2(0.0, h * 1.03), 11.0, row + 2.6, pad, vine, ink);
    }
    for (int i = 0; i < 14; i++) {
      float f = float(i), r = fract(f * 0.618 + row * 0.37), k = f / 13.0, d = row + f * 2.4 - turn, side = cos(d), near = -sin(d), y = h * (0.06 + 0.9 * k);
      if (abs(q.y - y) > 0.36) continue;
      float mid = cran ? (mod(f, 2.0) < 0.5 ? -e : e) * (1.0 - 1.1 * k) : 0.0;
      vec2 node = vec2(mid + 0.02 * side, y - 0.04), at = vec2(mid * 0.7 + side * ((run ? 0.15 : 0.12) + 0.05 * r), y + 0.05 - 0.03 * near);
      vec2 way = normalize(vec2(side * 0.8 + 0.2 * (r - 0.5), -0.45 - 0.35 * max(near, 0.0) + 0.3 * k - limp));
      float len = live * (1.0 - 0.3 * k * k) * (0.85 + 0.3 * r);
      vec3 tone = rgb * (0.9 + 0.18 * r);
      frLine(q, node, at, 0.015, 0.0045, pad, 0.55, vine, near - 0.05, ink);
      if (kind == 89) { // yardlong: narrow, shiny, pointed leaflets
        vec2 off = q - at, across = vec2(-way.y, way.x);
        len *= 0.175;
        if (dot(off, off) > len * len * 1.9) continue;
        vec2 wing = way * 0.5 + across * (dot(off, across) < 0.0 ? -0.866 : 0.866);
        vec3 form = vec3(0.5, 1.0, 2.6);
        frBlade(q, at, wing, len * 0.82, len * 0.2, form, 0.16, 4.0, 0.0, 0.0, near, pad, tone * 0.92, 0.3, ink);
        frBlade(q, at + way * len * 0.2, way, len, len * 0.21, form, 0.2, 5.0, 0.0, 0.0, near + 0.015, pad, tone, 0.3, ink);
      } else marketTrefoil(q, at, way, len * (run ? 0.178 : 0.152), near, pad, tone, ink);
      if (!run && dry < 0.25 && i % 4 == 1) { // a pair of flowers at the end of a stalk
        vec2 top = vec2(mid - side * 0.15, y + 0.1);
        frLine(q, node, top, 0.02, 0.004, pad, 0.6, vine, 0.9, ink);
        vec3 petal = cran ? vec3(1.0, 0.86, 0.9) : vec3(0.82, 0.7, 1.0);
        float big = cran ? 0.02 : 0.03;
        marketPea(q, top, big, 0.95, pad, petal, ink);
        marketPea(q, top + vec2(side * big * 1.7, -big * 0.9), big * 0.85, 0.94, pad, petal, ink);
      }
    }
    if (run && dry < 0.5) for (int i = 0; i < 7; i++) {
      float f = float(i), r = fract(f * 0.618 + row * 0.71), d = row + 1.1 + f * 2.05 - turn, side = cos(d), near = -sin(d), y = h * (0.2 + 0.122 * f);
      if (near < -0.75) continue; // hidden behind the leaves
      vec2 at = vec2(side * 0.19, y);
      frLine(q, vec2(0.0, y - 0.04), at, 0.0, 0.004, pad, 0.55, vine, 0.6, ink);
      beansSpray(q, at, side * 0.05, (0.2 + 0.06 * r) * (1.0 - 1.2 * dry), row + f, pad, ink);
    }
    if (dry < 0.6) for (int i = 0; i < 6; i++) { // stalks the pods hang from
      if (kind == 89 && i > 4) break;
      float f = float(i), d = s0 * 6.0 + f * 2.4 - turn, y = cran ? 0.45 + 0.25 * f : run ? 0.55 + 0.25 * f : 0.95 + 0.2 * f, reach = cran ? 0.17 : 0.18;
      float r = (cran ? 0.06 : run ? 0.07 : 0.115) / grow;
      frLine(q, vec2(cran ? sign(cos(d) * e) * abs(e) * (1.0 - y / (h * 0.92)) : 0.0, y + r * 0.7), vec2(cos(d) * reach, y + r * 1.15), 0.015, 0.0045, pad, 0.55, vine, -sin(d) + 0.3, ink);
    }
  }
  return true;
}

// Pods hanging side by side. Returns across the pod, down it, how far inside, and which pod.
// form: length, half width, how far they spread, how far they curve. tip: where the taper starts. bumps: swelling over the seeds.
vec4 beansPods(vec2 k, float n, vec4 form, float tip, float bumps, float top, float seed, float thin) {
  vec4 best = vec4(0.0, 0.0, 9.0, 0.0);
  for (int i = 0; i < 3; i++) {
    float f = float(i), a = f - 0.5 * (n - 1.0);
    if (f >= n) break;
    float t = (top - 0.14 * mod(f, 2.0) - k.y) / (form.x * (1.0 - 0.13 * fract(seed * 0.7 + f * 0.618)));
    if (t < 0.0 || t > 1.0) continue;
    float x = k.x - a * (0.14 + form.z * t) - form.w * (fract(seed + f * 0.41) * 2.0 - 1.0) * t * t;
    float w = form.y * smoothstep(-0.02, 0.1, t) * (1.0 - 0.85 * smoothstep(tip, 0.985, t));
    w *= 1.0 + bumps * detail(form.x * 0.07, thin) * cos(t * 40.0 + f) * smoothstep(0.06, 0.16, t) * smoothstep(0.96, 0.82, t);
    w = max(w, thin * 0.55);
    float in_ = abs(x) / w;
    if (in_ < best.z) best = vec4(x / w, t, in_, f);
  }
  return best;
}

// k: position in units of the fruit's size. inside < 1 is part of the fruit. thin: one character, in the same units.
bool beansFruit(vec2 k, int kind, float thin, float shine, vec3 green, inout float inside, inout float lum, inout vec3 rgb, inout float skin) {
  if (kind < 85 || kind > 89) return false;
  if (abs(k.x) > 1.9) return true;
  int slot = beansSlot(k);
  float seed = beansRow + 2.7 * float(slot);
  if (kind == 85) { // fava: fat, shiny pods held up and out from the stem
    float lean = clamp(vFruit[slot].x / 0.05, -1.0, 1.0);
    for (int i = 0; i < 2; i++) {
      float f = float(i), a = lean * (0.5 + 0.62 * f) + 0.1 * sin(seed + f), c = cos(a), s = sin(a);
      vec2 e = k - vec2(-lean * 0.75, -0.75 - 0.22 * f);
      float t = (e.x * s + e.y * c) / (2.75 - 0.4 * f), x = e.x * c - e.y * s + lean * 0.35 * t * t;
      if (t < 0.0 || t > 1.0) continue;
      float w = 0.33 * smoothstep(-0.02, 0.2, t) * (1.0 - 0.8 * smoothstep(0.8, 0.97, t)) * (1.0 + 0.07 * cos(t * 26.0) * detail(0.4, thin));
      w = max(w, thin * 0.55);
      float in_ = abs(x) / w, y = x / w;
      if (in_ >= inside) continue;
      inside = in_;
      float gloss = marketBump(y, -0.35, 0.24) * smoothstep(0.08, 0.25, t) * smoothstep(0.92, 0.75, t) * detail(0.26, thin);
      lum = 0.62 + 0.38 * gloss + 0.07 * cos(t * 26.0) * detail(0.4, thin);
      vec3 pod = mix(own, vec3(0.97, 1.0, 0.82), 0.6 * gloss);
      pod = mix(pod, vec3(0.3, 0.24, 0.2), smoothstep(0.93, 0.98, t) * detail(0.24, thin)); // the withered black tip
      if (t < 0.09) { pod = green * vec3(0.82, 0.95, 0.72); lum = 0.6; }
      rgb = pod;
    }
    return true;
  }
  bool dragon = kind == 86, cran = kind == 87, run = kind == 88;
  vec4 p = dragon ? beansPods(k, 3.0, vec4(3.5, 0.27, 0.62, 0.35), 0.8, 0.0, 1.1, seed, thin)
    : cran ? beansPods(k, 2.0, vec4(3.2, 0.29, 0.85, 0.4), 0.82, 0.13, 1.1, seed, thin)
    : run ? beansPods(k, 2.0, vec4(4.3, 0.27, 0.42, 0.5), 0.86, 0.06, 1.1, seed, thin)
    : beansPods(k, 2.0, vec4(4.5, 0.082, 0.3, 0.42), 0.95, 0.0, 1.1, seed, thin);
  inside = p.z;
  if (p.z < 1.0) {
    float ripe = 1.0 - smoothstep(0.0, 0.06, dot(rgb - own, rgb - own)), id = seed * 3.1 + p.w * 7.3;
    if (dragon) { // flat, with fine violet streaks running down it
      float n = noise(vec2(p.x * 2.4 + id, p.y * 6.0 + id)), streak = smoothstep(0.46, 0.62, n + 0.05 * sin(p.y * 31.0 + p.x * 4.0)), see = detail(0.27, thin);
      lum = mix(0.8, 0.94 - 0.4 * streak, see) + 0.05 * marketBump(p.x, -0.4, 0.3);
      rgb = mix(rgb, vec3(0.5, 0.2, 0.62), ripe * mix(0.2, 0.86 * streak, see));
    } else if (cran) { // plump and bumpy, crimson over cream
      float n = noise(vec2(p.x * 2.1 + id, p.y * 7.0 + id)), splash = smoothstep(0.26, 0.46, n), see = detail(0.32, thin), swell = cos(p.y * 40.0 + p.w) * detail(0.24, thin);
      lum = mix(0.76, 0.94 - 0.26 * splash, see) + 0.08 * swell + 0.12 * marketBump(p.x, -0.35, 0.3) * see;
      rgb = mix(rgb, vec3(0.86, 0.1, 0.26), ripe * mix(0.6, 0.92 * splash, see));
    } else if (run) { // rough, with a ridge along the seam
      lum = 0.66 + 0.16 * marketBump(p.x, -0.25, 0.4) * detail(0.24, thin) + 0.1 * sin(p.y * 47.0 + 2.5 * p.x) * detail(0.29, thin);
      rgb = mix(rgb, rgb * vec3(0.72, 0.84, 0.7), smoothstep(0.45, 0.9, p.x) * detail(0.2, thin));
      skin = SEED;
    } else { // thin as a cord, paler towards the tip
      lum = 0.84 + 0.08 * sin(p.y * 38.0) * detail(0.36, thin);
      rgb = mix(rgb, vec3(0.93, 0.96, 0.7), 0.35 * smoothstep(0.75, 1.0, p.y));
    }
    if (p.y < 0.045) { rgb = green * vec3(0.85, 1.0, 0.75); lum = 0.64; }
  }
  return true;
}`;
