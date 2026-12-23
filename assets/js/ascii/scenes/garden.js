// A kitchen garden at night. Scrolling walks the path between the beds and through
// a lit greenhouse. The plants, their produce and the seasons come from ../garden/.
import { BED, BEDS, FENCE, GLASS, WALK } from "../garden/plan.js";
import { COLUMNS, FOCAL, MOST, camera, find, pack, press, seasons, startRoam, stubCount, walk } from "../garden/play.js";

const LIMIT = { light: 40, medium: 76, full: 110 };

export default {
  id: "garden",
  name: "Garden",
  colors: { flowLo: "#3f5239", flowHi: "#a8cf87", accent: "#ffcf9e" },
  camera,
  mist: 0.13,
  uniforms: () => ({ uSeason: seasons(), uStubs: [stubCount()] }),
  table: (state, level) => pack(state, LIMIT[level.name]),
  play: { find, press, focal: FOCAL, widest: 1.3, walk: WALK.to - WALK.from, startRoam, move: walk },
  body: `
const float FOCAL = ${FOCAL.toFixed(3)};
const int BEDS = ${BEDS.length}, COLUMNS = ${COLUMNS};
const vec2 BED[BEDS] = vec2[BEDS](${BEDS.map(([x, z]) => `vec2(${x.toFixed(2)}, ${z.toFixed(2)})`).join(", ")});
const vec3 BED_HALF = vec3(${BED.width.toFixed(2)}, ${(BED.height / 2).toFixed(3)}, ${BED.length.toFixed(2)});
const float GLASS_FROM = ${GLASS.from.toFixed(1)}, GLASS_TO = ${GLASS.to.toFixed(1)}, GLASS_HALF = ${GLASS.half.toFixed(1)};
const int STUB_ROW = ${MOST};
const float FENCE_HALF = ${FENCE.half.toFixed(2)}, FENCE_FROM = ${FENCE.from.toFixed(2)}, FENCE_TO = ${FENCE.to.toFixed(2)};
uniform float uStubs;
const float EAVES = 2.35, RIDGE = 4.0;
uniform highp sampler2D uTable;
uniform int uCount;
uniform vec4 uSeason; // spring, summer, autumn, winter
vec3 eye; float turn; // turn: the way the view faces, for leaves

vec3 WARM = vec3(1.0, 0.80, 0.58);
void paint(vec3 rgb, float amount) { dye = vec4(rgb, amount); }

// ---- Leaves and stems. q is in metres, from the foot of the plant. ----
struct Ink { vec4 c; vec3 rgb; float front; };

void leaf(vec2 q, vec2 from, float dir, float len, float rise, float droop, float wide, float pad, vec3 rgb, inout Ink ink, float cut) {
  float e = cos(dir - turn) * len, near = -sin(dir - turn);
  if (abs(e) < 0.12 * len) e = e < 0.0 ? -0.12 * len : 0.12 * len;
  float s = (q.x - from.x) / e;
  if (s <= 0.0 || s >= 1.0 || near < ink.front) return;
  float slope = (rise - 2.0 * droop * s) / e;
  float th = max(wide * 2.3 * sqrt(s) * (1.0 - s * s), pad) * min(sqrt(1.0 + slope * slope), 2.4);
  float d = (q.y - from.y - rise * s + droop * s * s) / th;
  if (abs(d) > 1.0) return;
  float notch = cut > 0.5 ? abs(sin((s + abs(d) * 0.06) * cut * 3.14159)) : 1.0; // leaflets either side of the rib
  if (abs(d) > 0.12 && abs(d) > notch * 1.25 - 0.1) return;
  ink.front = near;
  float lum = 0.46 + 0.34 * smoothstep(-0.9, 0.9, d) + 0.2 * near;
  if (abs(d) < 0.13) lum += 0.24; // midrib
  bool blade = wide > 0.04 && cut < 0.5 && abs(d) > 0.2 && abs(d) < 0.78 && th > pad * 5.0; // big leaves up close show their veins
  ink.c = vec4(lum, blade ? VEIN : STROKE, 0.0, atan(slope + d * (cut > 0.5 ? 1.4 : 0.35)) / 3.14159 + 1.0);
  ink.rgb = rgb * (0.86 + 0.28 * hash(from * 31.0 + dir));
}
// A broad lobed leaf held flat towards the viewer.
void pad_(vec2 q, vec2 at, float r, float lobes, float tilt, float near, float pad, vec3 rgb, inout Ink ink) {
  vec2 d = (q - at) / vec2(1.0, 0.72);
  float len = length(d);
  if (len > r * 1.25 || near < ink.front) return;
  float a = atan(d.x, d.y) + tilt;
  float edge = r * (0.86 + 0.16 * cos(a * lobes) + 0.04 * cos(a * lobes * 3.0));
  if (len > edge) return;
  ink.front = near;
  float vein = smoothstep(0.93, 1.0, abs(cos(a * lobes * 0.5)));
  bool line_ = vein > 0.3 || len / edge > 0.86 || r < pad * 7.0; // veins and rim are strokes, the blade is texture
  ink.c = vec4(0.4 + 0.32 * smoothstep(-r, r, d.y) + 0.26 * vein + 0.1 * smoothstep(0.7, 1.0, len / edge), line_ ? STROKE : LEAFY, 0.0, 0.5 - a / 3.14159 + 2.0);
  ink.rgb = rgb * (0.85 + 0.3 * hash(at * 19.0));
}
void stem(vec2 q, float x, float w, float top, float pad, vec3 rgb, float lean, inout Ink ink) {
  if (q.y < top && q.y > 0.0 && abs(q.x - x) < max(w, pad * 0.7)) { ink.c = vec4(0.5, STROKE, 0.0, 0.5 + lean); ink.rgb = rgb; }
}

Ink plant(vec2 q, int kind, float h, float seed, float pad, vec3 rgb, float dry) {
  Ink ink = Ink(vec4(0), rgb, -2.0);
  float row = seed * 37.0;
  if (kind == 0) { // corn
    stem(q, 0.0, 0.026, h, pad, rgb, 0.0, ink);
    for (int i = 0; i < 9; i++) {
      float f = float(i), r = hash(vec2(f, row));
      leaf(q, vec2(0.0, h * (0.08 + f * 0.09)), row + f * 3.14159 + (r - 0.5) * 1.1, h * (0.4 - 0.018 * abs(f - 4.0)), h * (0.26 + 0.02 * f), h * (0.4 + 0.1 * r - 0.012 * f), 0.042, pad * 0.75, rgb, ink, 0.0);
    }
    float up = q.y - h * 0.97;
    if (up > 0.0 && up < 0.36) for (int i = 0; i < 5; i++) {
      float a = (float(i) - 2.0) * 0.3;
      if (abs(q.x - up * a - up * up * a * 1.6) < max(0.012, pad * 0.55)) { ink.c = vec4(0.66, STROKE, 0.1, 0.5 - a * 0.3); ink.rgb = vec3(0.95, 0.82, 0.55); }
    }
  } else if (kind == 1) { // tomato on a stake
    if (abs(q.x - 0.06) < max(0.016, pad * 0.6) && q.y < h * 1.08) { ink.c = vec4(0.6, WOOD, 0.1, 0.0); ink.rgb = vec3(0.82, 0.68, 0.58); ink.front = -0.2; }
    stem(q, 0.04 * sin(q.y * 5.0 + row), 0.018, h * 0.92, pad, rgb, 0.0, ink);
    for (int i = 0; i < 12; i++) {
      float f = float(i), r = hash(vec2(f, row)), k = f / 11.0;
      float rag = 0.6 + 0.6 * hash(vec2(floor(q.x * 24.0), f + row));
      leaf(q, vec2(0.0, h * (0.14 + k * 0.82)), row + f * 2.4, (0.5 - 0.22 * k * k) * (0.8 + 0.35 * r), 0.25 + 0.18 * r, 0.3 + 0.2 * r, 0.12 * rag, pad * 0.7, rgb, ink, 5.0);
    }
  } else if (kind == 2) { // pepper bush
    stem(q, 0.0, 0.018, h * 0.5, pad, rgb, 0.0, ink);
    for (int i = 0; i < 12; i++) {
      float f = float(i), r = hash(vec2(f, row)), d = row + f * 2.4;
      leaf(q, vec2(cos(d - turn) * 0.09, h * (0.32 + 0.056 * f)), d, 0.26 + 0.08 * r, 0.16 + 0.12 * r, 0.22, 0.05, pad * 0.7, rgb, ink, 0.0);
    }
  } else if (kind == 3) { // basil
    for (int i = 0; i < 12; i++) {
      float f = float(i), d = row + f * 2.4;
      leaf(q, vec2(cos(d - turn) * 0.06, h * (0.16 + 0.066 * f)), d, 0.21 - 0.007 * f, 0.14, 0.17, 0.05, pad * 0.7, rgb, ink, 0.0);
    }
  } else if (kind == 4) { // garlic: a fan of strappy leaves
    stem(q, 0.0, 0.016, h * 0.5, pad, vec3(0.93, 0.9, 0.82), 0.0, ink);
    for (int i = 0; i < 7; i++) {
      float f = float(i), s = mod(f, 2.0) * 2.0 - 1.0;
      leaf(q, vec2(0.0, h * (0.14 + 0.08 * f)), turn + (s > 0.0 ? 0.35 : 2.8) + (hash(vec2(f, row)) - 0.5) * 0.5, 0.26 + 0.05 * hash(vec2(row, f)), h * 0.85, h * 0.42, 0.013, pad * 0.6, rgb, ink, 0.0);
    }
  } else if (kind == 5) { // rosemary
    for (int i = 0; i < 9; i++) {
      float f = float(i), a = (f - 4.0) / 4.0, top = h * (1.08 - 0.35 * abs(a) - 0.18 * hash(vec2(f, row))), k = q.y / top;
      float x = q.x - a * (0.07 + 0.2 * k);
      if (k > 0.0 && k < 1.0 && abs(x) < max(0.034 * (1.15 - k), pad * 0.6)) { ink.c = vec4(0.32 + 0.4 * k, STROKE, 0.0, 0.5 - sign(x) * 0.17 - a * 0.12); ink.rgb = k > 0.72 && hash(floor(q * 60.0)) > 0.7 ? vec3(0.76, 0.74, 0.98) : rgb; }
    }
  } else if (kind == 6) { // beet: red stems, broad crinkled leaves
    for (int i = 0; i < 8; i++) {
      float f = float(i), d = row + f * 2.4, side_ = cos(d - turn), r = hash(vec2(f, row));
      float k = q.y / (h * (0.72 + 0.28 * r)), x = q.x - side_ * 0.17 * k * k;
      if (k > 0.0 && k < 0.6 && abs(x) < max(0.011, pad * 0.6)) { ink.c = vec4(0.62, STROKE, 0.0, 0.5 - side_ * 0.15); ink.rgb = vec3(0.86, 0.38, 0.52); }
      if (k > 0.38 && k < 1.0) {
        float w = 0.062 * sin((k - 0.38) / 0.62 * 3.0) * (0.85 + 0.3 * noise(vec2(k * 22.0, f)));
        if (abs(x) < max(w, pad * 0.6)) { bool rib = abs(x) < max(0.007, pad * 0.35); ink.c = vec4(rib ? 0.72 : 0.36 + 0.2 * k, STROKE, 0.0, 0.5 - side_ * 0.18 - x * 3.0); ink.rgb = rib ? vec3(0.88, 0.42, 0.56) : mix(rgb, vec3(0.55, 0.72, 0.45), 0.55 + 0.4 * r); }
      }
    }
  } else if (kind == 7) { // carrot: feathery tops
    for (int i = 0; i < 9; i++) {
      float f = float(i), a = (f - 4.0) / 4.0, r = hash(vec2(f, row)), top = h * (1.0 - 0.3 * a * a - 0.2 * r), k = q.y / top;
      if (k < 0.0 || k > 1.0) continue;
      float x = q.x - a * 0.17 * k * k * 1.2, w = 0.036 * smoothstep(0.25, 0.7, k) * (1.25 - k);
      bool frond = abs(x) < w && fract(q.y * 34.0 + abs(x) * 30.0 + r) < 0.55;
      if (abs(x) < max(0.006, pad * 0.45) || frond) { ink.c = vec4(0.34 + 0.4 * k, STROKE, 0.0, 0.5 - (frond ? sign(x) * 0.22 : a * k * 0.2)); ink.rgb = rgb; }
    }
  } else if (kind == 8) { // zucchini, squash, pumpkin: big leaves on hollow stalks
    for (int i = 0; i < 10; i++) {
      float f = float(i), d = row + f * 2.4, r = hash(vec2(f, row)), near = -sin(d - turn);
      vec2 at = vec2(cos(d - turn) * (0.24 + 0.32 * r), h * (0.42 + 0.44 * hash(vec2(row, f)) - 0.12 * near));
      float k = q.y / at.y;
      if (k > 0.0 && k < 1.0 && abs(q.x - at.x * k * k) < max(0.012, pad * 0.6) && ink.front < near - 0.3) { ink.c = vec4(0.4, STROKE, 0.0, 0.5 - at.x * 0.4); ink.rgb = rgb; }
      pad_(q, at, 0.165 + 0.06 * r, 5.0, (r - 0.5) * 1.2, near, pad, rgb, ink);
    }
  } else if (kind == 9) { // raspberry: arching canes
    for (int i = 0; i < 6; i++) {
      float f = float(i), d = row + f * 1.35, side_ = cos(d - turn), near = -sin(d - turn), top = h * (0.78 + 0.24 * hash(vec2(f, row)));
      float reach = side_ * 0.62, k = abs(reach) > 0.05 ? q.x / reach : -1.0;
      float arc = top * (1.0 - pow(abs(clamp(k, 0.0, 1.2) * 1.02 - 0.62) / 0.62, 2.0) * (k < 0.62 ? 1.0 : 1.5));
      if (k > 0.0 && k < 1.12 && abs(q.y - arc) < max(0.014, pad * 0.75) * (1.0 + 2.0 * step(k, 0.2)) && q.y > 0.0) { ink.c = vec4(0.52, STROKE, 0.0, 0.5 - sign(reach) * (0.12 + 0.4 * k)); ink.rgb = vec3(0.74, 0.5, 0.66); }
      if (dry < 0.6) for (int j = 0; j < 4; j++) {
        float m = 0.24 + 0.24 * float(j), y = top * (1.0 - pow(abs(m * 1.02 - 0.62) / 0.62, 2.0) * (m < 0.62 ? 1.0 : 1.5));
        leaf(q, vec2(reach * m, y), d + (float(j) - 1.5) * 1.5, 0.19, 0.06, 0.15, 0.045, pad * 0.7, rgb, ink, 0.0);
      }
    }
  } else if (kind == 10) { // strawberry: low trefoils
    for (int i = 0; i < 8; i++) {
      float f = float(i), d = row + f * 2.4, near = -sin(d - turn);
      vec2 at = vec2(cos(d - turn) * 0.23, h * (0.55 + 0.3 * hash(vec2(f, row)) - 0.12 * near));
      pad_(q, at, 0.085, 3.0, 0.0, near, pad, rgb, ink);
    }
  } else if (kind == 11 || kind == 12) { // peas and cucumbers climbing twine
    float broad = kind == 12 ? 1.0 : 0.0;
    if (abs(abs(q.x) - 0.13) < max(0.006, pad * 0.4) && q.y < h * 1.06) { ink.c = vec4(0.42, SOLID, 0.1, 0.0); ink.rgb = vec3(0.82, 0.72, 0.64); ink.front = -0.9; }
    stem(q, 0.1 * sin(q.y * 7.0 + row), 0.011, h, pad, rgb, 0.12 * cos(q.y * 7.0 + row), ink);
    for (int i = 0; i < 13; i++) {
      float f = float(i), r = hash(vec2(f, row)), k = f / 12.0, d = row + f * 2.4, near = -sin(d - turn);
      vec2 at = vec2(cos(d - turn) * (0.13 + 0.05 * r), h * (0.07 + 0.9 * k));
      if (broad > 0.5) pad_(q, at, 0.125 - 0.035 * k, 5.0, (r - 0.5), near, pad, rgb, ink);
      else pad_(q, at, 0.066, 1.0, 1.57 * sign(cos(d - turn)), near, pad, rgb, ink);
    }
  } else if (kind == 13) { // kale: frilled leaves on a thick stalk
    stem(q, 0.0, 0.026, h * 0.55, pad, vec3(0.82, 0.86, 0.72), 0.0, ink);
    for (int i = 0; i < 11; i++) {
      float f = float(i), d = row + f * 2.4, frill = 0.7 + 0.7 * noise(vec2(q.x * 48.0, q.y * 48.0 + f * 5.0));
      leaf(q, vec2(0.0, h * (0.2 + 0.055 * f)), d, 0.34 - 0.012 * f, 0.26 + 0.025 * f, 0.26, 0.055 * frill, pad * 0.7, mix(rgb, vec3(0.72, 0.58, 0.78), 0.45 * hash(vec2(row, 2.0))), ink, 0.0);
    }
  } else if (kind == 14) { // sunflower
    stem(q, 0.03 * sin(q.y * 1.6 + row), 0.022, h * 0.97, pad, rgb, 0.0, ink);
    for (int i = 0; i < 7; i++) {
      float f = float(i), r = hash(vec2(f, row));
      leaf(q, vec2(0.0, h * (0.16 + 0.105 * f)), row + f * 2.4, 0.42 - 0.02 * f, 0.18 + 0.1 * r, 0.32, 0.085, pad * 0.7, rgb, ink, 0.0);
    }
  } else { // zinnia and marigold: a leafy mound with stalks
    for (int i = 0; i < 9; i++) {
      float f = float(i), d = row + f * 2.4;
      stem(q, cos(d - turn) * 0.2 * q.y / h, 0.007, h * (0.6 + 0.06 * mod(f, 4.0)), pad * 0.7, rgb, -0.08 * cos(d - turn), ink);
      leaf(q, vec2(cos(d - turn) * 0.05, h * (0.1 + 0.06 * f)), d, 0.17, 0.11, 0.12, 0.045, pad * 0.7, rgb, ink, 5.0);
    }
  }
  return ink;
}

// ---- Produce. d is relative to its centre, r its size, both in metres. ----
bool produce(vec2 d, float r, int kind, float ripe, vec3 ripeRgb, vec3 rawRgb, float pad, inout Ink ink) {
  r = max(r, pad * 1.1);
  vec2 k = d / r;
  if (abs(k.x) > 3.2 || abs(k.y) > 3.6) return false;
  vec3 rgb = mix(rawRgb, ripeRgb, smoothstep(0.55, 0.97, ripe));
  float in_ = 9.0, lum = 0.0; // in_ < 1 is inside
  float shine = smoothstep(1.3, 0.1, length(k - vec2(-0.35, 0.4)));
  vec3 green = vec3(0.6, 0.76, 0.48);
  if (kind == 0) { in_ = length(k); lum = 0.36 + 0.6 * shine; if (k.y > 0.78) rgb = green; }
  else if (kind == 1) { vec2 e = k / vec2(0.74, 1.3); in_ = length(e) + 0.12 * max(0.0, -e.y) * abs(e.x); lum = 0.36 + 0.6 * smoothstep(1.2, 0.1, length(e - vec2(-0.3, 0.3))); if (e.y > 0.82) rgb = green; }
  else if (kind == 2) { float t = (0.5 - k.y) / 3.4; float w = 0.78 * sqrt(max(0.0, 1.0 - t * t)); in_ = t < 0.0 || t > 1.0 ? 9.0 : abs(k.x - 0.35 * t * t) / max(w, 0.05); lum = 0.92 - 0.4 * smoothstep(-0.4, 0.9, k.x / w); if (t < 0.07) rgb = green; }
  else if (kind == 3) { vec2 e = abs(k / vec2(0.95, 1.12)); in_ = pow(pow(e.x, 3.0) + pow(e.y, 3.0), 0.333); lum = 0.42 + 0.34 * shine + 0.2 * abs(cos(k.x * 4.2)); if (k.y > 0.86 && abs(k.x) < 0.45) rgb = green; }
  else if (kind == 4) { vec2 e = k / vec2(0.92, 1.08); in_ = length(e); vec2 g = k * 3.1; g.x += 0.5 * mod(floor(g.y), 2.0); lum = 0.3 + 0.62 * smoothstep(0.62, 0.12, length(fract(g) - vec2(0.4, 0.6))); if (k.y > 0.92) rgb = green; }
  else if (kind == 5) { float t = (0.85 - k.y) / 2.05; float w = 1.02 * sqrt(max(0.0, 1.0 - pow(max(t, 0.0), 1.7))); in_ = t < 0.0 || t > 1.0 ? 9.0 : abs(k.x) / max(w, 0.05); lum = 0.62 + 0.3 * shine; vec2 g = k * 2.6; g.x += 0.5 * mod(floor(g.y), 2.0); if (length(fract(g) - 0.5) < 0.17) { lum = 1.0; rgb = vec3(1.0, 0.9, 0.62); } if (t < 0.14) { rgb = green; lum = 0.8; } }
  else if (kind == 6) { vec2 e = vec2(k.x + k.y * 0.22, k.y) / vec2(0.44, 1.75); in_ = length(e); lum = 0.6 + 0.35 * abs(cos(k.y * 4.4)); }
  else if (kind == 7) { vec2 e = vec2(k.x, k.y - 0.12 * k.x) / vec2(2.7, 0.76); in_ = pow(pow(abs(e.x), 3.0) + pow(abs(e.y), 2.0), 0.4); lum = 0.5 + 0.32 * step(0.45, fract(e.y * 2.4)) + 0.16 * smoothstep(-0.5, 0.6, e.y); if (e.x > 0.93) rgb = vec3(0.97, 0.8, 0.45); }
  else if (kind == 8) { vec2 e = k / vec2(1.32, 1.0); in_ = length(e); float rib = abs(sin(asin(clamp(e.x / max(sqrt(1.0 - e.y * e.y), 0.1), -1.0, 1.0)) * 4.0)); lum = 0.36 + 0.36 * rib + 0.3 * shine; if (abs(k.x - 0.08) < 0.13 && k.y > 0.8 && k.y < 1.35) { in_ = 0.5; rgb = green; lum = 0.6; } }
  else if (kind == 9) { // layered petals round a gold eye
    float a = atan(k.y, k.x), len = length(k), layer = len > 0.62 ? 0.0 : 1.0, petal = abs(cos(a * 4.0 + layer * 1.57));
    in_ = len / (0.72 + 0.28 * petal);
    lum = (0.34 + 0.66 * petal) * (0.62 + 0.38 * smoothstep(layer > 0.5 ? 0.3 : 0.62, layer > 0.5 ? 0.62 : 1.0, len));
    rgb = mix(rgb, rgb * vec3(0.92, 0.66, 0.74), 1.0 - petal);
    if (len < 0.26) { rgb = vec3(1.0, 0.86, 0.45); lum = 1.0; }
  }
  else if (kind == 10) { vec2 e = k / vec2(0.95, 0.86); in_ = k.y < -0.55 ? 9.0 : length(e); lum = 0.6 + 0.35 * shine - 0.15 * step(0.72, fract(k.y * 3.0)); }
  else if (kind == 11) { vec2 e = vec2(k.x - k.y * 0.18, k.y) / vec2(0.8, 2.4); in_ = length(e); vec2 g = abs(fract(vec2(e.x * 3.0, k.y * 2.2)) - 0.5); lum = 0.66 + 0.34 * step(g.x + g.y, 0.5); if (e.y < -0.12 - 0.35 * abs(e.x)) { rgb = green; lum = 0.62; } if (e.y > 0.86) rgb = vec3(0.93, 0.72, 0.5); }
  else if (kind == 12) { vec2 e = k / vec2(1.0, 0.92); float neck = 0.24; in_ = k.y > 0.55 ? (k.y < 1.7 ? abs(k.x) / neck : 9.0) : length(e); lum = 0.62 + 0.3 * abs(cos(k.x * 5.0)); if (k.y < -0.72) in_ = 9.0; }
  else if (kind == 13) { vec2 e = k / vec2(0.8, 1.15); in_ = length(e) + 0.18 * noise(k * 5.0); lum = 0.62 + 0.38 * step(abs(k.x), 0.14); }
  else if (kind == 14) { vec2 e = vec2(k.x - 0.08 * k.y * k.y, k.y) / vec2(0.62, 2.3); in_ = pow(pow(abs(e.x), 2.0) + pow(abs(e.y), 3.0), 0.45); lum = 0.5 + 0.4 * step(0.5, fract(e.x * 1.7 + 0.2)); if (e.y < -0.9) rgb = vec3(0.98, 0.85, 0.5); }
  else { // sunflower
    float a = atan(k.y, k.x), len = length(k), petal = abs(cos(a * 9.0));
    in_ = len / (0.8 + 0.2 * petal);
    if (len < 0.44) { lum = 0.3 + 0.45 * step(0.5, fract(a * 3.342 + len * 7.0)) * smoothstep(0.0, 0.4, len); rgb = vec3(0.86, 0.52, 0.36); }
    else { lum = 0.36 + 0.64 * petal; rgb = mix(rgb, vec3(1.0, 0.62, 0.32), smoothstep(0.75, 0.44, len)); }
  }
  if (in_ > 1.0) {
    if (in_ < 1.0 + 0.9 * pad / r && ink.c.y > 0.5) { ink.c.x *= 0.35; return true; } // a dark outline keeps it off the leaves
    return false;
  }
  bool leafy = kind == 13;
  float rim = smoothstep(0.62, 1.0, in_);
  if (kind != 9 && kind != 15 && !leafy) { // round it off: dark edge, soft highlight
    lum *= 1.0 - 0.5 * rim;
    float spot = smoothstep(0.42, 0.12, length(k - vec2(-0.32, 0.36)));
    rgb = mix(mix(rgb, rgb * vec3(0.78, 0.6, 0.72), rim), vec3(1.0, 0.95, 0.86), spot * 0.55);
    lum = max(lum, spot);
  }
  float skin = kind == 9 || kind == 15 ? PETAL : kind == 4 ? BERRY : kind == 5 || kind == 11 ? SEED : SKIN;
  if (kind == 15 && length(k) < 0.44) skin = SEED;
  ink.c = vec4(lum * (0.72 + 0.28 * ripe), leafy ? VEIN : skin, 0.12 * ripe, 0.5 - k.x * 0.18);
  ink.rgb = rgb;
  return true;
}

// ---- The garden itself ----
bool box(vec3 rd, vec3 c, vec3 h, inout float best, out vec3 n) {
  vec3 m = 1.0 / rd, k = abs(m) * h, o = m * (eye - c), a = -o - k, b = -o + k;
  float tn = max(max(a.x, a.y), a.z), tf = min(min(b.x, b.y), b.z);
  n = vec3(0);
  if (tn > tf || tn < 0.0 || tn > best) return false;
  best = tn;
  n = -sign(rd) * step(a.yzx, a.xyz) * step(a.zxy, a.xyz);
  return true;
}
bool indoors(vec3 q) { return q.z > GLASS_FROM && q.z < GLASS_TO && abs(q.x) < GLASS_HALF; }
// Warm light: full inside the greenhouse, spilling out through the glass.
float glow(vec3 q) {
  vec2 out_ = max(vec2(abs(q.x) - GLASS_HALF, max(GLASS_FROM - q.z, q.z - GLASS_TO)), 0.0);
  float spill = exp(-length(out_) * 0.3);
  float path = 0.0;
  if (length(out_) > 0.0) { // string lights over the path
    float s = abs(fract(q.z / 1.15) - 0.5) * 1.15;
    path = 0.8 / (1.0 + 1.1 * (pow(abs(q.x) - 1.05, 2.0) + s * s + pow(q.y - 2.1, 2.0)));
  }
  return max(spill * 0.72, path);
}
float bar(float x, float gap, float w, float pad) { return step(abs(fract(x / gap + 0.5) - 0.5) * gap, max(w, pad * 0.5)); }

// Frame and panes. haze gathers a faint shine from every pane the ray crosses.
void greenhouse(vec3 rd, float cell, inout float best, inout vec4 c, inout float haze) {
  for (int i = 0; i < 6; i++) {
    float t; vec3 q; bool frame = false, pane = false;
    if (i < 2) { // gable ends, with a doorway
      float z = i == 0 ? GLASS_FROM : GLASS_TO;
      t = (z - eye.z) / rd.z;
      if (t < 0.02 || t > best) continue;
      q = eye + rd * t;
      float roof = mix(RIDGE, EAVES, abs(q.x) / GLASS_HALF), pad = cell * t;
      if (abs(q.x) > GLASS_HALF || q.y < 0.0 || q.y > roof) continue;
      bool door = abs(q.x) < 0.95 && q.y < 2.25;
      pane = !door;
      frame = !door && (roof - q.y < max(0.07, pad) || GLASS_HALF - abs(q.x) < max(0.06, pad) || abs(abs(q.x) - 0.99) < max(0.05, pad * 0.6) && q.y < 2.32 || abs(q.y - 2.3) < max(0.05, pad * 0.8) && abs(q.x) < 1.02
        || bar(q.x, 0.9, 0.022, pad) > 0.5 || abs(q.y - EAVES) < max(0.03, pad * 0.7) || q.y < 0.5);
    } else if (i < 4) { // side walls
      float x = i == 2 ? -GLASS_HALF : GLASS_HALF;
      t = (x - eye.x) / rd.x;
      if (t < 0.02 || t > best) continue;
      q = eye + rd * t;
      float pad = cell * t;
      if (q.z < GLASS_FROM || q.z > GLASS_TO || q.y < 0.0 || q.y > EAVES) continue;
      pane = true;
      frame = EAVES - q.y < max(0.06, pad) || bar(q.z - GLASS_FROM, 1.0, 0.03, pad) > 0.5 || abs(q.y - 1.3) < max(0.02, pad * 0.6) || q.y < 0.5;
    } else { // roof slopes
      float s = i == 4 ? -1.0 : 1.0, fall = (RIDGE - EAVES) / GLASS_HALF;
      float den = rd.y + rd.x * s * fall;
      if (abs(den) < 1e-4) continue;
      t = (RIDGE - eye.y - eye.x * s * fall) / den;
      if (t < 0.02 || t > best) continue;
      q = eye + rd * t;
      float pad = cell * t;
      if (q.x * s < 0.0 || q.x * s > GLASS_HALF || q.z < GLASS_FROM || q.z > GLASS_TO) continue;
      pane = true;
      frame = q.x * s < max(0.06, pad) || bar(q.z - GLASS_FROM, 1.0, 0.032, pad) > 0.5 || bar(q.x, 1.5, 0.02, pad) > 0.5;
    }
    if (frame) {
      best = t;
      bool sill = q.y < 0.5; // low brick wall under the glass
      float run = i < 2 ? q.x : q.z, course = floor(q.y * 9.0);
      vec2 j = abs(fract(vec2(run * 4.0 + 0.5 * mod(course, 2.0), q.y * 9.0)) - 0.5);
      c = vec4(sill ? (j.x > 0.45 || j.y > 0.4 ? 0.1 : 0.26 + 0.2 * hash(vec2(floor(run * 4.0 + 0.5 * mod(course, 2.0)), course))) : 0.6, sill ? BRICK : WOOD, sill ? 0.0 : 0.3, 0.0);
      paint(sill ? vec3(0.86, 0.54, 0.5) : vec3(1.0, 0.9, 0.82), sill ? 0.9 : 0.7);
    }
    else if (pane) haze += indoors(eye) ? 0.012 : smoothstep(0.4, 6.0, t) * (0.1 + 0.09 * smoothstep(3.6, 1.2, q.y) + 0.06 * step(0.72, noise(vec2(q.x + q.z, q.y * 0.6 + q.x) * 1.4)));
  }
}

vec3 seasonal(vec3 spring, vec3 summer, vec3 autumn, vec3 winter) {
  return spring * uSeason.x + summer * uSeason.y + autumn * uSeason.z + winter * uSeason.w;
}
vec4 beyond(vec3 rd) {
  vec2 way = normalize(rd.xz);
  float el = rd.y / length(rd.xz), az = atan(way.x, way.y);
  float hills = 0.035 + 0.05 * noise(way * 2.6 + 5.0);
  float tufts = abs(sin(az * 21.0 + 3.0 * noise(way * 9.0))) * 0.5 + abs(sin(az * 47.0)) * 0.25;
  float trees = 0.05 + 0.075 * noise(way * 5.0 + 9.0) + 0.045 * tufts + 0.012 * noise(way * 70.0);
  if (el < trees) {
    float clump = noise(vec2(az * 38.0, el * 60.0)), crown = smoothstep(trees - 0.1, trees, el);
    vec3 a = seasonal(vec3(0.72, 0.8, 0.56), vec3(0.45, 0.62, 0.42), vec3(0.93, 0.58, 0.36), vec3(0.62, 0.58, 0.68));
    vec3 b = seasonal(vec3(0.97, 0.72, 0.8), vec3(0.56, 0.68, 0.42), vec3(0.95, 0.74, 0.4), vec3(0.86, 0.84, 0.95));
    paint(mix(a, b, smoothstep(0.45, 0.7, noise(way * 11.0 + 2.0))), 0.85);
    return vec4((0.1 + 0.32 * clump * clump + 0.2 * crown) * (1.0 + 0.4 * uSky.y + 0.3 * uSky.z), STROKE, 0.0, 0.5 + 0.7 * (clump - 0.5));
  }
  float dusk = exp(-(el - trees) * 5.0) * (uSky.z + 0.55 * uSky.x);
  float drift = noise(way * 3.0 + vec2(uTime * 0.012, el * 14.0)) * 0.6 + noise(way * 8.0 + vec2(el * 30.0, -uTime * 0.015)) * 0.4;
  float cover = smoothstep(0.5, 0.85, drift) * (0.09 + 0.4 * uSky.y + 0.25 * uSky.z + 0.25 * uSky.x + 0.12 * uSeason.w);
  if (cover + dusk * 0.35 > 0.07) { paint(mix(vec3(0.72, 0.62, 0.86), vec3(0.98, 0.6, 0.55), dusk), 0.8); return vec4(cover * 0.5 + dusk * 0.32, WATER, dusk * 0.4, 0.0); }
  vec2 at = vec2(az, el) * 24.0, g = floor(at), one = vec2(0.6, 1.0) * cellHeight() / FOCAL * 24.0;
  float s = hash(g + 3.0);
  if (s > 0.8 && all(lessThan(abs(fract(at) - vec2(hash(g + 7.0), hash(g + 9.0)) * 0.7 - 0.15), one * 0.5))) {
    paint(mix(vec3(0.8, 0.84, 1.0), vec3(1.0, 0.88, 0.76), hash(g + 5.0)), 0.8);
    return vec4((0.45 + 0.25 * sin(uTime * 0.5 + s * 900.0)) * (uSky.w + 0.25), SPARK, 0.0, 0.0);
  }
  return vec4(0);
}
// Petals, fireflies, leaves or snow, drifting in layers.
bool drifting(vec2 p, float best, inout vec4 c) {
  if (indoors(eye)) return false;
  for (int i = 0; i < 3; i++) {
    float f = float(i), size = 3.2 + f * 2.2, deep = 2.5 + f * 2.5;
    if (deep > best) return false;
    float fall = seasonal(vec3(0.16), vec3(-0.015), vec3(0.2), vec3(0.24)).x;
    vec2 at = p * size + vec2(sin(uTime * 0.35 + f * 2.0) * 0.35 + uTime * 0.05, uTime * fall * (1.6 - 0.25 * f) + f * 7.0);
    vec2 g = floor(at), d = fract(at) - 0.5 - (vec2(hash(g + f), hash(g + 8.0 + f)) - 0.5) * 0.7;
    float s = hash(g + 21.0 + f), few = seasonal(vec3(0.86), vec3(0.94), vec3(0.84), vec3(0.3)).x;
    vec2 one = vec2(0.6, 1.0) * cellHeight() * size * (uSeason.w > 0.5 ? 0.5 : 0.85 - 0.15 * f);
    if (s < few || (uSeason.y > 0.5 && p.y > 0.55) || any(greaterThan(abs(d), one))) continue;
    float fly = uSeason.y > 0.5 ? smoothstep(0.1, 0.9, sin(uTime * 0.7 + s * 200.0)) : 0.75;
    if (fly < 0.05) continue;
    paint(seasonal(vec3(1.0, 0.76, 0.85), vec3(1.0, 0.92, 0.55), mix(vec3(0.96, 0.6, 0.35), vec3(0.95, 0.78, 0.4), s), vec3(0.93, 0.93, 1.0)), 0.95);
    c = uSeason.w > 0.5 || uSeason.y > 0.5 ? vec4(fly * 0.85, SPARK, 0.0, 0.0) : vec4(fly, STROKE, 0.0, 0.5 + sin(uTime + s * 40.0) * 0.4);
    return true;
  }
  return false;
}

vec4 scene(vec2 p) {
  eye = uEye;
  vec3 f = normalize(uTarget - eye), r = normalize(cross(vec3(0, 1, 0), f)), up = cross(f, r);
  vec3 rd = r * p.x + up * p.y + f * FOCAL + vec3(1e-5);
  float reach = length(rd);
  rd /= reach;
  turn = atan(r.z, r.x);
  float cell = 0.5 * cellHeight() / FOCAL;
  float sky = 0.95 + 0.3 * uSky.y + 0.12 * uSky.z + 0.1 * uSky.x;
  float best = 1e4, haze = 0.0, lamp = 0.0;
  vec4 c = vec4(0);
  vec3 n;
  bool own = false, grew = false;

  if (drifting(p, 1e4, c)) { vec4 flake = c, tone = dye; if (hash(floor(p * 40.0)) > -1.0) { dye = tone; return flake; } }

  // String lights over the path outside, grow lamps inside
  float ahead = f.z < 0.0 ? -1.0 : 1.0, first = floor(eye.z / 1.15);
  for (int i = 0; i < 16; i++) {
    float z = (first + ahead * float(i) + 0.5) * 1.15; // spacing matches glow()
    if (z < 0.0 || z > 48.0) continue;
    bool in_ = z > GLASS_FROM - 0.4 && z < GLASS_TO + 0.4;
    for (int j = 0; j < 2; j++) {
      vec3 at = in_ ? vec3(j == 0 ? -2.15 : 2.15, 2.22, z) : vec3(j == 0 ? -1.05 : 1.05, 2.3 - 0.16 * abs(sin(z * 1.366)), z);
      vec3 v = at - eye;
      float deep = dot(v, f);
      if (deep < 0.4) continue;
      vec2 d = (p - vec2(dot(v, r), dot(v, up)) * FOCAL / deep) * deep / FOCAL;
      float pad = cell * deep * 2.0, size = in_ ? 0.1 : 0.05;
      float k = in_ ? max(abs(d.x) / 0.36, abs(d.y) / max(0.032, pad * 0.5)) : length(d) / max(size, pad * 0.6);
      if (in_ && deep < best && abs(d.x) < 0.4 && d.y > 0.0 && d.y < 0.1 && k >= 1.0) { best = deep; c = vec4(0.5, SOLID, 0.2, 0.0); paint(vec3(0.8, 0.72, 0.76), 0.8); own = true; }
      if (k < 1.0 && deep < best) { best = deep; c = vec4(1.0 - 0.25 * k, LIGHT, 0.85, 0.0); paint(vec3(1.0, 0.86, 0.66), 0.5); own = true; }
      lamp += 0.012 / (0.02 + dot(d, d) * 9.0) * (in_ ? 0.4 : 1.0) / (1.0 + deep * 0.1);
    }
  }
  // The wire they hang from, and its posts
  for (int j = 0; j < 2; j++) {
    float x = j == 0 ? -1.05 : 1.05, t = (x - eye.x) / rd.x;
    if (t < 0.3 || t > min(best, 22.0)) continue;
    vec3 q = eye + rd * t;
    if (q.z > GLASS_FROM - 0.2 && q.z < GLASS_TO + 0.2 || q.z < 0.0 || q.z > 48.0) continue;
    float pad = cell * t, wire = 2.36 - 0.16 * abs(sin(q.z * 1.366));
    bool post = abs(fract(q.z / 2.3) - 0.5) * 2.3 > 1.15 - max(0.02, pad * 0.5 * length(rd.xz) / max(abs(rd.x), 0.05)) && q.y < 2.36 && q.y > 0.0 && mod(floor(q.z / 2.3 + 0.5), 2.0) < 0.5;
    if (post || abs(q.y - wire) < pad * 0.8) { best = t; c = vec4(post ? 0.6 : 0.42, SOLID, 0.2, 0.0); paint(vec3(0.86, 0.72, 0.66), 0.8); own = true; }
  }
  bool strung = own;
  float before = best;
  greenhouse(rd, cell, best, c, haze);
  if (best < before) own = false; else own = strung;

  // Raised beds
  for (int i = 0; i < BEDS; i++) {
    vec2 b = BED[i];
    vec2 to = b - eye.xz;
    if (dot(to, rd.xz) < -2.5) continue;
    if (!box(rd, vec3(b.x, BED_HALF.y, b.y), BED_HALF, best, n)) continue;
    vec3 q = eye + rd * best;
    own = false;
    bool sheltered = indoors(q);
    float snow = sheltered ? 0.0 : uSeason.w;
    if (n.y > 0.5) {
      vec2 rim = BED_HALF.xz - abs(q.xz - b);
      bool edge = min(rim.x, rim.y) < 0.06;
      float soil = noise(q.xz * 17.0), cover = snow * smoothstep(0.3, 0.55, noise(q.xz * 3.0));
      c = vec4(edge ? 0.8 + 0.15 * snow : mix(0.16 + 0.5 * soil * soil + 0.14 * step(0.86, hash(floor(q.xz * 26.0))), 0.5 + 0.3 * soil, cover), edge ? WOOD : cover > 0.5 ? SNOW : SOIL, 0.0, 0.0);
      paint(mix(edge ? vec3(0.86, 0.68, 0.58) : vec3(0.74, 0.5, 0.46), vec3(0.9, 0.9, 1.0), edge ? snow * 0.8 : cover), 0.9);
    } else {
      float along = abs(n.x) > 0.5 ? q.z : q.x, board = fract(q.y / 0.15);
      float grain = noise(vec2(along * 2.2, floor(q.y / 0.15) * 9.0 + float(i))) * 0.7 + 0.3 * noise(vec2(along * 9.0, q.y * 60.0));
      c = vec4((board < 0.12 ? 0.12 : 0.46 + 0.42 * grain) * (abs(n.x) > 0.5 ? 1.0 : 0.8), WOOD, 0.0, 0.0);
      paint(mix(vec3(0.84, 0.62, 0.52), vec3(0.74, 0.58, 0.62), hash(vec2(float(i), floor(q.y / 0.15)))), 0.85);
    }
  }

  // The cottage at the end of the walk
  if (box(rd, vec3(0.0, 1.35, 54.0), vec3(3.4, 1.35, 1.6), best, n)) {
    vec3 q = eye + rd * best;
    vec2 w = vec2(abs(abs(q.x) - 2.1), q.y - 1.45);
    own = true;
    if (w.x < 0.55 && abs(w.y) < 0.5) { bool sash = w.x < 0.05 || abs(w.y) < 0.05; c = vec4(sash ? 0.3 : 0.95, sash ? SOLID : LIGHT, 0.8, 0.0); paint(vec3(1.0, 0.82, 0.55), 0.6); }
    else if (abs(q.x) < 0.55 && q.y < 2.1) { c = vec4(0.4 + 0.3 * step(0.12, abs(fract(q.x * 3.0) - 0.5)), WOOD, 0.2, 0.0); paint(vec3(0.9, 0.52, 0.5), 0.9); }
    else { c = vec4(0.26 + 0.2 * step(0.2, fract(q.y * 4.0)), WOOD, 0.1, 0.0); paint(vec3(0.82, 0.68, 0.76), 0.8); }
  }
  float gable = (52.3 - eye.z) / rd.z;
  if (gable > 0.0 && gable < best + 2.0) {
    vec3 q = eye + rd * gable;
    float ridge = 4.7 - abs(q.x) * 0.56;
    if (q.y > 2.6 && q.y < ridge && abs(q.x) < 3.8) { best = min(best, gable); c = vec4(0.3 + 0.24 * step(0.5, fract(q.y * 3.0 + 0.5 * mod(floor(q.x * 2.0), 2.0))), ROOF, 0.0, 0.0); own = true; paint(mix(vec3(0.76, 0.5, 0.56), vec3(0.9, 0.9, 1.0), uSeason.w * 0.85), 0.9); }
  }

  // Picket fence all the way round
  for (int i = 0; i < 4; i++) {
    bool ends = i < 2;
    float wall = i == 0 ? FENCE_FROM : i == 1 ? FENCE_TO : i == 2 ? -FENCE_HALF : FENCE_HALF;
    float t = ends ? (wall - eye.z) / rd.z : (wall - eye.x) / rd.x;
    if (t < 0.05 || t > best) continue;
    vec3 q = eye + rd * t;
    float run = ends ? q.x : q.z, pad = cell * t;
    if (q.y < 0.0 || q.y > 1.05 || ends && abs(q.x) > FENCE_HALF || !ends && (q.z < FENCE_FROM || q.z > FENCE_TO)) continue;
    float slat = abs(fract(run / 0.24) - 0.5) * 0.24, tip = 1.0 - slat * 1.3;
    bool blurred = pad > 0.07;
    bool rail = abs(q.y - 0.3) < max(0.035, pad * 0.6) || abs(q.y - 0.75) < max(0.035, pad * 0.6);
    if (!(slat < 0.065 && q.y < tip) && !rail && !blurred) continue;
    if (blurred && hash(floor(vec2(run * 3.0, q.y * 9.0))) < 0.35) continue;
    best = t; own = false;
    c = vec4((rail && slat > 0.065 ? 0.34 : 0.62) + 0.12 * hash(vec2(floor(run / 0.24), 3.0)), WOOD, 0.0, 0.0);
    paint(mix(vec3(0.88, 0.78, 0.84), vec3(0.94, 0.94, 1.0), uSeason.w * step(tip - 0.09, q.y)), 0.85);
  }

  // Beds too far off for real plants: a row of foliage in the crop's own colours
  for (int i = 0; i < int(uStubs); i++) {
    vec4 at = texelFetch(uTable, ivec2(0, STUB_ROW + i), 0); // x, z, half length, height
    vec3 half_ = vec3(BED_HALF.x - 0.08, at.w * 0.5, at.z), mid = vec3(at.x, BED_HALF.y * 2.0 + half_.y, at.y);
    float t = best;
    if (!box(rd, mid, half_, t, n)) continue;
    vec3 q = eye + rd * t;
    float run = q.x * 1.9 + q.z * 2.3, y = (q.y - BED_HALF.y * 2.0) / at.w;
    float clump = noise(vec2(run * 1.7, float(i))), shape = 0.5 + 0.34 * clump + 0.16 * noise(vec2(run * 7.0, 3.0));
    if (n.y < 0.5 && y > shape) { // over the shoulder of the row: try the plane down its middle
      bool lengthwise = abs(rd.x) > abs(rd.z);
      t = lengthwise ? (at.x - eye.x) / rd.x : (at.y - eye.z) / rd.z;
      q = eye + rd * t;
      if (t < 0.0 || t > best || abs(q.x - at.x) > half_.x || abs(q.z - at.y) > half_.z) continue;
      run = q.x * 1.9 + q.z * 2.3 + 5.0; y = (q.y - BED_HALF.y * 2.0) / at.w;
      if (y < 0.0 || y > 0.5 + 0.34 * noise(vec2(run * 1.7, float(i))) + 0.16 * noise(vec2(run * 7.0, 3.0))) continue;
    } else if (n.y > 0.5) continue;
    vec4 leaf_ = texelFetch(uTable, ivec2(1, STUB_ROW + i), 0), crop_ = texelFetch(uTable, ivec2(2, STUB_ROW + i), 0), alt = texelFetch(uTable, ivec2(3, STUB_ROW + i), 0);
    float tuft = noise(vec2(run * 9.0, q.y * 11.0)), snow = indoors(q) ? 0.0 : uSeason.w;
    best = t; own = false; grew = true;
    c = vec4(0.2 + 0.5 * tuft * (0.45 + 0.75 * y) + 0.12 * clump, hash(floor(vec2(run * 12.0, q.y * 9.0))) > 0.45 ? LEAFY : STROKE, 0.0, 0.5 + 0.9 * (tuft - 0.5));
    paint(mix(mix(leaf_.rgb, vec3(0.86, 0.72, 0.5), leaf_.w * 0.8), vec3(0.9, 0.92, 1.0), snow * step(0.62, tuft)), 0.92);
    vec2 g = floor(vec2(run * 3.4, q.y * 5.5));
    bool low = alt.w > 5.5 && alt.w < 8.5 || alt.w == 4.0, high = alt.w > 13.5; // roots and squash sit low, flowers high
    float want = (low ? step(y, 0.3) : high ? step(0.42, y) : 1.0) * crop_.w;
    if (hash(g + float(i)) < 0.34 * want && length(fract(vec2(run * 3.4, q.y * 5.5)) - 0.5) < 0.36) {
      c = vec4(0.62 + 0.3 * tuft, high ? PETAL : SKIN, 0.1, 0.0);
      paint(mix(crop_.rgb, alt.rgb, step(0.5, hash(g + 7.0))), 0.95);
    }
  }

  // Plants, nearest first, so the first one hit is the one you see
  vec2 fwd = normalize(f.xz);
  float along = dot(rd.xz, fwd);
  if (along > 0.05) {
    float a = dot(rd.xz, r.xz) / along, b = rd.y / along, limit = best * along;
    for (int i = 0; i < uCount; i++) {
      vec4 at = texelFetch(uTable, ivec2(0, i), 0); // across, depth, height, half width
      if (at.y > limit) break;
      vec2 q = vec2(a * at.y - at.x, eye.y + b * at.y - BED_HALF.y * 2.0);
      if (abs(q.x) > at.w * 1.15 || q.y < -0.04 || q.y > at.z + 0.42) continue;
      vec4 it = texelFetch(uTable, ivec2(1, i), 0), how = texelFetch(uTable, ivec2(2, i), 0);
      vec4 tone = texelFetch(uTable, ivec2(3, i), 0), ripe = texelFetch(uTable, ivec2(4, i), 0);
      float pad = cell * at.y, h = max(at.z, 0.05), tall = q.y / h;
      float gust = noise(vec2(uTime * 0.45 + at.x * 0.4, it.y * 9.0)) - 0.5;
      q.x -= (gust * 0.05 + how.x * 0.75) * tall * tall * min(h, 1.2);
      float grow = max(how.y, 0.05);
      vec3 rgb = mix(tone.rgb, vec3(0.86, 0.72, 0.5), how.w * 0.8);
      Ink ink = plant(q / grow, int(it.x + 0.5), h / grow, it.y, pad / grow, rgb, how.w);
      for (int j = 0; j < 6; j++) {
        if (float(j) >= it.w) break;
        vec4 fr = texelFetch(uTable, ivec2(5 + j, i), 0);
        if (fr.z <= pad * 0.5) continue; // too far away to make out
        if (produce(q - fr.xy, fr.z, int(tone.w + 0.5), fr.w, ripe.rgb, ripe.w > 0.5 ? vec3(0.86, 0.46, 0.5) : vec3(0.62, 0.74, 0.46), pad, ink) && ink.c.y >= PETAL && ink.c.y <= SEED) break;
      }
      if (ink.c.y < 0.5) continue;
      best = at.y / along;
      c = ink.c; paint(ink.rgb, 0.92); own = false; grew = true;
      vec3 w = eye + rd * best;
      if (!indoors(w) && uSeason.w > 0.5 && (c.y == STROKE || c.y >= LEAFY) && noise(vec2(q.x * 26.0, q.y * 26.0)) > 0.66) { paint(vec3(0.9, 0.92, 1.0), 0.9); c.x += 0.2; if (c.y >= LEAFY) c.y = SNOW; } // frost
      break;
    }
  }

  bool ground = false;
  if (c.y < 0.5) {
    float t = -eye.y / rd.y;
    if (rd.y > -0.002 || t > 60.0) c = beyond(rd);
    else {
      best = t; ground = true;
      vec3 q = eye + rd * t;
      float snow = indoors(q) ? 0.0 : uSeason.w, edge = 0.98 + 0.05 * sin(q.z * 2.3);
      if (abs(q.x) < edge || indoors(q)) { // brick path
        vec2 k = vec2(q.x * 3.6, q.z * 7.0); k.x += 0.5 * mod(floor(k.y), 2.0);
        vec2 j = abs(fract(k) - 0.5);
        float pad = cell * t * 7.0 / max(-rd.y, 0.1);
        bool gap = pad < 0.8 && (j.x > 0.45 || j.y > 0.38);
        c = vec4(gap ? 0.08 : 0.32 + 0.3 * hash(floor(k)), BRICK, 0.0, 0.0);
        paint(mix(mix(vec3(0.85, 0.52, 0.47), vec3(0.72, 0.5, 0.56), hash(floor(k) + 4.0)), vec3(0.88, 0.88, 1.0), snow * 0.55 * step(0.35, noise(q.xz * 2.0))), 0.9);
      } else {
        float blade = noise(q.xz * vec2(9.0, 5.0));
        c = vec4(mix(0.2 + 0.4 * blade, 0.3 + 0.34 * blade, snow), snow > 0.5 && blade < 0.6 ? SNOW : STROKE, 0.0, 0.5 + 0.25 * (noise(q.xz * 3.0 + uTime * 0.2) - 0.5));
        paint(seasonal(vec3(0.64, 0.82, 0.5), vec3(0.52, 0.7, 0.44), vec3(0.78, 0.66, 0.42), vec3(0.84, 0.85, 0.98)), 0.88);
        vec2 g = floor(q.xz * 6.0), d = fract(q.xz * 6.0) - 0.5 - (vec2(hash(g + 1.0), hash(g + 6.0)) - 0.5) * 0.6;
        float border = smoothstep(1.5, 1.05, abs(q.x)), s = hash(g + 2.0), one = cell * t * 6.0;
        bool here = abs(d.x) < max(0.045, one) && abs(d.y) < max(0.13, one / max(-rd.y, 0.12));
        if (here && s < (0.1 + 0.5 * border) * (1.0 - 0.95 * uSeason.w)) {
          float pick_ = hash(g + 9.0);
          vec3 bloom = pick_ < 0.3 ? vec3(1.0, 0.62, 0.76) : pick_ < 0.55 ? vec3(1.0, 0.82, 0.42) : pick_ < 0.8 ? vec3(0.78, 0.64, 1.0) : vec3(1.0, 0.95, 0.9);
          c = vec4(0.95, uSeason.z > 0.5 ? STROKE : SPARK, 0.0, s * 9.0);
          paint(mix(bloom, vec3(1.0, 0.58, 0.32), uSeason.z * 0.8), 1.0);
        }
      }
    }
  }
  if (best < 1e3 && !own) {
    vec3 q = eye + rd * best;
    float lit = glow(q), fog = exp(-max(best - 7.0, 0.0) * 0.034);
    c.x *= (grew && c.y >= PETAL && c.y <= SEED ? 0.82 * sky + 0.3 * lit : 0.86 * sky + 0.8 * lit) * mix(0.55, 1.0, fog);
    c.z = clamp(c.z + lit * (ground ? 0.34 : 0.22), 0.0, 0.7);
    dye.rgb = mix(dye.rgb, vec3(0.58, 0.5, 0.78), 0.7 * (1.0 - fog) * (1.0 - lit));
  }
  float shine = min(haze + lamp * 0.35, 0.4);
  if (c.y < 0.5) { if (shine > 0.05) { c = vec4(shine * 0.75, haze > 0.05 ? GLASS : SOLID, 0.7, 0.0); paint(WARM, 0.6); } }
  else if (haze > 0.03 && !own) { c.x += haze * 0.5; c.z = max(c.z, haze * 1.1); }
  return c;
}`,
};
