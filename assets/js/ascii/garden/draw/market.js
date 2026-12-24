// Heirloom tomatoes, beans, potatoes, sweet potatoes, onions, cabbages, romaine, leeks,
// mini white pumpkins and grapes: how each plant and its produce is drawn.
// Shared strokes and leaves come from kit.js, and a few from fruiting.js and field.js.
// Stalks use the same angles as the fruit slots in crops.js, where s is row / 37.
export default `
vec3 marketTone; // the plant's own colour: tells the variety apart
float marketRow, marketPad; // set by marketPlant, read by marketFruit
vec2 marketAt;
bool marketCover; // a leaf stands in front of the produce here

float marketBump(float x, float at, float w) { float d = (x - at) / w; return exp(-d * d); }
float marketIs(vec3 tone) { vec3 d = marketTone - tone; return 1.0 - smoothstep(0.003, 0.01, dot(d, d)); }
// Which fruit slot k belongs to, so that every fruit on a plant can differ a little.
int marketSlot(vec2 k) {
  int slot = 0;
  float best = 1e3;
  for (int i = 0; i < 10; i++) {
    vec2 d = marketAt - vFruit[i].xy - k * max(vFruit[i].z, marketPad * 1.1);
    float off = vFruit[i].z <= marketPad * 0.5 ? 1e3 : dot(d, d);
    if (off < best) { best = off; slot = i; }
  }
  return slot;
}
float marketFrost(vec2 k, float thin) { return uSeason.w > 0.5 ? smoothstep(0.5, 0.8, noise(k * 2.6 + marketRow)) * detail(0.4, thin) : 0.0; }

// A big soft leaf, widest near its rounded tip, with a pale rib, branching veins and a wavy edge.
bool marketCrisp = false; // a dark line round each leaf, to keep a crowd of them apart
bool marketFrond(vec2 q, vec2 at, vec2 dir, float len, float wide, float bend, float wave, float ribs, float near, float pad, vec3 rgb, vec3 pale, inout Ink ink) {
  vec2 d = q - at;
  float s = dot(d, dir) / len;
  if (s <= 0.0 || s >= 1.0 || near < ink.front) return false;
  float v = d.y * dir.x - d.x * dir.y + bend * s * s * len * dir.x, av = abs(v), side = v < 0.0 ? -1.0 : 1.0;
  float w = wide * 1.9 * pow(s, 0.62) * pow(1.0 - s, 0.34);
  w *= 1.0 + wave * detail(len * 0.1, pad) * sin(s * 27.0 + near * 9.0 + side * 1.3);
  if (av > max(w, pad * 0.6)) return false;
  ink.front = near;
  float h = av / max(w, 0.01), thick = 0.05 * wide + 0.09 * wide * (1.0 - s);
  float rib = (1.0 - smoothstep(0.6, 1.3, av / max(thick, pad * 0.7))) * detail(thick * 2.0, pad) * smoothstep(1.0, 0.8, s);
  float vein = smoothstep(0.45, 0.98, cos((s - av / len * 0.75) * ribs * 6.2832)) * detail(len * 0.5 / ribs, pad) * (1.0 - rib) * smoothstep(1.0, 0.7, h);
  float up = dir.x < 0.0 ? -side : side;
  float lum = 0.42 + 0.12 * near + 0.1 * up + 0.12 * s + 0.24 * vein + 0.34 * rib;
  lum += 0.2 * marketBump(h, 0.93, 0.12) * detail(wide * 0.12, pad) - 0.16 * marketBump(h, 0.7, 0.16); // the rolled edge catches light
  if (marketCrisp) { lum += 0.1 * h * h - 0.12 * vein; lum *= 1.0 - 0.62 * smoothstep(1.0 - max(0.09, 1.3 * pad / w), 1.0, h); vein *= 0.5; }
  lum *= 1.0 - 0.45 * smoothstep(0.35, 0.0, s);
  ink.c = vec4(lum, wide > pad * 3.0 ? LEAFY : STROKE, 0.0, atan(dir.y, dir.x) / 3.14159 + 2.0);
  ink.rgb = mix(rgb, pale, clamp(0.9 * rib + 0.65 * vein, 0.0, 1.0));
  return true;
}
// A cabbage leaf: broad and round-ended with a wavy rim, a thick pale rib and veins that branch out to the edge.
bool cabbageLeaf(vec2 q, vec2 at, vec2 dir, float len, float wide, float bend, float seed, float near, float pad, vec3 rgb, vec3 pale, inout Ink ink) {
  vec2 d = q - at;
  float s = dot(d, dir) / len;
  if (s <= 0.0 || s >= 1.0 || near < ink.front) return false;
  float v = d.y * dir.x - d.x * dir.y + bend * s * s * len * dir.x, av = abs(v), side = v < 0.0 ? -1.0 : 1.0;
  float w = wide * pow(s, 0.5) * sqrt(max(1.0 - pow(s, 4.5), 0.0)) * (1.0 + detail(wide * 0.3, pad) * (0.07 * sin(s * 17.0 + seed + side * 1.7) + 0.04 * sin(s * 39.0 + seed * 2.0 + side)));
  if (av > max(w, pad * 0.6)) return false;
  float h = av / max(w, 0.01), e = max(h, smoothstep(0.55, 1.0, s)), thick = wide * mix(0.13, 0.03, s);
  float rib = (1.0 - smoothstep(0.55, 1.2, av / max(thick, pad * 0.6))) * smoothstep(0.97, 0.75, s);
  float fork = s - 0.62 * av / wide + 0.12 * h * h, vein = smoothstep(0.8, 0.99, cos(fork * 31.4 + side * 0.9)) * detail(len * 0.12, pad) * (1.0 - rib) * smoothstep(1.0, 0.75, h) * smoothstep(0.08, 0.25, s);
  float lum = 0.58 + 0.1 * near + 0.12 * s - 0.1 * side * sign(dir.x) + 0.14 * vein + 0.2 * rib + 0.07 * (noise(q * 34.0 + seed) - 0.5);
  lum += 0.16 * marketBump(e, 0.86, 0.07) * detail(wide * 0.2, pad);
  lum *= (1.0 - 0.5 * smoothstep(0.4, 0.0, s)) * (1.0 - 0.6 * smoothstep(1.0 - max(0.05, 1.1 * pad / wide), 1.0, e)); // dark in the heart, and a dark line keeps one leaf off the next
  ink.front = near;
  ink.c = vec4(lum, wide > pad * 3.0 ? LEAFY : STROKE, 0.0, atan(dir.y, dir.x) / 3.14159 + 2.0);
  ink.rgb = mix(rgb, pale, clamp(0.85 * rib + 0.55 * vein + 0.2 * marketBump(e, 0.88, 0.07), 0.0, 1.0));
  return true;
}
// A bean leaf: three broad pointed leaflets, the middle one on a longer stalk.
void marketTrefoil(vec2 q, vec2 at, vec2 way, float len, float near, float pad, vec3 rgb, inout Ink ink) {
  vec2 d = q - at, across = vec2(-way.y, way.x);
  if (dot(d, d) > len * len * 1.7) return;
  vec3 form = vec3(0.6, 1.0, 2.78);
  vec2 wing = way * 0.36 + across * (dot(d, across) < 0.0 ? -0.933 : 0.933);
  frBlade(q, at, wing, len * 0.86, len * 0.3, form, 0.16, 5.0, 0.0, 0.0, near, pad, rgb * 0.94, 0.0, ink);
  frLine(q, at, at + way * len * 0.22, 0.0, 0.003, pad, 0.55, rgb, near + 0.01, ink);
  frBlade(q, at + way * len * 0.2, way, len, len * 0.35, form, 0.2, 5.0, 0.0, 0.0, near + 0.015, pad, rgb, 0.0, ink);
}
// A bean flower: a broad notched hood over a small keel.
void marketPea(vec2 q, vec2 at, float r, float near, float pad, vec3 rgb, inout Ink ink) {
  vec2 d = (q - at) / max(r, pad * 1.2);
  if (dot(d, d) > 1.4 || near < ink.front) return;
  float hood = length((d - vec2(0.0, 0.12)) * vec2(0.85, 1.15)) + 0.24 * marketBump(d.x, 0.0, 0.2) * smoothstep(0.3, 0.9, d.y), keel = length((d + vec2(0.0, 0.42)) / vec2(0.42, 0.5));
  if (min(hood, keel) > 1.0) return;
  ink.front = near; ink.rgb = keel < 1.0 ? mix(rgb, vec3(1.0, 0.98, 0.95), 0.55) : rgb;
  ink.c = vec4(keel < 1.0 ? 0.96 : 0.86 - 0.3 * smoothstep(0.5, 1.0, hood), PETAL, 0.0, 0.0);
}
// A leaf of smooth oval leaflets in pairs, small ones between them, and one at the tip:
// potato, and the "potato-leaved" tomatoes. gap: distance between pairs, as a part of the length.
void marketPinnate(vec2 q, vec2 at, vec2 dir, float len, float bend, float gap, float near, float r, float pad, vec3 rgb, inout Ink ink) {
  vec2 d = q - at;
  float s = dot(d, dir) / len;
  if (s < 0.0 || s > 1.14 || near < ink.front) return;
  float v = (d.y * dir.x - d.x * dir.y) / len + bend * s * s * dir.x, av = abs(v), side = v < 0.0 ? -1.0 : 1.0, p = pad / len;
  if (av > 0.46) return;
  float across = 0.0, rib = 9.0, turned = 0.0, in_ = 9.0, close = detail(gap * 0.3 * len, pad), run = 0.0;
  if (s > 0.62) { // the tip leaflet, the biggest
    float m = clamp((s - 0.62) / 0.52, 0.0, 1.0), w = gap * 1.75 * pow(m, 0.6) * pow(1.0 - m, 0.85);
    in_ = av / max(w, p * 0.6); across = v / max(w, 0.02); rib = av / p; run = m; turned = side * 0.6 * step(1.0, rib);
  }
  if (in_ > 1.0 && s < 0.98) {
    float u = (s - av * 0.42 + 0.02 * side - 0.1) / gap, i = floor(u), c = u - i - 0.5;
    if (i >= 0.0 && (i + 0.6) * gap < 0.62) {
      float long_ = gap * (1.3 + 0.12 * i) * (0.9 + 0.2 * fract(r * 7.0 + i * 0.37)), m = clamp((av - 0.012) / long_, 0.0, 1.0);
      float w = 0.96 * pow(m, 0.5) * pow(1.0 - m, 0.55);
      in_ = m >= 1.0 ? 9.0 : abs(c) / max(w, p * 0.5 / gap); across = -c * side / max(w, 0.1); rib = abs(c) * gap / p; run = m;
      turned = side * (1.15 - 0.5 * sign(c) * step(1.0, rib));
      float t = 0.5 - abs(c), n = clamp((av - 0.01) / (gap * 0.42), 0.0, 1.0); // the little ones between
      if (in_ > 1.0 && close > 0.5 && t < 0.52 * pow(n, 0.5) * pow(1.0 - n, 0.5)) { in_ = 0.5; across = 0.2; rib = 9.0; turned = side; run = 0.3; }
    }
  }
  float stalk = s < 0.7 ? 1.0 - smoothstep(0.5, 1.0, av / max(0.014, p * 0.7)) : 0.0;
  if (in_ > 1.0 && stalk <= 0.0) return;
  ink.front = near;
  float fold = smoothstep(-0.3, 0.3, across * (dir.x < 0.0 ? -1.0 : 1.0)), line = (1.0 - smoothstep(0.3, 1.1, rib)) * detail(0.05 * len, pad);
  float vein = smoothstep(0.4, 1.0, cos((run - abs(across) * 0.22) * 25.0)) * detail(gap * 0.12 * len, pad);
  float lum = 0.38 + 0.2 * fold * close + 0.14 * near + 0.26 * line + 0.1 * vein - 0.12 * smoothstep(0.7, 1.0, in_) * close;
  if (stalk > 0.0) { lum = mix(lum, 0.6 + 0.1 * near, stalk); turned *= 1.0 - step(0.5, stalk); }
  ink.c = vec4(lum, close < 0.4 || line > 0.35 || stalk > 0.5 ? STROKE : LEAFY, 0.0, (atan(dir.y - 2.0 * bend * s * dir.x * dir.x, dir.x) + turned) / 3.14159 + 2.0);
  ink.rgb = mix(rgb * mix(vec3(0.78, 0.92, 0.98), vec3(1.05, 1.03, 0.92), fold), vec3(0.9, 0.97, 0.68), 0.4 * max(line, stalk)) * (0.9 + 0.2 * r);
}
// A hollow round leaf, or part of one, from a to b: onion.
void marketTube(vec2 q, vec2 a, vec2 b, float wa, float wb, float near, float pad, vec3 rgb, inout Ink ink) {
  vec2 ab = b - a, d = q - a;
  float s = clamp(dot(d, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
  if (near < ink.front) return;
  vec2 u = normalize(ab + vec2(1e-5, 0.0));
  d -= ab * s;
  float w = max(mix(wa, wb, s), pad * 0.65), off = length(d);
  if (off > w) return;
  ink.front = near;
  float t = (d.y * abs(u.x) - d.x * u.y * sign(u.x + 1e-5)) / w; // towards the light, above and to the left
  ink.c = vec4(0.5 + 0.14 * near + 0.3 * marketBump(t, 0.3, 0.4) * detail(w, pad) - 0.2 * smoothstep(0.6, 1.0, off / w) * detail(w, pad), w > pad * 1.9 ? VEIN : STROKE, 0.0, atan(u.y, u.x) / 3.14159 + 2.0);
  ink.rgb = mix(rgb, vec3(0.88, 0.97, 0.9), 0.3 * marketBump(t, 0.3, 0.4));
}
// A heart-shaped sweet potato leaf, some with a lobe on each side.
void marketHeart(vec2 q, vec2 at, vec2 tip, float len, float lobed, float near, float pad, vec3 rgb, vec3 veins, inout Ink ink) {
  vec2 d = q - at;
  if (dot(d, d) > len * len * 1.2 || near < ink.front) return;
  float u = dot(d, tip) / len, v = (d.y * tip.x - d.x * tip.y) / len, s = (u + 0.2) / 1.2, av = abs(v);
  if (s <= 0.0 || s >= 1.0 || u < 0.0 && av < -u * 0.75) return;
  float edge = mix(1.42 * pow(s, 0.45) * pow(1.0 - s, 1.35), 0.56 * marketBump(s, 0.24, 0.17) + 0.3 * marketBump(s, 0.62, 0.24) * smoothstep(1.0, 0.8, s), lobed);
  if (av > max(edge, pad * 0.5 / len)) return;
  ink.front = near;
  float a = atan(av, u + 1e-4), rib = (1.0 - smoothstep(0.4, 1.1, av * len / max(0.004, pad * 0.75))) * step(0.0, u);
  float vein = max(rib, smoothstep(0.86, 1.0, cos((a - 0.85) * 5.5)) * step(0.35, a) * smoothstep(0.75, 0.3, av) * 0.8) * detail(0.09 * len, pad * 0.6);
  float rim = smoothstep(edge - max(pad * 1.4 / len, 0.05), edge, av);
  ink.c = vec4((0.34 + 0.16 * near + 0.34 * fract(len * 97.0) + 0.16 * smoothstep(-0.05, 0.05, v * tip.x)) * (1.0 - 0.6 * rim) + 0.3 * vein, len > pad * 9.0 && rib < 0.5 ? LEAFY : STROKE, 0.0, atan(tip.y, tip.x) / 3.14159 + 2.0);
  ink.rgb = mix(rgb, veins, 0.75 * vein + 0.2 * rim);
}

bool marketPlant(vec2 q, int kind, float h, float row, float pad, vec3 rgb, float dry, inout Ink ink) {
  if (kind < 50) return false;
  marketTone = texelFetch(uCards, ivec2(3, vId), 0).rgb;
  float grow = max(vHow.x, 0.05), s0 = row / 37.0;
  marketRow = row; marketAt = q * grow; marketPad = pad * grow; marketCover = false;
  if (kind == 50) { // heirloom tomato on a stake, bent trusses, some with potato leaves
    if (abs(q.x + 0.07) < max(0.017, pad * 0.6) && q.y < h * 1.05) { ink.c = vec4(0.5, WOOD, 0.1, 0.0); ink.rgb = vec3(0.82, 0.68, 0.58); }
    float sway = 0.04 * sin(q.y * 4.0 + row), smoothLeaf = max(marketIs(vec3(0.933, 0.392, 0.502)), marketIs(vec3(0.973, 0.925, 0.769)));
    if (abs(q.x - sway) < 0.06) stem(q, sway, 0.016, h * 0.96, pad, rgb * vec3(1.05, 1.02, 0.86), 0.0, ink);
    for (int i = 0; i < 12; i++) {
      float f = float(i), r = fract(f * 0.618 + row * 0.37), k = f / 11.0, d = row + f * 2.4 - turn, side = cos(d), near = -sin(d);
      float y = h * (0.12 + 0.84 * k), len = 0.54 * (1.0 - 0.42 * k * k) * (0.86 + 0.24 * r);
      if (abs(q.y - y) > len * 1.1 || abs(q.x) > len * 1.2) continue;
      vec2 way = vec2(side, 0.25 - 0.75 * max(near, 0.0) + 0.6 * k), at = vec2(0.04 * sin(y * 4.0 + row), y);
      float flat_ = length(way);
      if (smoothLeaf > 0.5) marketPinnate(q, at, way / flat_, len * clamp(flat_, 0.7, 1.0), 0.45 + 0.25 * r, 0.3, near, r, pad, rgb * vec3(0.92, 0.98, 0.94), ink);
      else frTomatoLeaf(q, at, way / flat_, len * clamp(flat_, 0.7, 1.0), 0.5 + 0.25 * r, near, r, pad, rgb, ink);
    }
  } else if (kind == 51) { // pole bean, winding up a cane
    if (abs(q.x) < max(0.012, pad * 0.6) && q.y < h * 1.04) { ink.c = vec4(0.52, WOOD, 0.1, 0.0); ink.rgb = vec3(0.86, 0.72, 0.56); ink.front = -0.3; }
    vec3 vine = mix(rgb, vec3(0.72, 0.42, 0.7), 0.6);
    for (int i = 0; i < 2; i++) {
      float ph = q.y * 13.0 + row + float(i) * 2.6, x = 0.026 * sin(ph), w = max(0.0065, pad * 0.7), slope = 0.026 * 13.0 * cos(ph);
      if (abs(q.x - x) < w * 1.05 && q.y > 0.0 && q.y < h * (1.0 - 0.14 * float(i)) && 0.6 * cos(ph) > ink.front) { ink.c = vec4(0.58 + 0.14 * cos(ph), STROKE, 0.0, atan(1.0, slope) / 3.14159); ink.rgb = vine; ink.front = 0.6 * cos(ph) - 0.3; }
    }
    for (int i = 0; i < 13; i++) {
      float f = float(i), r = fract(f * 0.618 + row * 0.37), k = f / 12.0, d = row + f * 2.4 - turn, side = cos(d), near = -sin(d), y = h * (0.07 + 0.88 * k);
      if (abs(q.y - y) > 0.34 || abs(q.x) > 0.5) continue;
      vec2 node = vec2(0.02 * side, y - 0.04), at = vec2(side * (0.13 + 0.05 * r), y + 0.05 - 0.03 * near);
      frLine(q, node, at, 0.015, 0.0045, pad, 0.55, vine, near - 0.05, ink);
      marketTrefoil(q, at, normalize(vec2(side * 0.8 + 0.2 * (r - 0.5), -0.45 - 0.35 * max(near, 0.0) + 0.3 * k)), 0.165 * (1.0 - 0.35 * k * k) * (0.85 + 0.3 * r), near, pad, rgb, ink);
      if (dry < 0.3 && i % 3 == 1) { // lilac flowers up a short spike
        vec2 top = vec2(-side * 0.13, y + 0.09);
        frLine(q, node, top, 0.02, 0.004, pad, 0.6, vine, 0.9, ink);
        for (int j = 0; j < 3; j++) marketPea(q, top + vec2((mod(float(j), 2.0) - 0.5) * 0.034, -0.034 * float(j) + 0.012), 0.021, 0.95, pad, vec3(0.84, 0.62, 0.98), ink);
      }
    }
    if (dry < 0.6) for (int i = 0; i < 6; i++) {
      float f = float(i), d = s0 * 6.0 + f * 2.4 - turn, y = 0.45 + 0.27 * f;
      frLine(q, vec2(0.0, y + 0.03), vec2(cos(d) * 0.17, y + 0.06), 0.02, 0.0045, pad, 0.55, vine, -sin(d) + 0.3, ink);
    }
  } else if (kind == 52) { // bush bean
    for (int i = 0; i < 13; i++) {
      float f = float(i), r = fract(f * 0.618 + row * 0.37), k = f / 12.0, d = row + f * 2.4 - turn, side = cos(d), near = -sin(d);
      vec2 at = vec2(side * (0.2 - 0.09 * k), h * (0.5 + 0.42 * k + 0.08 * r) - 0.07 * near);
      frLine(q, vec2(side * 0.015, 0.0), at, 0.03, 0.005, pad, 0.46, rgb * vec3(1.0, 1.0, 0.84), near - 0.4, ink);
      marketTrefoil(q, at, normalize(vec2(side * 0.85, 0.1 + 0.3 * k - 0.6 * max(near, 0.0))), 0.15 * (0.82 + 0.3 * r), near, pad, rgb, ink);
    }
    if (dry < 0.3) for (int i = 0; i < 3; i++) { float f = float(i); marketPea(q, vec2(0.13 * sin(row + f * 2.3), h * (0.72 + 0.1 * f)), 0.018, 1.2, pad, vec3(1.0, 0.98, 0.94), ink); }
  } else if (kind == 53) { // sweet potato: runners over the soil, leaves held up on their own stalks
    vec3 vine = mix(rgb, vec3(0.74, 0.44, 0.6), 0.55);
    float lobed = smoothstep(0.55, 0.7, fract(row * 1.7)) * 0.85, blush = fract(row * 2.9);
    for (int i = 0; i < 4; i++) {
      float e = row + float(i) * 1.571 - turn, c = cos(e) * 0.66;
      frLine(q, vec2(0.0, 0.11), vec2(c, 0.05 + 0.08 * sin(e)), 0.025, 0.007, pad, 0.55, vine, -0.9, ink);
      // Old and woody where they leave the crown
      if (frLine(q, vec2(0.0, 0.124), vec2(c * 0.36, 0.085 + 0.03 * sin(e)), 0.018, 0.0085, pad, 0.7, mix(vec3(0.66, 0.46, 0.32), vine, smoothstep(0.03, 0.18, abs(q.x))), 0.35, ink) && pad < 0.006) ink.c.y = VEIN;
    }
    vec2 knot = (q - vec2(0.0, 0.124)) / vec2(0.028, 0.024);
    if (dot(knot, knot) < 1.0 + 0.3 * sin(knot.x * 6.0 + row) && ink.front < 0.5) { ink.front = 0.5; ink.c = vec4(0.62 + 0.16 * knot.y - 0.2 * smoothstep(0.3, 1.0, abs(sin(knot.x * 5.0 + knot.y * 2.0))) * detail(0.008, pad), VEIN, 0.0, 0.5); ink.rgb = vec3(0.66, 0.45, 0.32); }
    for (int i = 0; i < 14; i++) {
      float f = float(i), r = fract(f * 0.618 + row * 0.37), e = row + mod(f, 4.0) * 1.571 + (r - 0.5) * 0.9 - turn, s = (floor(f / 4.0) + 0.8) / 4.2, near = -sin(e) * s;
      vec2 foot = vec2(cos(e) * s * 0.66, 0.05 - 0.09 * near), at = foot + vec2(0.05 * (r - 0.5), h * (0.32 + 0.42 * fract(r * 5.0) + 0.15 * (1.0 - s)) - 0.05 * near);
      frLine(q, foot, at, 0.01, 0.0055, pad, 0.66, mix(vec3(0.7, 0.88, 0.44), vine, 0.25 + 0.6 * blush), near - 0.1, ink);
      float d = e + (r - 0.5) * 2.2;
      marketHeart(q, at, normalize(vec2(cos(d) * 0.8, 0.45 * sin(d) - 0.55)), 0.15 + 0.05 * r, lobed, near, pad, mix(rgb * (0.86 + 0.26 * r), vec3(0.72, 0.36, 0.6), smoothstep(0.6, 0.75, r) * smoothstep(0.35, 0.6, blush) * 0.88), mix(vec3(0.86, 0.94, 0.68), vec3(0.86, 0.5, 0.72), blush), ink);
    }
    if (dry < 0.2 && fract(row * 3.7) > 0.45) { // a trumpet flower, like morning glory
      vec2 d = (q - vec2(0.3 * cos(row), h * 0.95)) / vec2(0.05, 0.043);
      float len = length(d), a = atan(d.y, d.x + 1e-4), edge = 0.95 + 0.05 * cos(a * 5.0);
      if (len < edge) { ink.front = 1.4; ink.c = vec4(0.94 - 0.3 * smoothstep(0.5, 0.1, len) + 0.06 * cos(a * 5.0) * detail(0.015, pad) - 0.2 * smoothstep(edge - 0.15, edge, len), PETAL, 0.0, 0.0); ink.rgb = mix(vec3(0.72, 0.36, 0.72), vec3(0.96, 0.84, 0.97), smoothstep(0.15, 0.7, len)); }
    }
  } else if (kind == 54) { // onion: hollow leaves that fan out and fold over
    float side0 = fract(row * 1.3) > 0.5 ? 1.0 : -1.0;
    for (int i = 0; i < 8; i++) {
      float f = float(i), r = fract(f * 0.618 + row * 0.37), lean = (f - 3.5) / 3.5 * side0 + 0.25 * (r - 0.5), near = 0.4 * sin(f * 2.4 + row), limp = smoothstep(0.3, 0.75, r);
      float up = h * (0.95 - 0.3 * abs(lean) - 0.16 * r) * mix(1.0, 0.82, limp);
      vec2 a = vec2(0.007 * lean, 0.115), a2 = vec2(0.02 * lean, 0.215 - 0.055 * abs(lean) + 0.02 * r), b = vec2(lean * 0.17, up), way = normalize(vec2(lean * 0.5 + 0.12 * side0, mix(0.7, -0.75, limp))), c = b + way * h * (0.2 + 0.14 * limp);
      vec3 tint = mix(rgb * (0.88 + 0.24 * r), vec3(0.95, 0.84, 0.56), 0.0);
      // Every leaf begins as a sheath round the neck, and peels away at its own height
      float was = ink.front;
      marketTube(q, a, a2, 0.0145, 0.0115, near, pad, tint, ink);
      marketTube(q, a2, b, 0.0115, 0.013, near, pad, tint, ink);
      if (ink.front != was) {
        float pale = smoothstep(0.28, 0.16, q.y - 0.04 * r), across = q.x - mix(a.x, a2.x, clamp((q.y - a.y) / (a2.y - a.y), 0.0, 1.0));
        float stripe = smoothstep(0.2, 0.9, cos(across * 900.0)) * detail(0.0035, pad), collar = marketBump(q.y, a2.y + 0.6 * abs(across), 0.005) * detail(0.012, pad);
        ink.rgb = mix(ink.rgb, mix(vec3(0.9, 0.98, 0.7), vec3(0.62, 0.82, 0.42), 0.7 * stripe), 0.88 * pale); // pale sheaths, lined with green
        ink.rgb = mix(ink.rgb, vec3(0.97, 1.0, 0.86), 0.7 * collar * pale); // the thin rim where a leaf leaves its sheath
        ink.c.x += (0.2 - 0.14 * stripe) * pale + 0.12 * collar;
      }
      marketTube(q, b, c, 0.0115, 0.002, near + 0.01, pad, mix(tint, vec3(0.93, 0.85, 0.55), 0.5 * limp), ink);
    }
  } else if (kind == 55) { // potato: leafy upright stems, starry flowers on top
    for (int i = 0; i < 4; i++) {
      float f = float(i), x = 0.13 * cos(row + f * 1.9 - turn);
      float low = smoothstep(0.3, 0.05, q.y);
      vec3 stalk = mix(mix(rgb, vec3(0.72, 0.88, 0.42), 0.6), mix(vec3(0.95, 0.92, 0.7), own, own.b > 0.5 ? 0.35 : 0.0), low); // thick and juicy, pale at the soil
      if (frLine(q, vec2(x * 0.45, 0.02), vec2(x, h * 0.8), 0.0, 0.0135, pad, 0.6 + 0.12 * low, stalk, -0.3, ink) && pad < 0.007) ink.c.y = SKIN;
    }
    // Earthed up: a low mound of crumbly soil, with the tubers in its sides
    float side_ = q.x / 0.27, heap = 0.1 * (1.0 - side_ * side_) + 0.018 * (noise(vec2(q.x * 42.0, row)) - 0.4);
    if (q.y < heap && abs(side_) < 1.0 && !pulled()) {
      float clod = noise(vec2(q.x * 60.0 + row, q.y * 90.0)), crumb = noise(vec2(q.x * 150.0, q.y * 190.0 + row));
      ink.front = 0.2; ink.c = vec4(0.24 + 0.26 * clod + 0.14 * crumb * detail(0.007, pad) + 0.22 * smoothstep(0.03, 0.0, heap - q.y), SOIL, 0.0, 0.0);
      ink.rgb = mix(vec3(0.62, 0.4, 0.36), vec3(0.78, 0.54, 0.46), clod);
    }
    for (int i = 0; i < 13; i++) {
      float f = float(i), r = fract(f * 0.618 + row * 0.37), k = f / 12.0, d = row + f * 2.4 - turn, side = cos(d), near = -sin(d);
      vec2 at = vec2(side * 0.07, h * (0.2 + 0.62 * k)), way = vec2(side, 0.42 + 0.4 * k - 0.7 * max(near, 0.0));
      float flat_ = length(way), len = 0.31 * (0.88 + 0.24 * r) * (1.0 - 0.25 * k);
      if (abs(q.x - at.x) > 0.38 || abs(q.y - at.y) > 0.36) continue;
      marketPinnate(q, at, way / flat_, len * clamp(flat_, 0.65, 1.0), 0.4 + 0.25 * r, 0.27, near, r, pad, rgb, ink);
    }
    if (dry < 0.2 && uSeason.z < 0.6) for (int i = 0; i < 2; i++) {
      float f = float(i);
      vec2 top = vec2(0.15 * cos(row * 1.7 + f * 2.6), h * (1.06 - 0.1 * f));
      frLine(q, vec2(top.x * 0.6, h * 0.75), top, 0.0, 0.005, pad, 0.55, rgb, 1.0, ink);
      for (int j = 0; j < 4; j++) {
        vec2 at = top + vec2(cos(float(j) * 1.9 + row) * 0.036, sin(float(j) * 1.9 + row) * 0.024);
        frBloom(q, at, 0.027, 1.1 + 0.05 * float(j), pad, vec3(1.0, 0.78, 0.25), ink);
      }
      if (ink.front > 1.05 && ink.c.y == PETAL && ink.rgb.b > 0.8 && fract(row * 2.3) > 0.5) ink.rgb = vec3(0.86, 0.74, 1.0);
    }
  } else if (kind == 56) { // cabbage: big loose leaves sprawling round a small tight head, with a few more cupped against it
    float red = smoothstep(0.55, 0.7, marketTone.r) * smoothstep(0.75, 0.6, marketTone.g);
    vec3 waxy = mix(rgb, vec3(0.5, 0.4, 0.66), red), pale = mix(vec3(0.86, 0.95, 0.76), vec3(0.88, 0.54, 0.78), red);
    float hem = 0.008 + 0.62 * q.x * q.x + 0.022 * abs(sin(q.x * 13.0 + row)); // the front leaves lie in a ring on the soil, so the near edge is round
    if (q.y > hem) for (int i = 0; i < 15; i++) {
      float f = float(i), r = fract(f * 0.618 + row * 0.37), seed = row + f * 2.3;
      bool outer = i < 9;
      float e = row + f * (outer ? 0.698 : 1.047) + 0.3 * r - turn, side = cos(e), near = -sin(e), toward = max(near, 0.0);
      vec3 tone = waxy * (outer ? 0.78 + 0.26 * r : 0.98 + 0.16 * r) * mix(vec3(1.0), vec3(1.06, 1.06, 0.84), step(0.7, fract(r * 7.0)));
      bool hit;
      if (outer) hit = cabbageLeaf(q, vec2(side * 0.04, 0.05 - 0.03 * toward), normalize(vec2(side * 1.15 + 0.12 * (r - 0.5), 0.62 - 0.42 * toward - 0.1 * near + 0.2 * r)), (0.35 + 0.05 * r) * (1.0 - 0.42 * toward), 0.125 + 0.025 * r, 0.42 * abs(side), seed, near * 0.6 - 0.1, pad, tone, pale, ink);
      else hit = cabbageLeaf(q, vec2(side * 0.07, 0.05 - 0.02 * near), normalize(vec2(side * 0.75, 0.9)), 0.27 - 0.11 * toward + 0.03 * r, 0.1 + 0.02 * r, -0.12 * abs(side), seed, 0.3 + near * 0.6, pad, mix(tone, pale, 0.12), pale, ink);
      if (hit) marketCover = near > 0.1;
    }
    if (q.y > hem && ink.front > -5.0) ink.c.x *= 0.5 + 0.5 * smoothstep(0.0, 0.022, q.y - hem);
  } else if (kind == 57) { // romaine: long upright leaves round a pale heart
    // A rosette in four layers: leaves fanned out behind, a ring standing up, the heart, and a few that flop over in front.
    // The heart is small and loose until it is ripe, then stands up full and bright
    bool red = rgb.r > rgb.g;
    marketCrisp = true;
    float heart = pulled() ? 1.0 : smoothstep(0.4, 0.97, ripeness(0));
    vec3 pale = red ? vec3(0.96, 0.8, 0.8) : vec3(0.86, 0.97, 0.64), young = red ? vec3(0.86, 0.5, 0.56) : vec3(0.66, 1.0, 0.4);
    for (int i = 0; i < 18; i++) {
      float f = float(i), r = fract(f * 0.618 + row * 0.37), way_ = 0.16 * sin(row * 3.0 + f * 2.0 + turn), k, len, wide, near, bend = 0.28;
      vec2 at = vec2(0.0, 0.02);
      vec3 tone;
      if (i < 5) { k = (f - 2.0) * 0.5 + way_; len = h * (0.86 + 0.14 * r - 0.2 * abs(k)); wide = 0.076; near = -0.6 + 0.05 * f; tone = rgb * (0.6 + 0.14 * r); }
      else if (i < 10) { k = (f - 7.0) * 0.4 + way_; len = h * (0.72 + 0.12 * r - 0.14 * abs(k)); wide = 0.07; near = -0.2 + 0.06 * mod(f * 2.0, 5.0); tone = rgb * (0.82 + 0.16 * r); }
      else if (i < 14) { k = (f - 11.5) * 0.2 + 0.6 * way_; len = h * mix(0.4, 0.7 - 0.1 * mod(f, 2.0), heart); wide = mix(0.034, 0.054, heart); near = 0.3 + 0.05 * mod(f * 3.0, 4.0); at.y = 0.05; bend = 0.1; tone = mix(rgb, young, 0.35 + 0.4 * heart) * (0.98 + 0.12 * r); }
      else { k = (f - 15.5) * 0.95 + way_; len = 0.19 + 0.04 * r; wide = 0.068; near = 0.62 + 0.05 * mod(f * 3.0, 4.0); at = vec2(0.04 * sin(k), 0.17); tone = rgb * (0.94 + 0.16 * r); }
      bool flop = i > 13;
      vec2 dir = flop ? normalize(vec2(sin(k) * 1.1, -0.62 * cos(k * 0.8))) : normalize(vec2(sin(k), cos(k)));
      if (!marketFrond(q, at + (flop ? vec2(0.0) : vec2(0.05 * sin(k), 0.0)), dir, len, wide, bend, 0.1, 7.0, near, pad, tone, pale, ink)) continue;
      // Glossy and blistered between the veins, and dark down inside
      float s = dot(q - at, dir) / len, blister = noise(q * 80.0 + f * 7.0);
      ink.c.x *= flop ? 0.94 : 0.62 + 0.42 * smoothstep(0.15, 0.7, s);
      ink.c.x += (0.13 * smoothstep(0.55, 0.8, blister) - 0.05 * smoothstep(0.45, 0.2, blister)) * detail(0.018, pad);
    }
  } else if (kind == 59) { // leek: a stout white shank that greens as it rises, and broad folded straps in one flat fan
    float c = cos(fract(row * 0.71) * 3.14159 - turn), broad = (c < 0.0 ? -1.0 : 1.0) * (0.55 + 0.45 * abs(c));
    for (int i = 0; i < 10; i++) {
      float f = float(i), k = f / 9.0, r = fract(f * 0.618 + row * 0.37), s_ = mod(f, 2.0) < 0.5 ? broad : -broad, near = 0.5 - 0.6 * k;
      float e = s_ * (0.42 - 0.25 * k + 0.05 * r), s = (q.x + s_ * 0.012) / e;
      if (s <= 0.0 || s >= 1.0 || near < ink.front) continue;
      float from = 0.115 + 0.016 * f, rise = h * (0.7 + 0.66 * k), droop = h * (0.62 - 0.1 * k + 0.24 * r);
      float slope = (rise - 2.0 * droop * s) / e, w = max(0.031 * (0.8 + 0.2 * smoothstep(0.0, 0.25, s)) * (1.0 - s * s * s) + 0.001, pad * 0.7) * min(sqrt(1.0 + slope * slope), 5.0);
      float t = (q.y - from - rise * s + droop * s * s) / w;
      if (abs(t) > 1.0) continue;
      ink.front = near;
      float keel = marketBump(t, 0.0, 0.1) * detail(0.02, pad), lines = cos(t * 24.0) * detail(0.006, pad), over = smoothstep(-0.1, 0.1, t); // folded along a keel, one half in the light
      ink.c = vec4((0.5 + 0.2 * mix(0.5, over, detail(0.024, pad)) + 0.06 * lines + 0.1 * r + 0.12 * s) * (1.0 - 0.45 * smoothstep(0.84, 1.0, abs(t)) * detail(0.02, pad)) - 0.16 * keel, 0.031 > pad * 1.5 ? VEIN : STROKE, 0.0, atan(slope, sign(e)) / 3.14159 + 2.0);
      ink.rgb = mix(rgb * mix(vec3(0.72, 0.84, 0.92), vec3(1.08, 1.06, 1.0), over) * (0.86 + 0.22 * r), vec3(0.95, 0.87, 0.58), smoothstep(0.88, 1.0, s) * (1.0 - k) * 0.8);
      ink.rgb = mix(ink.rgb, vec3(0.74, 0.88, 0.42), 0.85 * smoothstep(0.24, 0.02, s)); // lime where it leaves the shank
    }
    float y = q.y + 0.13, w = 0.026 + 0.008 * exp(-y * 34.0), v = q.x / w, over = outOfSoil(q, 0.026), join_ = 0.155 + 0.035 * abs(v);
    if (y > 0.0 && q.y < join_ && abs(q.x) < max(w, pad * 0.6) && over > 0.0) {
      // Sheaths wrap it in turn, meeting in a chevron up the front
      float up = smoothstep(0.02, 0.15, q.y), chev = abs(fract((q.y - 0.03 * abs(v)) * 27.0 + 0.5 * step(0.0, v)) - 0.5) * 2.0, edge = smoothstep(0.86, 1.0, chev) * up * detail(0.01, pad), lines = smoothstep(0.3, 1.0, cos(v * 17.0)) * detail(0.004, pad);
      ink.front = 0.7;
      ink.c = vec4((0.86 - 0.1 * v) * (1.0 - 0.5 * smoothstep(0.55, 1.0, abs(v))) + 0.12 * marketBump(v, -0.35, 0.2) - 0.24 * edge - 0.05 * lines * up, SKIN, 0.0, 0.5);
      ink.rgb = mix(vec3(0.97, 0.96, 0.9), mix(vec3(0.84, 0.92, 0.56), vec3(0.6, 0.8, 0.42), 0.5 * lines + 0.4 * smoothstep(0.1, 0.18, q.y)), up);
      float dirt = smoothstep(0.012, 0.0, over); ink.rgb = mix(ink.rgb, vec3(0.42, 0.29, 0.26), 0.6 * dirt); ink.c.x *= 1.0 - 0.4 * dirt;
    } else if (pulled() && y < 0.004 && y > -0.055 && abs(q.x) < 0.028 - 0.2 * y && abs(fract((q.x / (0.03 - 0.3 * y)) * 4.5 + 0.2 * sin(y * 120.0)) - 0.5) < 0.2) { ink.c = vec4(0.7, STROKE, 0.0, 0.5); ink.rgb = vec3(0.92, 0.86, 0.74); ink.front = 0.6; } // a beard of roots
  } else if (kind == 60) { // mini white pumpkin: a neat vine with small soft-lobed leaves
    vec3 vine = mix(rgb, vec3(0.86, 0.95, 0.66), 0.35);
    for (int i = 0; i < 3; i++) {
      float e = row + float(i) * 2.0944 - turn, c = cos(e) * 0.64;
      frLine(q, vec2(0.0, 0.05), vec2(c, 0.05 + 0.08 * sin(e)), 0.02, 0.007, pad, 0.52, vine, -0.9, ink);
      fieldCurl(q, vec2(c * 0.7, 0.1 + 0.06 * sin(e)), normalize(vec2(c < 0.0 ? -1.0 : 1.0, 0.9)), 0.2, 3.0, 0.018, 0.96, pad, vine, ink);
    }
    for (int i = 0; i < 12; i++) {
      float f = float(i), s = (floor(f / 3.0) + 0.7) / 4.0, r = fract(f * 0.618 + row * 0.37), e = row + mod(f, 3.0) * 2.0944 - turn + (r > 0.5 ? 0.4 : -0.4) * (1.2 - s), near = -sin(e) * s;
      vec2 foot = vec2(cos(e) * s * 0.64, 0.05 - 0.09 * near), at = foot + vec2(0.04 * (r - 0.5), h * (0.4 + 0.4 * fract(r * 7.0)) - 0.07 * near);
      fieldLine(q, foot, at, 0.006, near - 0.12, 0.46, pad, vine, ink);
      float d = e + (r - 0.5) * 2.0;
      fieldPalm(q, at, 0.115 + 0.035 * r, vec2(cos(d), sin(d)), 0.74, near, 0.78, 1.4, 0.2, pad, rgb, ink);
    }
    if (dry < 0.3) fieldStar(q, vec2(0.3 * cos(row * 3.0), h * 0.6), 0.045, 0.97, pad, ink);
  } else if (kind == 61) { // grape vine, trained along two wires that run the length of the bed
    float c = cos(1.5708 - turn), n = -sin(1.5708 - turn), span = 0.58 * (abs(c) < 0.12 ? (c < 0.0 ? -0.12 : 0.12) : c);
    float along = q.x / span, y1 = h * 0.5, y2 = h * 0.84; // along: -1 to 1 from post to post
    for (int i = 0; i < 2; i++) {
      float y = i == 0 ? y1 : y2;
      if (abs(along) < 1.0 && abs(q.y - y - 0.02) < max(0.004, pad * 0.5)) { ink.c = vec4(0.4, STROKE, 0.05, 0.0); ink.rgb = vec3(0.8, 0.78, 0.84); ink.front = -1.5; }
    }
    if (abs(q.x + span) < max(0.028, pad * 0.7) && q.y < h * 0.95) { ink.c = vec4(0.46 - 0.16 * smoothstep(0.4, 1.0, abs(q.x + span) / 0.028), WOOD, 0.05, 0.0); ink.rgb = vec3(0.74, 0.62, 0.58); ink.front = n * 0.6 - 0.2; }
    // The trunk and arms of an old vine: twisted, knotted, and hung with shaggy strips of bark
    float seen = detail(0.012, pad), x = 0.05 * sin(q.y * 4.2 + row) + 0.022 * sin(q.y * 11.0 + row * 2.0);
    float w = max(mix(0.066, 0.034, clamp(q.y / y2, 0.0, 1.0)) * (1.0 + 0.2 * sin(q.y * 15.0 + row) + 0.12 * sin(q.y * 29.0 + row * 3.0) + 0.5 * exp(-q.y * 22.0)), pad * 0.8), v = (q.x - x) / w, lie = 0.5 - 0.08 * cos(q.y * 4.2 + row);
    bool wood = abs(v) < 1.0 && q.y > -0.02 && q.y < y2;
    vec2 grain = vec2(v * 2.6 + q.y * 7.0, q.y * 8.0 + row); // the grain winds round it
    for (int i = 0; i < 2; i++) {
      float y = (i == 0 ? y1 : y2) - 0.06 * exp(-abs(along) * 8.0) + 0.016 * sin(along * 8.0 + row + float(i)), wa = max(0.025 * (1.15 - 0.62 * abs(along)) * (1.0 + 0.22 * sin(along * 19.0 + row)), pad * 0.75), o = (q.y - y) / wa;
      if (abs(along) < 0.95 && abs(o) < 1.0 && !wood) { wood = true; v = -o; lie = 0.02; grain = vec2(o * 2.2 + along * 3.0, along * 7.0 + row); }
    }
    if (wood) {
      float strip = noise(grain * vec2(2.4, 1.0)), crack = smoothstep(0.42, 0.28, noise(grain * vec2(4.2, 0.8) + 9.0)) * seen;
      ink.front = -0.1;
      ink.c = vec4((0.66 - 0.2 * v + 0.26 * (strip - 0.5) * seen) * (1.0 - 0.4 * smoothstep(0.6, 1.0, abs(v))) - 0.34 * crack, w > pad * 2.0 ? VEIN : STROKE, 0.02, lie + 1.0);
      ink.rgb = mix(mix(vec3(0.62, 0.44, 0.32), vec3(0.88, 0.74, 0.58), mix(0.5, strip, seen)), vec3(0.34, 0.22, 0.18), 0.7 * crack);
    }
    // shoots, leaves and tendrils; the leaves turn gold and drop as dry goes from 0 to 1
    vec3 shoot = mix(vec3(0.74, 0.8, 0.5), vec3(0.8, 0.58, 0.46), smoothstep(0.1, 0.6, dry)), gold = mix(rgb, vec3(0.98, 0.76, 0.32), smoothstep(0.0, 0.35, dry));
    for (int i = 0; i < 20; i++) { // the last six droop in front of the bunches
      bool low = i > 13;
      float f = float(i), r = fract(f * 0.618 + row * 0.37), r2 = fract(f * 0.755 + row * 0.61), z = (mod(f, 7.0) + 0.5 + 0.6 * (r - 0.5)) / 3.5 - 1.0, away = i % 2 == 0 ? 1.0 : -1.0;
      if (low) z = (float((i - 14) % 3) + 0.5 + 0.5 * (r - 0.5)) / 1.5 - 1.0;
      vec2 from = vec2(z * span, i < 7 || i > 16 ? y1 : y2), at = from + (low ? vec2(0.06 * (r2 - 0.5), 0.02 - 0.05 * r) : vec2(away * n * 0.16 + 0.08 * (r2 - 0.5), 0.05 + 0.25 * r * (i < 7 ? 1.0 : 0.62)));
      if (abs(q.x - at.x) > 0.24 || abs(q.y - at.y) > 0.34) continue;
      float near = away * c * 0.6 + 0.3 * (r2 - 0.5);
      near = low ? 0.9 + 0.1 * r : c < 0.0 ? near : -near;
      frLine(q, from, at, 0.0, 0.0055, pad, 0.7, shoot, near - 0.1, ink);
      if (dry < 0.3 + 0.65 * r2) {
        float d = away * 0.9 + (r - 0.5) * 2.6 - 1.5708;
        vec3 lit = mix(gold * (0.84 + 0.24 * r2), vec3(0.86, 0.96, 0.36), 0.5 * step(0.66, fract(r * 5.0)) * (1.0 - smoothstep(0.0, 0.35, dry))); // light shines through some
        fieldPalm(q, at, (low ? 0.105 : 0.135) + 0.045 * r2, vec2(cos(d), sin(d)), 0.92, near, 0.7, 0.75, 0.0, pad, mix(lit, lit * vec3(1.05, 0.72, 0.66), smoothstep(0.1, 0.5, dry) * r), ink);
        if (low && ink.front == near) marketCover = true;
      }
      if (i % 3 == 0) fieldCurl(q, at, normalize(vec2(-away * 0.8, 0.5)), 0.15, 3.5, 0.015, 0.7, pad, shoot, ink);
    }
  }
  return true;
}

// ---- Produce. k: position in units of the fruit's size; inside < 1 is part of the fruit.
// thin: one character, in the same units. Setting inside to 0.5 keeps a stalk from being shaded as fruit. ----

// Several hanging pods side by side: beans. Returns the pod hit: across it, down it, how far inside.
vec3 marketPods(vec2 k, float n, float len, float wide, float splay, float bow, float thin) {
  vec3 best = vec3(0.0, 0.0, 9.0);
  for (int i = 0; i < 4; i++) {
    float f = float(i), a = f - 0.5 * (n - 1.0);
    if (f >= n) break;
    float t = (1.1 - 0.16 * mod(f, 2.0) - k.y) / (len * (1.0 - 0.13 * mod(f + 1.0, 2.0)));
    if (t < 0.0 || t > 1.0) continue;
    float x = k.x - a * (0.16 + splay * t) - bow * (mod(f, 2.0) - 0.4) * t * t;
    float w = max(wide * smoothstep(0.0, 0.09, t) * (1.0 - 0.8 * smoothstep(0.84, 0.97, t)), thin * 0.55), in_ = abs(x) / w;
    if (in_ < best.z) best = vec3(x / w, t, in_);
  }
  return best;
}

bool marketFruit(vec2 k, int kind, float thin, float shine, vec3 green, inout float inside, inout float lum, inout vec3 rgb, inout float skin) {
  if (kind < 50) return false;
  if (kind == 50) { // heirloom tomato: a pleated, lopsided ball, tipped so its scarred top shows
    if (abs(k.x) > 1.5 || abs(k.y) > 1.8) return true;
    int slot = marketSlot(k);
    float seed = marketRow + 2.7 * float(slot);
    vec2 lit = k, face = trussFace(slot);
    k = vec2(k.x * face.y - k.y * face.x, dot(k, face)); // tipped in towards its stem
    vec2 e = vec2(k.x * (1.0 + 0.05 * sin(seed)) + 0.09 * sin(seed * 1.7) * k.y, k.y / 0.82) / 1.1;
    float a = atan(e.y, e.x + 1e-4), len = length(e);
    // the pleats: 0 in a fold, 1 on the swell between two folds, unevenly spaced
    vec2 b = e / max(1.0, len * 1.01);
    float z = sqrt(max(1.0 - dot(b, b), 0.0)), up = b.y * 0.74 + z * 0.67, deep = z * 0.74 - b.y * 0.67, lon = atan(b.x, deep + 1e-4); // the ball in three dimensions; up points at the stalk
    float fold = abs(sin(lon * 4.5 + 0.8 * sin(lon + seed * 1.3) + 0.4 * sin(lon * 3.0 + seed) + seed)), shoulder = smoothstep(-0.7, 0.6, up + 0.3 * sin(lon * 2.0 + seed * 1.9));
    float rough = 0.07 * sin(a * 2.0 + seed) + 0.07 * sin(a * 3.0 + seed * 2.3) + 0.12 * marketBump(sin(0.5 * (a - seed * 2.9)), 0.0, 0.22) + 0.2 * (sqrt(abs(sin(a * 2.5 + 0.5 * sin(a + seed) + seed * 1.1))) - 0.75) * smoothstep(-0.7, 0.6, e.y);
    inside = len / (0.97 + rough) + 0.16 * marketBump(e.x, 0.12 * sin(seed * 3.1), 0.24) * smoothstep(0.5, 0.95, e.y);
    float groove = smoothstep(0.5, 0.0, fold) * shoulder * smoothstep(0.99, 0.9, up) * detail(0.24, thin);
    float ripe = 1.0 - smoothstep(0.0, 0.03, dot(rgb - marketTone, rgb - marketTone));
    vec3 leafy = vec3(0.56, 0.66, 0.3);
    float pink = marketIs(vec3(0.933, 0.392, 0.502)), orange = marketIs(vec3(1.000, 0.604, 0.204)), dusk = marketIs(vec3(0.635, 0.337, 0.431));
    float zebra = marketIs(vec3(0.737, 0.796, 0.322)), flame = marketIs(vec3(1.000, 0.753, 0.306)), cream = marketIs(vec3(0.973, 0.925, 0.769));
    float ragged = 0.16 * sin(lon * 9.0 + seed) + 0.1 * sin(lon * 17.0 + seed * 2.0);
    if (dusk > 0.5) rgb = mix(rgb, vec3(0.66, 0.3, 0.36), 0.45 * ripe * smoothstep(0.5, -0.6, up)); // Cherokee Purple: brick below
    if (flame > 0.5) rgb = mix(rgb, mix(vec3(1.0, 0.76, 0.3), vec3(0.94, 0.3, 0.24), smoothstep(0.32, -0.42, up + 2.0 * ragged * detail(0.2, thin))), ripe); // Pineapple: red flames rise from below
    if (cream > 0.5) rgb = mix(rgb, vec3(1.0, 0.8, 0.62), 0.4 * ripe * smoothstep(0.0, -0.8, up));
    float stripe = smoothstep(-0.05, 0.4, sin(lon * 11.0 + 0.5 * sin(up * 5.0 + seed) + seed) + 0.3 * sin(up * 9.0 + lon * 3.0)) * detail(0.16, thin);
    if (zebra > 0.5) rgb = mix(rgb, mix(vec3(0.88, 0.86, 0.36), vec3(0.3, 0.56, 0.24), stripe * 0.9), ripe); // Green Zebra
    float unripe = (dusk * 0.85 + pink * 0.4 + flame * 0.25 + orange * 0.12) * smoothstep(0.42, 0.86, up + ragged * 0.6);
    rgb = mix(rgb, leafy, unripe);
    lum = 0.44 + 0.34 * shine + 0.17 * smoothstep(0.3, 1.0, fold) * shoulder * detail(0.24, thin) - 0.3 * groove - 0.1 * stripe * zebra + 0.12 * cream - 0.04 * dusk;
    rgb = mix(rgb, rgb * vec3(0.72, 0.52, 0.52), groove * (1.0 - 0.5 * zebra));
    float gleam = smoothstep(0.42, 0.1, length((lit - vec2(-0.34, 0.26)) / vec2(1.0, 0.7))) * smoothstep(0.35, 0.8, fold) + 0.5 * smoothstep(0.2, 0.05, length((lit - vec2(0.36, 0.12)) / vec2(0.7, 1.2))); // the light breaks over the ribs
    lum += 0.3 * gleam * detail(0.2, thin); rgb = mix(rgb, vec3(1.0, 0.98, 0.92), 0.6 * min(gleam, 1.0) * detail(0.2, thin));
    // corky rings round the stalk, and on some a scar running down a seam
    float cork = marketBump(up + 0.03 * sin(lon * 7.0 + seed), 0.63, 0.05) * smoothstep(-0.7, 0.2, sin(lon * 2.0 + seed * 1.3));
    float seam = marketBump(lon, 0.7 * sin(seed * 5.0), 0.11 + 0.045 * sin(up * 21.0)) * smoothstep(-0.25, 0.05, up) * smoothstep(0.95, 0.8, up) * step(0.35, fract(seed * 1.31));
    cork = max(cork, seam) * detail(0.13, thin);
    rgb = mix(rgb, vec3(0.72, 0.52, 0.34), 0.85 * cork); lum = mix(lum, 0.6 + 0.12 * sin(up * 40.0) * detail(0.12, thin), 0.7 * cork);
    rgb *= mix(vec3(1.0), vec3(1.05, 1.4, 1.1), (zebra + cream + 0.5 * flame) * smoothstep(0.62, 1.0, inside)); // the shared rim shading is made for reds
    vec2 cap = (k - vec2(0.0, 0.66)) / vec2(1.0, 0.52);
    float point = abs(fract(atan(cap.x, cap.y + 1e-4) / 6.28318 * 5.0 + 0.5 + 0.08 * sin(seed)) - 0.5) * 2.0;
    if (length(cap) < 0.74 * mix(1.0, 0.3, smoothstep(0.05, 0.75, point))) { inside = 0.5; rgb = green * vec3(0.66, 0.9, 0.52); lum = 0.8 - 0.3 * smoothstep(0.3, 0.0, length(cap)); skin = LEAFY; }
  } else if (kind == 51) { // purple pole beans: long and flat, with a beak
    vec3 p = marketPods(k, 3.0, 4.3, 0.27, 0.34, 0.5, thin);
    inside = p.z;
    lum = 0.44 + 0.34 * marketBump(p.x, -0.35, 0.35) * detail(0.24, thin) + 0.09 * cos(p.y * 44.0) * detail(0.3, thin);
    rgb = mix(rgb, vec3(0.94, 0.74, 1.0), 0.35 * marketBump(p.x, -0.35, 0.25));
    if (p.y < 0.035 && p.z < 1.0) { rgb = green; lum = 0.66; }
    if (abs(k.x) < max(0.07, thin * 0.6) && k.y > 0.9 && k.y < 1.4) { inside = 0.5; rgb = vec3(0.72, 0.5, 0.7); lum = 0.6; skin = STROKE; }
  } else if (kind == 52) { // green beans: slim, round and slightly curved
    vec3 p = marketPods(k, 4.0, 3.5, 0.19, 0.42, 0.55, thin);
    inside = p.z;
    lum = 0.66 + 0.26 * marketBump(p.x, -0.3, 0.4) * detail(0.18, thin) + 0.05 * cos(p.y * 38.0) * detail(0.24, thin);
    rgb = mix(rgb, vec3(0.94, 1.0, 0.72), 0.35 * marketBump(p.x, -0.3, 0.35));
    if (p.y < 0.05 && p.z < 1.0) { rgb = green * vec3(0.8, 0.95, 0.75); lum = 0.6; }
  } else if (kind == 53) { // sweet potato: a lumpy spindle with a stringy tail
    int slot = marketSlot(k);
    float seed = marketRow + 3.1 * float(slot), size = max(vHow.x, 0.05), tall = (vFruit[slot].y + k.y * vFruit[slot].z) / size;
    vec2 out_ = normalize(vFruit[slot].xy / size - vec2(0.0, 0.15) + vec2(1e-4, 0.0)); // it hangs from the crown, and goes down into the soil
    float s = dot(k, out_), v0 = k.y * out_.x - k.x * out_.y, t = (s + 1.6) / 3.5, u = clamp(t, 0.0, 1.0);
    float mid = 0.12 * sin(u * 5.0 + seed) * u, w = 1.9 * pow(u, 0.55) * pow(1.0 - u, 0.72) * (1.0 + 0.07 * sin(u * 16.0 + seed)), v = (v0 - mid) / max(w, 0.04);
    inside = t < 0.0 || t > 1.0 ? 9.0 : abs(v);
    if (t > 0.85 && t < 1.35) inside = min(inside, abs(v0 - mid - 0.1 * sin(t * 14.0 + seed)) / max(0.1 * (1.4 - t), thin * 0.6)); // a stringy tail
    if (t > -0.16 && t < 0.12) inside = min(inside, abs(v0) / max(0.14, thin * 0.6)); // and a woody neck
    bool pulled = pulled();
    float over = pulled ? 9.0 : (tall - 0.004 - 0.22 * (1.0 - surfaced()) - 0.022 * (noise(vec2(k.x * 5.0, seed)) - 0.5)) / 0.08;
    if (over < 0.0) inside = 9.0;
    vec3 skin_ = marketTone.r > 0.8 && marketTone.b < 0.5 ? mix(rgb, vec3(0.86, 0.34, 0.36), 0.6) : rgb; // rosy skin on the orange ones
    float seen = detail(0.12, thin), up = v * (out_.x < 0.0 ? -1.0 : 1.0), ring = smoothstep(0.8, 1.0, sin(s * 13.0 + 1.5 * sin(v * 2.0 + seed))) * smoothstep(0.55, 0.8, noise(vec2(s * 3.0, v * 2.0 + seed))) * seen;
    float gleam = marketBump(up, 0.35, 0.22) * smoothstep(0.1, 0.25, t) * smoothstep(0.85, 0.5, t), hair = smoothstep(0.8, 1.0, sin(s * 9.0 + v * 7.0 + seed)) * smoothstep(0.68, 0.78, noise(vec2(s * 6.0 + seed, v * 4.0))) * seen;
    lum = (0.72 + 0.18 * up + 0.05 * noise(vec2(s * 4.0, v * 3.0 + seed)) - 0.2 * ring) * (1.0 - 0.45 * smoothstep(0.65, 1.0, inside)) + 0.14 * gleam + 0.22 * hair;
    rgb = mix(mix(skin_, skin_ * vec3(0.62, 0.5, 0.56), 0.7 * ring), vec3(0.98, 0.84, 0.72), 0.25 * gleam + 0.6 * hair); // fine pale rootlets
    rgb = mix(vec3(0.66, 0.45, 0.32), rgb, smoothstep(0.02, 0.14, t));
    float dirt = max(smoothstep(0.25, 0.0, over - 0.1 * noise(k * 5.0)), 0.6 * smoothstep(0.78, 0.84, noise(k * 4.0 + seed)));
    rgb = mix(rgb, vec3(0.42, 0.29, 0.26), 0.7 * dirt); lum *= 1.0 - 0.45 * dirt;
  } else if (kind == 54) { // onion: papery globe, fine lines running pole to pole, dry neck
    float white_ = smoothstep(0.7, 0.8, marketTone.b), neck = 0.23 + 0.34 * exp(-max(k.y - 1.13, 0.0) * 7.0), over = aboveSoil(k, 0.55);
    vec2 e = k / vec2(1.06, k.y > 0.0 ? 1.24 : 0.94); // taller above, since you look down on it
    float bow = sqrt(max(1.0 - e.y * e.y, 0.03)), x = clamp(k.x / max(k.y > 1.08 ? neck : 0.0, bow * 1.06), -1.0, 1.0);
    inside = min(length(e) > 1.0 ? 9.0 : mix(length(e), abs(k.x) / bow / 1.06, smoothstep(-0.2, 0.2, k.y)), k.y > 1.08 && k.y < 1.85 + 0.34 * cos(k.x / neck * 3.2 + marketRow) + 0.1 * cos(k.x * 31.0) ? abs(k.x) / neck : 9.0); // the skin ends in papery points round the leaves
    if (over < 0.0) inside = 9.0;
    float lon = asin(clamp(x, -1.0, 1.0)), line_ = smoothstep(0.35, 1.0, cos(lon * 9.0 + 0.4 * sin(k.y * 3.0 + marketRow))) * detail(0.16, thin);
    lum = 0.6 + 0.26 * shine - 0.15 * line_ + 0.08 * cos(lon * 3.0);
    if (white_ > 0.5) rgb = mix(vec3(0.97, 0.97, 0.84), vec3(0.88, 0.96, 0.66), smoothstep(0.4, 1.2, k.y)); // white ones are greenish towards the neck
    rgb = mix(rgb, white_ > 0.5 ? vec3(0.62, 0.78, 0.42) : rgb * vec3(0.8, 0.62, 0.56), line_ * 0.7);
    float up = smoothstep(1.02, 1.3, k.y + 0.08 * cos(lon * 6.0 + marketRow)), sheen = marketBump(x, -0.36, 0.17) * smoothstep(0.35, 0.6, k.y) * smoothstep(1.15, 0.9, k.y), red = smoothstep(0.1, 0.2, marketTone.r - marketTone.g) * (1.0 - smoothstep(0.55, 0.5, marketTone.b));
    bool cuff = fract(marketRow * 1.7) < 0.6; // on some the old skin still wraps the neck, on others it has split away
    vec3 dry_ = !cuff ? mix(vec3(0.9, 0.98, 0.7), vec3(0.62, 0.82, 0.42), 0.7 * line_) : red > 0.5 ? vec3(0.62, 0.24, 0.42) : white_ > 0.5 ? vec3(0.95, 0.86, 0.68) : vec3(0.84, 0.46, 0.2); // copper on yellow onions, wine on red ones
    rgb = mix(rgb, dry_, up * (0.75 + 0.2 * smoothstep(1.3, 1.9, k.y))); lum -= 0.12 * up * (0.5 + 0.5 * cos(k.y * 26.0 + 2.0 * x)) * detail(0.12, thin); // a wrinkled, papery neck, torn at the top
    rgb = mix(rgb, vec3(1.0, 0.97, 0.92), 0.5 * sheen); lum += 0.24 * sheen;
    float flake = smoothstep(0.56, 0.7, noise(vec2(lon * 2.2 + marketRow, k.y * 2.6))) * (1.0 - up) * detail(0.3, thin); // loose, papery skin
    rgb = mix(rgb, mix(vec3(0.95, 0.97, 0.76), rgb, 0.35), flake * (1.0 - white_)); lum += 0.1 * flake;
    float dirt = max(smoothstep(0.2, 0.0, over - 0.1 * noise(k * 5.0)), 0.8 * smoothstep(0.64, 0.74, noise(k * 5.5 + marketRow)) * smoothstep(0.75, 0.2, over)); // crumbs cling to it
    rgb = mix(rgb, vec3(0.42, 0.3, 0.27), 0.7 * dirt); lum *= 1.0 - 0.45 * dirt;
    if (inside > 1.0 && k.y < -0.7 && k.y > -1.35 && abs(k.x) < 0.42) { // root hairs
      float hair = abs(fract(k.x * (3.2 + 0.9 * k.y) + 0.5) - 0.5);
      if (hair < 0.2 && detail(0.13, thin) > 0.4) { inside = 0.5; rgb = vec3(0.9, 0.82, 0.66); lum = 0.55; skin = STROKE; }
    }
    float ice = marketFrost(k, thin) * smoothstep(-0.1, 0.8, k.y);
    rgb = mix(rgb, vec3(0.92, 0.94, 1.0), 0.5 * ice); lum += 0.08 * ice;
  } else if (kind == 55) { // potato: smooth, uneven, with a few sunken eyes
    float seed = marketRow + 2.3 * float(marketSlot(k));
    float lie = 0.7 * sin(seed * 2.0);
    vec2 g_ = vec2(k.x * cos(lie) + k.y * sin(lie), k.y * cos(lie) - k.x * sin(lie)), e = g_ / vec2(1.22, 0.95); // no two lie the same way
    float a = atan(e.y, e.x + 1e-4);
    inside = length(e) / (1.0 + 0.06 * sin(a * 2.0 + seed) + 0.04 * sin(a * 3.0 + seed * 2.0));
    // The mound covers its foot, unevenly
    float over = pulled() ? 9.0 : k.y + 0.55 + 0.3 * sin(seed) * k.x - 0.5 * (noise(vec2(k.x * 2.6 + seed, 1.0)) - 0.4) - 0.16 * (noise(k * 7.0) - 0.5) - 1.9 * (1.0 - surfaced());
    if (over < 0.0) inside = 9.0;
    rgb = mix(rgb, vec3(0.95, 0.8, 0.5), marketTone.b < 0.53 && marketTone.g > 0.7 ? 0.5 : 0.0); // yellow ones are the colour of butter
    float gleam = smoothstep(0.5, 0.1, length((k - vec2(-0.3, 0.38)) / vec2(1.2, 0.8)));
    lum = (0.76 + 0.16 * k.y - 0.06 * k.x) * (1.0 - 0.45 * smoothstep(0.62, 1.0, inside)) + 0.12 * gleam;
    float russet = smoothstep(0.5, 0.9, noise(e * 6.0 + seed)) * detail(0.12, thin);
    rgb = mix(rgb, rgb * vec3(0.86, 0.7, 0.56), 0.35 * russet); lum -= 0.03 * russet;
    for (int i = 0; i < 4; i++) {
      float f = float(i), g = seed + f * 2.4, r = 0.28 + 0.13 * f;
      vec2 d = e - vec2(cos(g), sin(g)) * r;
      float pit = marketBump(d.x, 0.0, 0.15) * marketBump(d.y, 0.0, 0.07), brow = marketBump(d.x, 0.0, 0.17) * marketBump(d.y - 0.5 * d.x * d.x, 0.13, 0.05), seen = detail(0.16, thin);
      lum += seen * (0.16 * brow - 0.3 * pit); rgb = mix(rgb, rgb * vec3(0.6, 0.46, 0.46), seen * pit);
    }
    float dirt = max(smoothstep(0.22, 0.0, over), 0.6 * smoothstep(0.76, 0.82, noise(k * 3.4 + seed) * 0.8 + 0.2 * noise(k * 11.0)));
    rgb = mix(rgb, vec3(0.42, 0.29, 0.26), 0.75 * dirt); lum *= 1.0 - 0.5 * dirt; // soil sticks to it in clods
  } else if (kind == 56) { // cabbage: a tight ball of wrapped leaves
    if (marketCover) return true;
    skin = PETAL;
    float flip = fract(marketRow * 1.9) > 0.5 ? 1.0 : -1.0, red = smoothstep(0.55, 0.7, marketTone.r) * smoothstep(0.75, 0.6, marketTone.g);
    vec2 e = vec2(k.x * flip, k.y) / vec2(1.05, 0.96);
    float a = atan(e.y, e.x + 1e-4);
    inside = length(e) / (1.0 + 0.012 * sin(a * 5.0 + marketRow));
    // the outermost leaf wraps from the right; behind it one from the left, then the crown
    float edge1 = 0.42 - 0.62 * e.x - 0.35 * e.x * e.x + 0.035 * sin(e.x * 11.0 + marketRow) - e.y, edge2 = 0.62 + 0.5 * e.x - 0.3 * e.x * e.x + 0.03 * sin(e.x * 9.0) - e.y;
    int leaf_ = -edge1 < 0.0 ? 0 : -edge2 < 0.0 ? 1 : 2;
    float lip = leaf_ == 0 ? edge1 : leaf_ == 1 ? edge2 : 1.0, under = leaf_ == 0 ? 1.0 : leaf_ == 1 ? -edge1 : min(-edge2, -edge1);
    vec2 g = e - (leaf_ == 0 ? vec2(0.28, -1.15) : leaf_ == 1 ? vec2(-0.5, -0.9) : vec2(0.35, -0.6));
    float lean = leaf_ == 0 ? -0.12 : leaf_ == 1 ? 0.05 : -0.3, off = g.x - lean * g.y - 0.12 * g.y * g.y * (leaf_ == 1 ? -1.0 : 1.0), wide = 0.075 * (1.0 - 0.4 * g.y);
    float rib = 1.0 - smoothstep(0.5, 1.2, abs(off) / max(wide, thin * 0.5));
    float vein = smoothstep(0.72, 1.0, cos((g.y - abs(off) * 0.9 - 0.1 * off * off) * 14.0)) * smoothstep(0.02, 0.2, abs(off)) * (1.0 - 0.5 * smoothstep(0.3, 0.9, abs(off)));
    float twig = smoothstep(0.75, 1.0, cos(atan(abs(off), g.y + 0.2) * 24.0)) * smoothstep(0.25, 0.6, abs(off)) * 0.5;
    vein = max(rib, max(vein * 0.75, twig)) * detail(0.13, thin);
    float round_ = length(e - vec2(-0.28 * flip, 0.32));
    lum = 0.84 - 0.36 * smoothstep(0.35, 1.35, round_) + 0.16 * vein + (0.16 * marketBump(lip, 0.03, 0.045) - 0.3 * smoothstep(0.2, 0.0, under)) * detail(0.12, thin);
    lum *= 1.0 - 0.4 * smoothstep(0.82, 1.0, inside);
    vec3 pale = mix(vec3(0.95, 1.0, 0.84), vec3(1.0, 0.8, 0.95), red);
    rgb = mix(rgb * (leaf_ == 0 ? vec3(0.94, 1.0, 0.96) : vec3(1.0)), rgb * vec3(0.72, 0.82, 0.82), smoothstep(0.6, 1.0, inside) + 0.5 * smoothstep(0.2, 0.0, under));
    rgb = mix(rgb, pale, 0.65 * vein + 0.3 * marketBump(lip, 0.03, 0.045));
    float ice = marketFrost(k, thin) * smoothstep(-0.4, 0.7, k.y);
    rgb = mix(rgb, vec3(0.92, 0.95, 1.0), 0.6 * ice); lum += 0.1 * ice;
  } else if (kind == 57) { // romaine
    return true; // its heart is leaves too, drawn with the rest of the plant
  } else if (kind == 59) { // leek: drawn with the rest of its plant
    return true;
  } else if (kind == 60) { // mini white pumpkin: squat, deep ribs, a curly stalk
    float seed = marketRow + 1.7 * float(marketSlot(k));
    vec2 e = k / vec2(1.16, 0.74);
    float bow = sqrt(max(1.0 - e.y * e.y, 0.04)), x = clamp(e.x / bow, -1.0, 1.0), lon = asin(x), rib = abs(cos(lon * 5.5 + 0.5 * sin(seed)));
    inside = length(e) * (1.0 + 0.06 * (1.0 - rib)) + 0.2 * marketBump(e.x, 0.0, 0.3) * smoothstep(0.55, 1.0, e.y);
    float groove = smoothstep(0.6, 0.0, rib) * detail(0.24, thin) * (1.0 - 0.6 * x * x);
    lum = 0.86 - 0.42 * groove + 0.1 * shine - 0.24 * smoothstep(0.1, -0.95, e.y);
    rgb = mix(rgb, vec3(0.74, 0.62, 0.62), 0.75 * groove) * mix(vec3(1.0), vec3(1.1, 1.36, 1.2), smoothstep(0.62, 1.0, inside));
    float up = (k.y - 0.5) / 0.75, sx = k.x - 0.2 * sin(up * 3.6) * (seed - floor(seed) > 0.5 ? 1.0 : -1.0), sw = 0.14 + 0.22 * smoothstep(0.35, 0.0, up);
    if (up > 0.0 && up < 1.0 && abs(sx) < max(sw, thin * 0.6)) { inside = 0.5; rgb = mix(vec3(0.55, 0.72, 0.4), vec3(0.84, 0.7, 0.48), smoothstep(0.2, 0.9, up)); lum = 0.78 + 0.16 * cos(sx / sw * 5.0) * detail(0.12, thin); skin = WOOD; }
  } else if (kind == 61) { // a bunch of grapes, packed into a cone. Each colours in its own time: green, then pink, then its own colour under a dusty bloom.
    // The last has turned by the time the bunch can be picked, so one green or pink grape means it isn't ready
    if (marketCover || k.y > 1.7 || k.y < -1.9 || abs(k.x) > 1.5) return true;
    int slot = marketSlot(k);
    float seed = marketRow + 1.7 * float(slot), ready = vFruit[slot].w, show = detail(0.26, thin), best = -1.0, own_ = 0.0, layer = 0.0;
    vec2 at_ = vec2(0.0), step_ = vec2(0.33, 0.275);
    bool blue = marketTone.b > marketTone.r + 0.1, white_ = !blue && marketTone.g > marketTone.r;
    for (int i = 0; i < 2 && best < 0.0; i++) { // the grapes in front, then those seen between them
      vec2 g = k / step_ + (i == 0 ? vec2(0.0) : vec2(0.5, 0.5)), base = floor(g - 0.5);
      for (int j = 0; j < 4; j++) {
        vec2 cell = base + vec2(j % 2, j / 2), id = cell + 40.0 * float(i) + floor(seed * 9.0);
        vec2 jig = vec2(hash(id), hash(id + 5.0)) - 0.5, at = (cell + 0.5 + vec2(0.5 * mod(cell.y, 2.0) - 0.25, 0.0) + 0.34 * jig - (i == 0 ? vec2(0.0) : vec2(0.5, 0.5))) * step_;
        float wing = 0.2 * sin(seed * 3.0) * sign(at.x) * smoothstep(0.1, 0.8, at.y); // one shoulder is broader
        if (abs(at.x) > (0.94 + wing) * smoothstep(1.5, 0.85, at.y) * (1.0 - 0.72 * smoothstep(0.7, -1.6, at.y)) || at.y > 1.12 || at.y < -1.62) continue;
        vec2 d = (k - at) / (0.196 + 0.03 * jig.x);
        float in_ = dot(d, d), top = sqrt(max(1.0 - in_, 0.0)) + 0.6 * hash(id + 11.0);
        if (in_ < 1.0 && top > best) { best = top; at_ = d; own_ = hash(id + 3.0); layer = float(i); }
      }
    }
    if (best > 0.0) {
      float len = length(at_), turned = clamp((ready - 0.3 - 0.46 * own_ * own_) / 0.19, 0.0, 1.0), dusty = smoothstep(1.2, 0.2, length(at_ - vec2(-0.2, 0.35))) * (0.6 + 0.4 * noise(at_ * 1.7 + own_ * 40.0)), spot = smoothstep(0.32, 0.12, length(at_ - vec2(-0.32, 0.38)));
      vec3 raw = vec3(0.66, 0.82, 0.36), body = white_ ? vec3(0.76, 0.86, 0.34) : blue ? vec3(0.2, 0.25, 0.52) : vec3(0.66, 0.16, 0.32), haze = white_ ? vec3(0.95, 0.98, 0.7) : blue ? vec3(0.5, 0.66, 0.94) : vec3(0.92, 0.6, 0.72);
      if (!white_) body = mix(body, blue ? vec3(0.4, 0.22, 0.5) : vec3(0.42, 0.14, 0.34), step(0.6, fract(own_ * 7.0)));
      inside = 0.6; skin = PETAL;
      rgb = white_ ? mix(raw, body, turned) : mix(mix(raw, vec3(0.88, 0.42, 0.52), smoothstep(0.1, 0.5, turned)), body, smoothstep(0.5, 0.95, turned));
      rgb = mix(rgb, haze, (0.55 * dusty * turned + 0.2 * dusty) * show);
      lum = mix(0.66, (0.74 + 0.16 * dusty) * (1.0 - 0.62 * smoothstep(0.62, 1.0, len)) + 0.24 * spot, show) * (1.0 - 0.38 * layer);
      rgb = mix(rgb, vec3(1.0), 0.4 * spot * show);
    } else if (show < 0.6 && abs(k.x) < 0.9 * smoothstep(1.4, 0.75, k.y) * (1.0 - 0.72 * smoothstep(0.7, -1.6, k.y)) && k.y > -1.6 && k.y < 1.1) { inside = 0.7; lum = 0.45; skin = PETAL; }
    else if (frStalk(k, 0.85, 1.7, 0.1, 0.06, thin)) { inside = 0.5; rgb = vec3(0.8, 0.74, 0.42); lum = 0.7; skin = STROKE; }
  }
  return true;
}`;
