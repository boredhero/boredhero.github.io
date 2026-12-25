// Beans and peas: green, purple pole, fava, dragon tongue, cranberry (borlotti), scarlet runner and yardlong beans, and peas.
// Flowers and strokes come from market.js, fruiting.js and kit.js.
// Pod stalks use the same angles as the fruit slots in crops.js, where s is row / 37.
export default `
bool beansOver; // a leaf is in front of the pods here
float beansRow, beansPad; // set by beansPlant, read by beansFruit
vec2 beansAt;

// Which fruit slot k belongs to, so that every cluster can differ and lean away from its stem.
int beansSlot(vec2 k) {
  int slot = 0;
  float best = 1e3;
  for (int i = 0; i < 6 + uLoopZero; i++) {
    if (vFruit[i].z <= beansPad * 0.5) continue;
    vec2 d = beansAt - vFruit[i].xy - k * max(vFruit[i].z, beansPad * 1.1);
    float off = dot(d, d);
    if (off < best) { best = off; slot = i; }
  }
  return slot;
}
// One smooth leaflet. form as in frBlade. A dark edge keeps each leaf off the next, and leaves deep in the plant are dimmer.
void beansBlade(vec2 q, vec2 at, vec2 dir, float len, float wide, vec3 form, float bend, float near, float pad, vec3 rgb, inout Ink ink) {
  vec2 d = q - at;
  float s = dot(d, dir) / len;
  if (s <= 0.0 || s >= 1.0 || near < ink.front) return;
  float v = (d.y * dir.x - d.x * dir.y) / wide + bend * s * s, av = abs(v), w = form.z * pow(s, form.x) * pow(1.0 - s, form.y);
  if (av > max(w, pad * 0.55 / wide)) return;
  float h = av / max(w, 0.05), side = v < 0.0 ? -1.0 : 1.0, up = dir.x < 0.0 ? -side : side, close = detail(wide * 0.3, pad);
  float rib = (1.0 - smoothstep(0.4, 1.2, av * wide / max(pad * 0.8, 0.003))) * close * smoothstep(1.0, 0.8, s);
  float vein = smoothstep(0.72, 0.98, cos((s - av * wide / len * 0.75) * 31.4)) * detail(len * 0.09, pad) * (1.0 - rib) * smoothstep(1.0, 0.7, h);
  float deep = smoothstep(-1.0, 0.5, near);
  float lum = (0.42 + 0.17 * up * smoothstep(0.0, 0.25, h) + 0.13 * s + 0.12 * vein + 0.22 * rib) * mix(0.5, 1.12, deep);
  lum *= 1.0 - 0.6 * smoothstep(1.0 - max(0.14, 1.3 * pad / (wide * max(w, 0.3))), 1.0, h) * detail(wide, pad);
  ink.front = near;
  ink.c = vec4(lum, wide > pad * 2.4 ? LEAFY : STROKE, 0.0, (atan(dir.y, dir.x) + side * 0.8) / 3.14159 + 2.0);
  vec3 tone = rgb * mix(vec3(0.74, 0.9, 0.98), vec3(1.06, 1.04, 0.92), 0.5 + 0.5 * up) * mix(0.82, 1.0, deep);
  ink.rgb = mix(tone, vec3(0.9, 1.0, 0.72), 0.45 * rib + 0.22 * vein);
}
// A bean leaf hanging from the end of its stalk: two lopsided leaflets, and a longer one between them.
void beansLeaf(vec2 q, vec2 at, vec2 way, float len, float wide, float near, float r, float pad, vec3 rgb, inout Ink ink) {
  vec2 d = q - at, across = vec2(-way.y, way.x);
  if (dot(d, d) > len * len * 1.7 || near + 0.02 < ink.front) return;
  float side = dot(d, across) < 0.0 ? -1.0 : 1.0;
  vec3 form = vec3(0.52, 0.95, 2.6);
  beansBlade(q, at, normalize(way * (0.34 + 0.3 * r) + across * side), len * (0.8 + 0.1 * side * (r - 0.5)), len * wide * 0.92, form, 0.2 * side, near, pad, rgb * (0.93 + 0.05 * side), ink);
  beansBlade(q, at + way * len * 0.2, way, len, len * wide, form, 0.5 * (r - 0.5), near + 0.015, pad, rgb, ink);
}
// A compound leaf with smooth oval leaflets in pairs, for fava and peas. Returns nothing at its tip: peas end in tendrils.
void beansPairs(vec2 q, vec2 at, vec2 way, float len, float leaflet, float wide, float near, float pad, vec3 rgb, inout Ink ink) {
  vec2 d = q - at, across = vec2(-way.y, way.x);
  float s = dot(d, way), v = dot(d, across), side = v < 0.0 ? -1.0 : 1.0;
  if (s < -0.3 * len || s > len + leaflet || abs(v) > leaflet * 1.1 || near + 0.02 < ink.front) return;
  frLine(q, at, at + way * len, 0.0, 0.0035, pad, 0.6, rgb * vec3(1.1, 1.08, 0.86), near + 0.02, ink);
  for (int i = 0; i < 2 + uLoopZero; i++) {
    float f = float(i);
    beansBlade(q, at + way * len * (0.3 + 0.52 * f) + across * side * 0.003, normalize(way * (0.5 + 0.5 * f) + across * side), leaflet * (1.0 - 0.1 * f), leaflet * wide, vec3(0.52, 0.55, 2.1), 0.12 * side, near + 0.01 * f, pad, rgb * (0.95 + 0.08 * f + 0.03 * side), ink);
  }
}
// A tendril: out along way, then into a curl.
void beansTendril(vec2 q, vec2 at, vec2 way, float len, float hand, float near, float pad, vec3 rgb, inout Ink ink) {
  vec2 d = q - at;
  if (dot(d, d) > len * len * 2.4 || near < ink.front) return;
  vec2 end = at + way * len, c = end + vec2(-way.y, way.x) * hand * len * 0.24;
  frLine(q, at, end, 0.1 * len, 0.0025, pad, 0.62, rgb, near, ink);
  float ring_ = length(q - c);
  if (abs(ring_ - len * 0.24) < max(0.0025, pad * 0.55) && dot(q - c, way) > -0.12 * len) { vec2 t = q - c; ink.front = near; ink.rgb = rgb; ink.c = vec4(0.62, STROKE, 0.0, atan(t.x, -t.y) / 3.14159 + 2.0); }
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
  for (int j = -1; j < 2 + uLoopZero; j++) { // only the flowers near this height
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


// Climbers: a curtain of leaves around the canes, thinner towards the top.
void beansClimber(vec2 q, int kind, float h, float row, float pad, vec3 rgb, float dry, inout Ink ink) {
  bool cran = kind == 87, run = kind == 88, yard = kind == 89, pole = kind == 51;
  float limp = 0.55 * dry, live = 1.0 - 0.3 * dry, e = cran ? cos(row - turn) * 0.17 : 0.0, tip = 0.15;
  vec3 vine = pole ? mix(rgb, vec3(0.62, 0.36, 0.62), 0.6) : run ? mix(rgb, vec3(0.66, 0.5, 0.4), 0.35) : mix(rgb, vec3(0.84, 0.86, 0.5), 0.35);
  beansCane(q, vec2(-e, 0.0), vec2(e * tip, h * 1.05), 13.0, row, pad, vine, ink);
  beansCane(q, vec2(e, 0.0), vec2(-e * tip, h * 1.03), 11.0, row + 2.4, pad, vine, ink);
  if (cran && abs(q.y - h * 0.9) < max(0.014, pad) && abs(q.x) < 0.034) { ink.c = vec4(0.72, STROKE, 0.0, 0.1); ink.rgb = vec3(0.86, 0.72, 0.5); ink.front = 0.7; } // tied near the top
  const float COUNT = 36.0;
  float each = h * 0.96 / COUNT, first = floor((q.y - 0.2) / each) - 1.0;
  for (int j = 0; j < 11 + uLoopZero; j++) { // only the leaves near this height
    float f = first + float(j);
    if (f < 0.0 || f >= COUNT) continue;
    float r = fract(f * 0.618 + row * 0.37), r2 = fract(f * 0.755 + row * 0.53), k = f / COUNT, d = row + f * 2.4 - turn, side = cos(d), near = -sin(d), y = 0.07 + each * f;
    float mid = cran ? (mod(f, 2.0) < 0.5 ? -e : e) * (1.0 - (1.0 - tip) * k) : 0.0, reach = (0.05 + 0.2 * r2) * (1.0 - 0.5 * k * k);
    vec2 node = vec2(mid + 0.02 * side, y - 0.05), at = vec2(mid + side * reach + 0.05 * (r - 0.5), y + 0.045 - 0.03 * near);
    vec2 way = normalize(vec2(side * 0.75 + 0.7 * (r - 0.5), -0.62 - 0.3 * r2 + 0.75 * k * k * r - limp));
    float len = live * (1.0 - 0.45 * k * k) * (0.8 + 0.35 * r2) * (run ? 0.158 : yard ? 0.155 : 0.142);
    frLine(q, node, at, 0.015, 0.0042, pad, 0.6, vine, near - 0.05, ink);
    beansLeaf(q, at, way, len, yard ? 0.26 : run ? 0.41 : 0.37, near * 0.85, r, pad, rgb * (0.88 + 0.22 * r), ink);
  }
  beansOver = ink.front > 0.62 && ink.front < 0.9 && ink.c.y != STROKE;
  // the leading shoot, reaching past the top of the cane
  beansTendril(q, vec2(0.0, h * 0.99), normalize(vec2(sin(row * 3.0) * 0.6, 1.0)), 0.13 * live, sin(row * 5.0) < 0.0 ? -1.0 : 1.0, 0.5, pad, vine, ink);
  if (run && dry < 0.5) for (int i = 0; i < 7 + uLoopZero; i++) {
    float f = float(i), r = fract(f * 0.618 + row * 0.71), d = row + 1.1 + f * 2.05 - turn, side = cos(d), near = -sin(d), y = h * (0.2 + 0.122 * f);
    if (near < -0.55 || abs(q.y - y - 0.1) > 0.22) continue; // hidden behind the leaves
    vec2 at = vec2(side * 0.19, y);
    frLine(q, vec2(0.0, y - 0.04), at, 0.0, 0.004, pad, 0.55, vine, 0.6, ink);
    beansSpray(q, at, side * 0.05, (0.15 + 0.06 * r) * (1.0 - 1.2 * dry), row + f, pad, ink);
  }
  if (!run && dry < 0.25) for (int i = 0; i < 5 + uLoopZero; i++) { // a few flowers at the end of a stalk
    float f = float(i), d = row + 0.6 + f * 2.1 - turn, side = cos(d), y = h * (0.27 + 0.15 * f), big = yard ? 0.027 : 0.021;
    if (-sin(d) < -0.3 || abs(q.y - y - 0.06) > 0.13) continue;
    vec2 top = vec2(side * 0.17, y + 0.1);
    vec3 petal = pole ? vec3(0.84, 0.62, 0.98) : cran ? vec3(1.0, 0.84, 0.9) : mod(f, 2.0) < 0.5 ? vec3(0.98, 0.96, 0.88) : vec3(0.84, 0.74, 1.0);
    frLine(q, vec2(0.0, y), top, 0.02, 0.0035, pad, 0.6, vine, 1.0, ink);
    marketPea(q, top, big, 1.1, pad, petal, ink);
    marketPea(q, top + vec2(side * big * 0.5, -big * 2.3), big * 0.8, 1.09, pad, petal, ink);
  }
}
// The stalk each bunch of pods hangs from, drawn over the leaves unless one covers it. at: where the bunch starts.
void beansStalk(vec2 q, vec2 from, vec2 at, float near, float pad, vec3 tone, inout Ink ink) {
  if (!beansOver) frLine(q, from, at, 0.03, 0.0045, pad, 0.62, tone, max(near + 0.35, 0.3), ink);
}

bool beansPlant(vec2 q, int kind, float h, float row, float pad, vec3 rgb, float dry, inout Ink ink) {
  float grow = max(vHow.x, 0.05), s0 = row / 37.0, limp = 0.55 * dry, live = 1.0 - 0.3 * dry;
  beansRow = row; beansAt = q * grow; beansPad = pad * grow; beansOver = false;
  if (kind == 85) { // fava: stiff square stems, unbranched
    float lean = cos(row) < 0.0 ? -1.0 : 1.0;
    for (int i = 0; i < 2 + uLoopZero; i++) {
      float f = float(i), top = h * (0.955 - 0.195 * f), x = f * 0.085 * lean + 0.02 * f * q.y, w = max(0.0115, pad * 0.75), e = (q.x - x) / w;
      if (q.y > 0.0 && q.y < top && abs(e) < 1.0 && ink.front < 0.12 - 0.3 * f) { // two flat faces, one in shade, and a ridge between
        ink.front = 0.12 - 0.3 * f;
        ink.c = vec4((0.46 + 0.32 * smoothstep(0.2, -0.2, e) * detail(w, pad)) * (1.0 - 0.6 * smoothstep(0.55, 1.0, abs(e))), w > pad * 1.2 ? WOOD : STROKE, 0.0, 0.5);
        ink.rgb = mix(rgb, vec3(0.8, 0.9, 0.56), 0.55);
      }
    }
    for (int i = 0; i < 15 + uLoopZero; i++) {
      float f = float(i), second = i > 9 ? 1.0 : 0.0, k = second > 0.5 ? (f - 10.0) / 4.0 : f / 9.0, r = fract(f * 0.618 + row * 0.37), d = row + f * 2.6 - turn, side = cos(d), near = -sin(d);
      vec2 at = vec2(second * 0.085 * lean + 0.015 * side, h * (0.1 + 0.84 * k) * (1.0 - 0.2 * second));
      if (abs(q.y - at.y) > 0.24) continue;
      vec2 way = normalize(vec2(side + (side < 0.0 ? -0.25 : 0.25), 0.5 + 0.9 * k * k + 0.4 * (r - 0.5) - 0.3 * max(near, 0.0) - 2.0 * limp));
      float big = live * (0.84 + 0.25 * r) * (1.0 - 0.3 * k * k);
      beansPairs(q, at, way, 0.1 * big, 0.108 * big, 0.31, near * 0.8 - 0.2 * second, pad, rgb * (0.88 + 0.2 * r), ink);
    }
    beansOver = ink.front > 0.68 && ink.c.y != STROKE;
    if (dry < 0.25) for (int i = 0; i < 4 + uLoopZero; i++) { // tucked in where the leaves meet the stem
      float f = float(i), y = h * (0.56 + 0.105 * f), side = mod(f, 2.0) < 0.5 ? 1.0 : -1.0;
      if (abs(q.y - y) > 0.08) continue;
      beansFavaFlower(q, vec2(side * 0.036, y), side, 0.022, pad, ink);
      if (i % 2 == 0) beansFavaFlower(q, vec2(side * 0.034, y - 0.042), side, 0.019, pad, ink);
    }
  } else if (kind == 52 || kind == 86) { // bush beans: a mound of leaves held up on thin stalks, with the pods hanging underneath
    bool dragon = kind == 86;
    vec3 stalk = mix(rgb, vec3(0.9, 0.92, 0.55), 0.4);
    for (int i = 0; i < 17 + uLoopZero; i++) {
      float f = float(i), r = fract(f * 0.618 + row * 0.37), r2 = fract(f * 0.755 + row * 0.53), k = f / 16.0, d = row + f * 2.4 - turn, side = cos(d), near = -sin(d);
      vec2 at = vec2(side * (0.25 - 0.15 * k * k) * (0.7 + 0.4 * r2), h * (0.5 + 0.5 * k + 0.08 * r) - 0.075 * near - 0.12 * limp);
      if (abs(q.x) < abs(at.x) + pad) frLine(q, vec2(side * 0.012, 0.0), at, 0.03, 0.0045, pad, 0.5, stalk * mix(0.7, 1.0, 0.5 + 0.5 * near), near - 0.5, ink);
      vec2 way = normalize(vec2(side * 0.9 + 0.5 * (r - 0.5), -0.1 + 0.5 * k * r2 - 0.55 * max(near, 0.0) - limp));
      beansLeaf(q, at, way, (dragon ? 0.118 : 0.11) * live * (0.8 + 0.35 * r), 0.38, near * 0.85, r2, pad, rgb * (0.86 + 0.25 * r), ink);
    }
    beansOver = ink.front > 0.66 && ink.c.y != STROKE;
    if (dry < 0.25) for (int i = 0; i < 3 + uLoopZero; i++) {
      float f = float(i);
      vec2 top = vec2(0.16 * sin(row + f * 2.3), h * (0.74 + 0.1 * f));
      marketPea(q, top, 0.02, 1.2, pad, dragon ? vec3(0.9, 0.76, 0.98) : vec3(1.0, 0.98, 0.94), ink);
      
    }
    for (int i = 0; i < 5 + uLoopZero; i++) {
      float f = float(i), d = s0 * 7.0 + f * 2.4 - turn, r = (dragon ? 0.055 : 0.05) / grow, y = dragon ? 0.29 + 0.045 * f : 0.27 + 0.04 * f;
      beansStalk(q, vec2(0.02 * cos(d), y - 0.06), vec2(cos(d) * (dragon ? 0.19 : 0.18), y + r * 1.25), -sin(d), pad, stalk, ink);
    }
  } else if (kind == 11) { // peas, gripping twine
    if (abs(abs(q.x) - 0.13) < max(0.004, pad * 0.4) && q.y < h * 1.06) { ink.c = vec4(0.42, SOLID, 0.1, 0.0); ink.rgb = vec3(0.82, 0.72, 0.64); ink.front = -0.95; }
    if (abs(fract(q.y / 0.32) - 0.5) * 0.32 < max(0.003, pad * 0.35) && abs(q.x) < 0.24 && q.y < h * 1.03 && q.y > 0.1) { ink.c = vec4(0.38, SOLID, 0.1, 0.0); ink.rgb = vec3(0.82, 0.72, 0.64); ink.front = -0.96; }
    vec3 pale = mix(rgb, vec3(0.86, 1.0, 0.6), 0.45);
    for (int v = 0; v < 2 + uLoopZero; v++) { // two vines to a plant
      float g = float(v), seed = row + g * 2.1, foot = g * 0.1 - 0.05, top = h * (1.0 - 0.1 * g), sway = 6.0 + g;
      float x = foot + 0.045 * sin(q.y * sway + seed);
      if (q.y > 0.0 && q.y < top && abs(q.x - x) < max(0.006, pad * 0.7) && ink.front < 0.05) { ink.c = vec4(0.6, STROKE, 0.0, 0.5 - 0.09 * cos(q.y * sway + seed)); ink.rgb = pale; ink.front = 0.05; }
      float each = top / 13.0, first = floor(q.y / each) - 3.0;
      for (int j = 0; j < 6 + uLoopZero; j++) {
        float f = first + float(j);
        if (f < 0.0 || f > 12.0) continue;
        float y = each * (f + 0.4), r = hash(vec2(f + 20.0 * g, row)), d = seed + f * 3.14159 + (r - 0.5) * 1.9 - turn, side = cos(d), near = -sin(d), big = (0.86 + 0.24 * r) * live * (1.0 - 0.25 * f / 12.0);
        side = (side < 0.0 ? -1.0 : 1.0) * max(abs(side), 0.45);
        vec2 node = vec2(foot + 0.045 * sin(y * sway + seed), y), way = normalize(vec2(side, 0.35 + 0.5 * r - 1.5 * limp));
        vec3 tone = rgb * (0.86 + 0.24 * r);
        beansPairs(q, node, way, 0.12 * big, 0.082 * big, 0.33, near * 0.7, pad, tone, ink);
        for (int c = 0; c < 2 + uLoopZero; c++) beansBlade(q, node - vec2(0.0, 0.012), normalize(vec2(c == 0 ? -1.0 : 1.0, 0.55)), 0.07 * big, 0.03 * big, vec3(0.4, 0.55, 1.9), 0.0, 0.3 + 0.2 * near, pad, tone * vec3(1.02, 1.05, 0.95), ink); // a pair of leaves clasps the stem
        vec2 end = node + way * 0.12 * big;
        beansTendril(q, end, way, 0.065 * big, r < 0.5 ? -1.0 : 1.0, 0.72, pad, pale, ink);
        beansTendril(q, end, normalize(way + vec2(-way.y, way.x) * (r < 0.5 ? 0.9 : -0.9)), 0.045 * big, r < 0.5 ? 1.0 : -1.0, 0.71, pad, pale, ink);
        if (dry < 0.3 && f > 6.0 && mod(f + g, 3.0) == 1.0) {
          vec2 b = node + vec2(-sign(side) * 0.06, 0.05);
          frLine(q, node, b, 0.0, 0.003, pad, 0.6, pale, 0.9, ink);
          marketPea(q, b, 0.027, 1.1, pad, own.b > own.g ? vec3(0.95, 0.62, 0.86) : vec3(1.0, 0.98, 0.94), ink);
        }
      }
    }
    beansOver = ink.front > 0.55 && ink.front < 0.71 && ink.c.y != STROKE;
    for (int i = 0; i < 5 + uLoopZero; i++) {
      float f = float(i), d = s0 * 6.0 + f * 2.4 - turn, y = 0.42 + 0.22 * f;
      beansStalk(q, vec2(0.0, y + 0.04), vec2(cos(d) * 0.16, y + 0.085 / grow), -sin(d), pad, pale, ink);
    }
  } else {
    beansClimber(q, kind, h, row, pad, rgb, dry, ink);
    bool cran = kind == 87, run = kind == 88, yard = kind == 89;
    float r = (cran ? 0.06 : run ? 0.065 : yard ? 0.115 : 0.055) / grow, e = cran ? cos(row - turn) * 0.17 : 0.0;
    vec3 tone = kind == 51 ? vec3(0.7, 0.44, 0.7) : mix(rgb, vec3(0.86, 0.94, 0.55), 0.45);
    if (dry < 0.6) for (int i = 0; i < 6 + uLoopZero; i++) {
      if (yard && i > 4) break;
      float f = float(i), d = s0 * 6.0 + f * 2.4 - turn, y = cran ? 0.45 + 0.25 * f : run ? 0.55 + 0.25 * f : yard ? 0.95 + 0.2 * f : 0.45 + 0.27 * f;
      if (abs(q.y - y - r) > 0.12) continue;
      beansStalk(q, vec2(sign(cos(d) * e) * abs(e) * (1.0 - y / (h * 0.92)), y + r * 0.5), vec2(cos(d) * (cran || kind == 51 ? 0.17 : 0.18), y + r * 1.25), -sin(d), pad, tone, ink);
    }
  }
  return true;
}

// Pods hanging from one stalk, each on a short stem of its own: no two bunches the same.
// Returns across the pod, down it, how far inside, and which pod. The nearest pod wins, so they overlap.
// form: length, half width, how far apart they hang, how far they curve. bumps: swelling over the seeds.
vec4 beansPods(vec2 k, float n, vec4 form, float bumps, float seed, float thin, inout bool stem_) {
  vec4 best = vec4(0.0, 0.0, 9.0, 0.0);
  for (int i = 0; i < 4 + uLoopZero; i++) {
    float f = float(i), a = f - 0.5 * (n - 1.0), r = fract(seed * 0.73 + f * 0.618), r2 = fract(seed * 0.41 + f * 0.755);
    if (f >= n) break;
    vec2 top = vec2(a * form.z + 0.12 * (r2 - 0.5), 0.95 - 0.62 * r * step(0.5, f));
    vec2 along = top - vec2(0.0, 1.25);
    float up = clamp(dot(k - vec2(0.0, 1.25), along) / max(dot(along, along), 1e-3), 0.0, 1.0);
    if (length(k - vec2(0.0, 1.25) - along * up) < max(0.045, thin * 0.5)) stem_ = true;
    float t = (top.y - k.y) / (form.x * (0.74 + 0.3 * r2)), hand = r + 0.25 * sign(a) < 0.5 ? -1.0 : 1.0;
    if (t < 0.0 || t > 1.0) continue;
    float x = k.x - top.x - a * form.z * 0.35 * t - hand * form.w * (0.5 + 0.7 * r) * (t * t - 0.35 * t);
    float w = form.y * smoothstep(-0.03, 0.13, t) * (1.0 - 0.9 * smoothstep(0.84, 1.0, t));
    w *= 1.0 + bumps * detail(form.x * 0.07, thin) * cos(t * 40.0 + f) * smoothstep(0.06, 0.16, t) * smoothstep(0.96, 0.82, t);
    w = max(w, thin * 0.55);
    float in_ = abs(x) / w;
    if (in_ < 1.0) best = vec4(x / w, t, in_, f);
  }
  return best;
}

// k: position in units of the fruit's size. inside < 1 is part of the fruit. thin: one character, in the same units.
bool beansFruit(vec2 k, int kind, float thin, float shine, vec3 green, inout float inside, inout float lum, inout vec3 rgb, inout float skin) {
  if (beansOver || abs(k.x) > 2.2) return true;
  int slot = beansSlot(k);
  float seed = beansRow + 2.7 * float(slot), ripe = 1.0 - smoothstep(0.0, 0.06, dot(rgb - own, rgb - own));
  if (kind == 85) { // fava: fat, shiny pods standing out from the stem in ones and twos
    float lean = clamp(vFruit[slot].x / 0.05, -1.0, 1.0);
    lean = (lean < 0.0 ? -1.0 : 1.0) * max(abs(lean), 0.35);
    for (int i = 0; i < 2 + uLoopZero; i++) {
      float f = float(i), r = fract(seed * 0.73 + f * 0.618);
      if (i == 1 && fract(seed * 0.31) < 0.3) break;
      float a = lean * mix(0.5, 1.15, r) + lean * 0.75 * f, c = cos(a), s = sin(a);
      vec2 e = k - vec2(-lean * 0.75, -0.7 - 0.2 * f);
      float t = (e.x * s + e.y * c) / (2.7 - 0.7 * f * r), x = e.x * c - e.y * s + lean * 0.5 * t * t;
      if (t < 0.0 || t > 1.0) continue;
      float w = 0.3 * smoothstep(-0.02, 0.2, t) * (1.0 - 0.85 * smoothstep(0.8, 0.97, t)) * (1.0 + 0.07 * cos(t * 26.0) * detail(0.4, thin));
      w = max(w, thin * 0.55);
      float in_ = abs(x) / w, y = x / w;
      if (in_ >= 1.0) continue;
      inside = in_;
      float gloss = marketBump(y, -0.35, 0.24) * smoothstep(0.08, 0.25, t) * smoothstep(0.92, 0.75, t) * detail(0.26, thin);
      lum = 0.62 + 0.36 * gloss + 0.08 * cos(t * 26.0) * detail(0.4, thin) - 0.3 * smoothstep(0.55, 1.0, in_);
      vec3 pod = mix(own, vec3(0.97, 1.0, 0.82), 0.5 * gloss);
      pod = mix(pod, vec3(0.3, 0.24, 0.2), smoothstep(0.93, 0.98, t) * detail(0.24, thin)); // the withered black tip
      if (t < 0.09) { pod = green * vec3(0.82, 0.95, 0.72); lum = 0.6; }
      rgb = pod;
    }
    return true;
  }
  float n = floor(fract(seed * 0.37) * 2.99);
  bool stem_ = false;
  if (kind == 6) { // peas: one or two plump pods, blunt at the tip, with a ruff of sepals
    vec4 p = beansPods(k, 1.0 + step(0.45, fract(seed * 0.37)), vec4(3.0, 0.29, 0.75, 0.7), 0.05, seed, thin, stem_);
    inside = p.z;
    if (p.z < 1.0) {
      float see = detail(0.36, thin), bead = cos(p.y * 44.0 + 1.0) * smoothstep(0.12, 0.25, p.y) * smoothstep(0.95, 0.8, p.y);
      lum = 0.6 + 0.16 * bead * smoothstep(1.0, 0.3, p.z) * see + 0.2 * marketBump(p.x, -0.4, 0.28) * see - 0.28 * smoothstep(0.55, 1.0, p.z);
      rgb = mix(rgb, vec3(0.9, 1.0, 0.66), (own.b > own.g ? 0.1 : 0.28) * smoothstep(0.0, 1.0, bead) * smoothstep(0.9, 0.2, p.z) * see);
      if (p.y < 0.16 - 0.08 * abs(fract(p.x * 1.5) - 0.5) * 2.0) { rgb = green * vec3(0.95, 1.08, 0.85); lum = 0.72; skin = LEAFY; }
    }
  } else {
    bool dragon = kind == 86, cran = kind == 87, run = kind == 88, yard = kind == 89, bush = kind == 52;
    vec4 p = dragon ? beansPods(k, 2.0 + step(1.0, n), vec4(3.6, 0.19, 0.52, 0.55), 0.0, seed, thin, stem_)
      : cran ? beansPods(k, 2.0 + step(1.0, n), vec4(3.3, 0.21, 0.42, 0.5), 0.14, seed, thin, stem_)
      : run ? beansPods(k, 2.0 + step(1.0, n), vec4(4.2, 0.165, 0.4, 0.75), 0.05, seed, thin, stem_)
      : yard ? beansPods(k, 2.0 + step(2.0, n), vec4(4.5, 0.06, 0.2, 0.42), 0.0, seed, thin, stem_)
      : bush ? beansPods(k, 3.0 + step(1.0, n), vec4(3.7, 0.145, 0.34, 0.6), 0.05, seed, thin, stem_)
      : beansPods(k, 2.0 + n, vec4(4.2, 0.175, 0.34, 0.65), 0.06, seed, thin, stem_);
    inside = p.z;
    if (p.z < 1.0) {
      float id = seed * 3.1 + p.w * 7.3, wide = dragon ? 0.19 : cran ? 0.21 : 0.16, see = detail(wide, thin), gloss = marketBump(p.x, -0.35, 0.32) * see;
      float edge = smoothstep(0.5, 1.0, p.z) * detail(wide * 0.8, thin);
      if (dragon) { // flat, with fine violet streaks running down it
        float m = noise(vec2(p.x * 3.4 + id, p.y * 7.0 + id)), streak = smoothstep(0.46, 0.6, m + 0.07 * sin(p.y * 31.0 + p.x * 4.0));
        lum = mix(0.8, 0.94 - 0.36 * streak, see) - 0.18 * edge;
        rgb = mix(rgb, vec3(0.52, 0.2, 0.56), ripe * mix(0.2, 0.85 * streak, see));
      } else if (cran) { // plump and bumpy: hot pink, flecked with cream
        float m = noise(vec2(p.x * 2.3 + id, p.y * 9.0 + id)), splash = smoothstep(0.74, 0.5, m - 0.07 * p.x);
        lum = mix(0.76, 0.92 - 0.2 * splash, see) + 0.08 * cos(p.y * 40.0 + p.w) * see + 0.08 * gloss - 0.2 * edge;
        rgb = mix(rgb, vec3(0.94, 0.16, 0.38), ripe * mix(0.7, 0.92 * splash, see));
      } else if (run) { // rough and dull, with a ridge along the seam
        lum = 0.64 + 0.18 * gloss + 0.09 * sin(p.y * 47.0 + 2.5 * p.x) * detail(0.24, thin) - 0.22 * edge;
        rgb = mix(rgb, rgb * vec3(0.72, 0.84, 0.7), smoothstep(0.35, 0.8, p.x) * see);
      } else if (yard) { // thin as a cord, paler towards the tip
        lum = 0.8 + 0.08 * sin(p.y * 38.0) * detail(0.3, thin);
        rgb = mix(rgb, vec3(0.93, 0.96, 0.7), 0.35 * smoothstep(0.8, 1.0, p.y));
      } else { // smooth and round
        lum = (bush ? 0.7 : 0.56) + 0.26 * gloss + 0.05 * cos(p.y * 40.0) * see - 0.24 * edge;
        rgb = mix(rgb, bush ? vec3(0.94, 1.0, 0.72) : vec3(0.94, 0.74, 1.0), 0.32 * gloss);
      }
      if (p.y < (yard ? 0.02 : 0.05)) { rgb = green * vec3(0.85, 1.0, 0.75); lum = 0.64; }
    }
  }
  if (inside > 1.0 && stem_) { inside = 0.5; rgb = kind == 51 ? vec3(0.7, 0.46, 0.68) : green * vec3(1.02, 1.1, 0.85); lum = 0.62; skin = STROKE; }
  return true;
}`;
