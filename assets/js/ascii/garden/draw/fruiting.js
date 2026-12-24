// Tomatoes, raspberries, blackberries, blueberries and strawberries: how each plant and its produce is drawn.
// Shared strokes and leaves come from kit.js. See crops.js for sizes, colours and where fruit hangs.
// Two crops share a shape number, so their height (crops.js "tall") tells them apart here.
// Trusses, canes and fruit stalks use the same angles as the fruit slots in crops.js: seed * 37 + step.
export default `
// Draws a line from a to b that sags by bend. Returns 1 on it.
bool frLine(vec2 q, vec2 a, vec2 b, float bend, float wide, float pad, float lum, vec3 rgb, float front, inout Ink ink) {
  if (front < ink.front || q.y < min(a.y, b.y) - pad || q.y > max(a.y, b.y) + max(bend, 0.0) * 1.2 + pad + wide) return false;
  vec2 ab = b - a;
  float s = dot(q - a, ab) / max(dot(ab, ab), 1e-5);
  if (s < 0.0 || s > 1.0) return false;
  vec2 at = a + ab * s + vec2(0.0, bend * 4.0 * s * (1.0 - s)), way = ab + vec2(0.0, bend * 4.0 * (1.0 - 2.0 * s));
  vec2 side = normalize(vec2(-way.y, way.x) + vec2(1e-5, 0.0));
  float off = abs(dot(q - at, side)) / max(wide, pad * 0.75);
  if (off > 1.0) return false;
  ink.c = vec4(lum * (1.0 - 0.6 * smoothstep(0.3, 1.0, off)),  STROKE, 0.0, atan(way.y, way.x + 1e-5) / 3.14159 + 1.0); ink.rgb = rgb; ink.front = front;
  return true;
}
bool frStar(vec2 g, float r, float points, float deep) { // sepals spreading from the stalk
  float len = length(g), a = abs(fract(atan(g.x, g.y - 1e-4) / 6.28318 * points + 0.5) - 0.5) * 2.0;
  return len < r * mix(1.0, deep, smoothstep(0.0, 0.75, a));
}
// One flat leaf blade. dir is a unit vector, form is (base roundness, tip sharpness, scale to a width of 1).
// bend curls the tip down. teeth and veins count along one side. pale 1 shows the underside.
void frBlade(vec2 q, vec2 at, vec2 dir, float len, float wide, vec3 form, float bend, float veins, float teeth, float pale, float near, float pad, vec3 rgb, float gloss, inout Ink ink) {
  vec2 d = q - at;
  float s = dot(d, dir) / len;
  if (s <= 0.0 || s >= 1.0 || near < ink.front) return;
  float v = (d.y * dir.x - d.x * dir.y + bend * s * s * len * dir.x) / wide;
  float av = abs(v);
  if (av > 1.2 + pad / wide) return;
  float w = form.z * pow(s, form.x) * pow(1.0 - s, form.y);
  if (av > w * 1.2 + pad / wide) return;
  float tooth = abs(fract((s - av * 0.12 * wide / len) * teeth) - 0.5) * 2.0;
  w *= 1.0 + 0.2 * (tooth - 0.5) * detail(0.6 * len / max(teeth, 1.0), pad) * step(0.5, teeth);
  if (av > max(w, pad * 0.55 / wide)) return;
  ink.front = near;
  float h = v / max(w, 0.05), up = dir.x < 0.0 ? -1.0 : 1.0;
  float fold = smoothstep(-0.22, 0.22, h * up); // each half of the blade catches the light differently
  float rib = detail(0.02, pad) * (1.0 - smoothstep(0.35, 1.2, av * wide / max(pad, 0.004)));
  float vein = detail(0.42 * len / max(veins, 1.0), pad) * smoothstep(0.35, 0.95, cos((s - av * wide / len * 0.62) * veins * 6.2832)) * (1.0 - rib);
  float lum = 0.36 + 0.2 * fold + 0.12 * near + 0.1 * s + 0.14 * vein * (0.4 + 0.6 * fold) + 0.3 * rib;
  lum += gloss * smoothstep(0.32, 0.0, abs(h * up - 0.48)) * smoothstep(0.08, 0.3, s) * smoothstep(0.85, 0.5, s) * detail(wide * 0.4, pad);
  float side = v < 0.0 ? -1.0 : 1.0, way = atan(dir.y, dir.x);
  bool blade = wide > pad * 1.7;
  ink.c = vec4(lum, blade && rib < 0.3 ? (gloss > 0.0 ? VEIN : LEAFY) : STROKE, 0.0, (way + (rib > 0.3 ? 0.0 : side * 0.85)) / 3.14159 + 2.0);
  vec3 tone = rgb * mix(vec3(0.8, 0.94, 0.98), vec3(1.05, 1.03, 0.94), fold);
  tone = mix(tone, vec3(0.8, 0.88, 0.8), pale * 0.75);
  ink.rgb = mix(tone, vec3(0.93, 1.0, 0.74), 0.4 * rib + 0.16 * vein);
}
// A tomato leaf: big and small lobed leaflets in turn on either side of a rib, and one at the tip.
void frTomatoLeaf(vec2 q, vec2 at, vec2 dir, float len, float bend, float near, float r, float pad, vec3 rgb, inout Ink ink) {
  vec2 d = q - at;
  float s = dot(d, dir) / len;
  if (s < 0.0 || s > 1.12 || near < ink.front) return;
  float v = (d.y * dir.x - d.x * dir.y) / len + bend * s * s * dir.x, av = abs(v), side = v < 0.0 ? -1.0 : 1.0;
  if (av > 0.42) return;
  float p = pad / len, way = atan(dir.y - 2.0 * bend * s * dir.x * dir.x, dir.x), lum = 0.0, turned = 0.0, across = 0.0, rib = 0.0;
  bool hit = false;
  float close = detail(0.07 * len, pad); // near enough to see gaps between leaflets
  if (s > 0.68) { // leaflet at the tip
    float m = (s - 0.68) / 0.44, w = 0.42 * pow(m, 0.6) * (1.0 - m) * (1.0 + 0.3 * close * cos(m * 19.0));
    if (av < max(w, p * 0.5)) { hit = true; across = v / max(w, 0.02); rib = av / p; lum = 0.06; turned = side * 0.6 * step(p, av); }
  }
  if (!hit) {
    float u = (s - av * 0.36 + 0.035 * side) / 0.25 - 0.22, i = floor(u), c = u - i - 0.5;
    if (i >= 0.0 && i < 2.5) {
      float long_ = (0.36 - 0.03 * abs(i - 1.0) - 0.035 * i) * (0.86 + 0.28 * fract(r * 7.0 + i * 0.37 + side * 0.21)), m = av / long_;
      float w = 1.02 * pow(clamp(m, 0.0, 1.0), 0.55) * max(1.0 - m, 0.0) * (1.0 + 0.32 * close * cos(m * 12.0 + 0.9 * sign(c)));
      w = mix(max(w, 0.42 * step(m, 0.75)), w, close);
      if (m < 1.0 && abs(c) < max(w, p * 1.6)) { hit = true; across = -c * side / max(w, 0.1); rib = abs(c) * 0.25 / p; turned = side * (1.22 - 0.5 * sign(c) * step(1.0, rib)); }
      else if (close > 0.5) { // tiny leaflets in the gaps
        float t = (s - av * 0.3) / 0.25 - 0.62, g = abs(fract(t) - 0.5), n = av / 0.085;
        if (t > 0.0 && t < 2.0 && n < 1.0 && g < 0.3 * sqrt(n) * (1.3 - n)) { hit = true; across = 0.2; rib = 9.0; turned = side; lum = -0.08; }
      }
    }
  }
  float stalk = 1.0 - smoothstep(0.5, 1.0, av / max(0.016, p * 0.7));
  if (!hit && (stalk <= 0.0 || s > 0.8)) return;
  ink.front = near;
  float up = dir.x < 0.0 ? -1.0 : 1.0, fold = smoothstep(-0.35, 0.35, across * up);
  float line = (1.0 - smoothstep(0.3, 1.1, rib)) * detail(0.045 * len, pad);
  lum += 0.4 + 0.2 * fold * close + 0.14 * near + 0.24 * line;
  if (stalk > 0.0 && s < 0.8) { lum = mix(lum, 0.62 + 0.1 * near, stalk); turned *= 1.0 - step(0.5, stalk); }
  ink.c = vec4(lum, close < 0.4 || line > 0.35 || stalk > 0.5 && s < 0.8 ? STROKE : LEAFY, 0.0, (way + turned) / 3.14159 + 2.0);
  ink.rgb = mix(rgb * mix(vec3(0.78, 0.92, 0.96), vec3(1.06, 1.03, 0.9), fold), vec3(0.88, 0.96, 0.66), 0.4 * max(line, stalk)) * (0.9 + 0.2 * r);
}
// The stem of a truss: out from the main stem at from, over a knee, and down to low under the weight.
void trussStem(vec2 q, vec2 from, vec2 knee, float low, float thick, float near, float pad, vec3 rgb, inout Ink ink) {
  float in_ = 0.3 * (knee.x - from.x), y = knee.y - q.y;
  bool on = frLine(q, from, vec2(knee.x - in_, knee.y), 0.016, thick, pad, 0.86, rgb, near, ink);
  if (y >= 0.0 && q.y > low && near >= ink.front) {
    float fall = exp(-y / 0.035), off = (q.x - knee.x + in_ * fall - 0.007 * sin(y * 24.0) * (1.0 - fall)) / sqrt(1.0 + pow(in_ * fall / 0.035, 2.0)) / max(thick * 0.9, pad * 0.75);
    if (abs(off) < 1.0) { ink.c = vec4(0.84 * (1.0 - 0.45 * off * off) - 0.1 * off, SKIN, 0.0, 0.5); ink.rgb = rgb; ink.front = near; on = true; }
  }
  if (on) ink.c.y = SKIN;
}
// The short stalk of one tomato, bent at a swollen knuckle, from its truss to the top of the fruit.
void trussJoin(vec2 q, vec2 from, vec2 to, float thick, float near, float pad, vec3 rgb, inout Ink ink) {
  vec2 lift = mix(from, to, 0.55) + vec2(0.0, thick * 1.6), e = (q - lift) / max(thick * 1.5, pad * 0.9);
  bool on = frLine(q, from, lift, 0.0, thick, pad, 0.84, rgb, near, ink);
  if (frLine(q, to, lift, 0.0, thick, pad, 0.84, rgb, near, ink)) on = true;
  if (on) ink.c.y = SKIN;
  if (dot(e, e) < 1.0 && near >= ink.front) { ink.c = vec4(0.7 + 0.14 * e.y, SKIN, 0.0, 0.5); ink.rgb = rgb; ink.front = near; }
}
vec3 trussTone(vec3 rgb) { return mix(rgb, vec3(0.62, 0.8, 0.36), 0.6); }
// Little cherry tomatoes further down a truss. They ripen from the top down, and each can be picked.
int frPart; // the one drawn here, counted from 1 after the six big ones, or 0
void frTruss(vec2 q, vec2 a, float near, float shown, float pad, int first, vec3 tone, inout Ink ink) {
  vec2 d = q - a;
  if (abs(d.x) > 0.075 || d.y > 0.02 || d.y < -0.37 || near < ink.front) return;
  for (int j = 0; j < 7; j++) {
    float f = float(j), side = mod(f, 2.0) < 0.5 ? 1.0 : -1.0;
    float r = max((0.0265 - 0.0013 * f) * shown, pad * 0.9), ripe = ripeness(first + j), grown = min(1.0, 0.3 + 2.5 * ripe);
    vec2 at = vec2(side * (0.036 - 0.002 * f), -0.1 - 0.035 * f), e = (d - at) / (r * grown);
    if (ripe < 0.02) continue;
    float in_ = length(e);
    if (in_ < 1.0) {
      float gleam = smoothstep(0.3, 0.12, length(e - vec2(-0.32, 0.36))) * detail(r * 0.5, pad);
      ink.c = vec4(0.5 + 0.34 * smoothstep(1.3, 0.0, length(e - vec2(-0.3, 0.35))) - 0.2 * smoothstep(0.6, 1.0, in_) + 0.25 * gleam, SKIN, 0.12 * smoothstep(0.9, 1.0, ripe), 0.5);
      ink.rgb = mix(mix(mix(vec3(0.56, 0.78, 0.38), vec3(0.95, 0.76, 0.34), smoothstep(0.35, 0.75, ripe)), own, smoothstep(0.7, 0.97, ripe)), vec3(1.0, 0.97, 0.9), 0.7 * gleam);
      ink.front = near; frPart = first + j + 1;
      if (e.y > 0.55 && abs(e.x) < 0.62 && abs(fract(e.x * 2.4) - 0.5) < 0.62 - 0.5 * abs(e.y - 0.95)) { ink.c.x = 0.6; ink.rgb = tone * 0.72; }
    }
    trussJoin(q, a + vec2(0.0, at.y + r * 1.3), a + at + vec2(-side * r * 0.1, r * grown * 0.8), 0.0032, near + 0.02, pad, tone, ink);
    if (in_ < 1.0) return;
  }
}
// Blueberries. Where cane f ends, and where it leaves the ground. The canes fan out from a narrow foot into a dome.
vec2 blueTip(float f, float row, float h, out vec2 from, out float near) {
  float d = row + f * 2.4 - turn, r = fract(f * 0.618 + row * 0.53), reach = f < 6.0 ? 0.46 + 0.1 * r : 0.2 + 0.34 * r;
  near = -sin(d);
  from = vec2(0.075 * cos(d), 0.0);
  return vec2(cos(d) * reach, h * (f < 6.0 ? 0.42 + 0.1 * f + 0.05 * r : 0.72 + 0.26 * r) - 0.1 * max(near, 0.0));
}
// Eight berries packed round a drooping stalk. They ripen one by one: pale green, then blushing, then blue under a dusty bloom.
void blueCluster(vec2 q, vec2 tip, float near, float seed, float pad, int first, vec3 tone, inout Ink ink) {
  float shown = smoothstep(-0.75, -0.3, near), front = near + 0.42; // round the back they shrink away; leaves in front still hide some
  vec2 d = q - tip;
  if (shown < 0.2 || front < ink.front || abs(d.x) > 0.095 || d.y > 0.03 || d.y < -0.18) return;
  for (int j = 0; j < 8; j++) { // the nearest first
    float f = float(j), ripe = ripeness(first + j);
    if (ripe < 0.02) continue;
    float grown = 0.5 + 0.5 * smoothstep(0.1, 0.9, ripe), r = max(0.0245 * shown * (0.9 + 0.2 * fract(seed + f * 0.618)), pad * 0.9), a = f * 2.4 + seed;
    vec2 at = (vec2(cos(a) * 0.052, sin(a) * 0.064) * sqrt((f + 0.4) / 8.0) - vec2(0.0, 0.074)) * shown, e = (d - at) / (r * grown);
    float in_ = length(e);
    if (in_ > 1.0) continue;
    float bloom = noise(e * 2.0 + f * 3.0 + seed), fine = detail(r * 0.4, pad), blue = smoothstep(0.86, 0.97, ripe);
    // The crown: a five-pointed star that looks outwards from the middle of the cluster
    vec2 face = normalize(at + vec2(0.004, 0.06)) * 0.42, c = (e - face) / vec2(1.0, 0.9);
    float hole = smoothstep(0.24, 0.12, length(c));
    vec3 raw = mix(mix(vec3(0.72, 0.86, 0.56), vec3(0.92, 0.92, 0.76), smoothstep(0.3, 0.55, ripe)), vec3(0.84, 0.46, 0.66), smoothstep(0.62, 0.86, ripe));
    vec3 skin = mix(own * vec3(0.7, 0.72, 0.9), mix(own, vec3(0.78, 0.87, 1.0), 0.5), smoothstep(0.2, 0.75, bloom));
    float lum = 0.62 + 0.26 * smoothstep(1.4, 0.1, length(e - vec2(-0.32, 0.4))) + 0.08 * bloom;
    lum *= 1.0 - 0.72 * smoothstep(0.66, 1.0, in_) - 0.18 * smoothstep(0.2, -0.9, e.y); // a dark rim keeps each berry apart
    ink.rgb = mix(raw, skin, blue);
    if (frStar(c, 0.5, 5.0, 0.45)) { ink.rgb = mix(ink.rgb, mix(mix(vec3(0.62, 0.7, 0.3), vec3(0.86, 0.4, 0.36), smoothstep(0.4, 0.8, ripe)), vec3(0.24, 0.2, 0.44), blue), (0.6 + 0.4 * hole) * fine); lum = mix(lum, 0.5 - 0.24 * hole, fine); }
    ink.c = vec4(lum, SKIN, 0.08 * blue, 0.5);
    ink.front = front; frPart = first + j + 1;
    return;
  }
  if (abs(d.x - 0.006 * sin(d.y * 40.0 + seed)) < max(0.0035, pad * 0.6) && d.y > -0.12 * shown) { ink.c = vec4(0.66, STROKE, 0.0, 0.5); ink.rgb = tone; ink.front = front; frPart = 0; }
}
// Which way the top of an heirloom faces: in towards the stem of its truss.
vec2 trussFace(int i) {
  int t = i / 4 * 4;
  return normalize(vec2(clamp((0.5 * (vFruit[t].x + vFruit[t + 1].x) - vFruit[i].x) / max(vFruit[i].z, 0.02), -1.0, 1.0) * 0.8, 0.75));
}
// Stems and stalks for the big fruit, drawn after them so that every tomato is seen to hang from its truss.
void trussStalks(vec2 q, int kind, float h, float row, float pad, vec3 rgb, float dry, int part, inout Ink ink) {
  if (kind != 1 && kind != 50) return;
  bool cherry = kind == 1 && h > 1.85, big = kind == 50;
  int each = big ? 4 : 3, trusses = kind == 1 && !cherry ? 3 : 2;
  float size = max(vHow.x, 0.05), thick = big ? 0.0105 : cherry ? 0.0052 : 0.007;
  vec3 tone = mix(trussTone(rgb) * (big ? 0.86 : 1.0), vec3(0.76, 0.64, 0.44), 0.7 * dry);
  for (int t = 0; t < trusses; t++) {
    vec4 one = vFruit[t * each], two = vFruit[t * each + 1], last = vFruit[t * each + each - 1];
    if (max(max(one.z, two.z), last.z) <= max(pad, big ? 0.04 : cherry ? 0.015 : 0.023) * size) continue; // round the back, or picked bare
    float x = 0.5 * (one.x + two.x) / size, cap = big ? 0.72 : cherry ? 0.9 : 1.3, r = max(one.z, two.z) / size;
    vec2 knee = vec2(x, one.y / size + r * cap + (big ? 0.03 : 0.035));
    if (abs(q.x) > 0.5 || q.y > knee.y + 0.12 || q.y < knee.y - 0.6) continue;
    float y = knee.y - 0.02, front = ink.front;
    vec2 from = vec2(big ? 0.04 * sin(y * 4.0 + row) : 0.035 * sin(y * 5.0 + row), y);
    ink.front = -2.0;
    if (big || cherry || part == 0) trussStem(q, from, knee, cherry ? knee.y - 0.4 : big ? last.y / size : last.y / size + last.z / size * cap + 0.012, thick, 2.0, pad, tone, ink);
    for (int j = 0; j < each; j++) {
      vec4 fr = vFruit[t * each + j];
      if (fr.z <= pad * size) continue;
      vec2 to = fr.xy / size + (big ? trussFace(t * each + j) : vec2(0.0, 1.0)) * cap * fr.z / size;
      trussJoin(q, vec2(x, to.y + (big ? 0.012 : 0.02)), to, thick * 0.8, 2.1, pad, tone, ink);
    }
    float own_ = fract(row * 0.71 + float(t) * 0.618);
    if (!cherry && own_ > 0.62 && dry < 0.6 && ink.front < 0.0) { // a leaf from the same joint hangs in front of some
      ink.front = 0.5;
      frTomatoLeaf(q, from + vec2(0.0, 0.02), normalize(vec2((x > 0.0 ? 1.0 : -1.0) * 0.9, -0.25 - 0.5 * own_)), 0.28, 0.5, 0.7, own_, pad, rgb, ink);
      if (ink.front == 0.5) ink.front = front;
    }
    if (ink.front < 0.0) ink.front = front;
  }
}
// Five white petals around a yellow eye.
void frBloom(vec2 q, vec2 at, float r, float near, float pad, vec3 eye_, inout Ink ink) {
  vec2 d = (q - at) / max(r, pad * 1.5);
  float len = length(d);
  if (len > 1.0 || near < ink.front || len > 0.8 + 0.2 * cos(atan(d.x, d.y + 1e-5) * 5.0)) return;
  float heart = 1.0 - smoothstep(0.25, 0.42, len);
  ink.c = vec4(0.95 - 0.1 * heart, PETAL, 0.0, 0.5); ink.rgb = mix(vec3(1.0, 0.97, 0.93), eye_, heart); ink.front = near;
}
float frCaneTop(float h, float f, float row) { return h * (0.86 + 0.12 * sin(row * 3.0 + f * 2.1)); }
float frCane(float m, float top) { float e = (m * 1.02 - 0.62) / 0.62; return top * (1.0 - e * e * (m < 0.608 ? 1.0 : 1.5)); }

float frRow; // the plant just drawn, for its fruit
bool fruitingPlant(vec2 q, int kind, float h, float row, float pad, vec3 rgb, float dry, inout Ink ink) {
  frRow = row;
  frPart = 0;
  if (kind == 1) { // tomato on a stake: cherries are taller and hang long trusses
    bool cherry = h > 1.85;
    if (abs(q.x - 0.06) < max(0.016, pad * 0.6) && q.y < h * 1.04) { ink.c = vec4(0.5, WOOD, 0.1, 0.0); ink.rgb = vec3(0.82, 0.68, 0.58); }
    float sway = 0.035 * sin(q.y * 5.0 + row);
    if (abs(q.x - sway) < 0.05) stem(q, sway, 0.013, h * 0.95, pad, rgb * vec3(1.05, 1.02, 0.86), 0.0, ink);
    for (int i = 0; i < 13; i++) {
      float f = float(i), r = fract(f * 0.618 + row * 0.37), k = f / 12.0, d = row + f * 2.4, side = cos(d - turn), near = -sin(d - turn);
      float y = h * (0.13 + 0.83 * k), len = (cherry ? 0.46 : 0.52) * (1.0 - 0.45 * k * k) * (0.86 + 0.24 * r);
      if (abs(q.y - y) > len * 1.1 || abs(q.x) > len * 1.15) continue;
      vec2 way = vec2(side, 0.3 - 0.75 * max(near, 0.0) + 0.6 * k);
      float flat_ = length(way);
      frTomatoLeaf(q, vec2(0.035 * sin(y * 5.0 + row), y), way / flat_, len * clamp(flat_, 0.7, 1.0), 0.5 + 0.25 * r, near, r, pad, rgb, ink);
    }
    if (dry < 0.3 && uSeason.x < 0.3) for (int i = 0; i < 3; i++) { // the first two carry the big ripe ones, in the fruit slots
      float f = float(i), d = row + 1.8 + f * 2.6, side = cos(d - turn), near = -sin(d - turn);
      float shown = smoothstep(-0.19, -0.06, near * 0.18); // fades round the back with the big ones, as in cards.js
      if (!cherry || shown < 0.2 || i == 2 && near < -0.33) continue;
      vec2 a = vec2(side * 0.18, h * (i == 2 ? 0.62 : 0.44 + 0.33 * f));
      if (i == 2) { a.y += 0.06; trussStem(q, vec2(0.035 * sin(a.y * 5.0 + row), a.y - 0.05), a + vec2(0.0, -0.03), a.y - 0.32, 0.0052, near + 2.21, pad, trussTone(rgb), ink); }
      frTruss(q, a, near + 2.2, i == 2 ? 1.0 : shown, pad, 6 + 7 * i, trussTone(rgb), ink);
    }
  } else if (kind == 9 || kind == 20) { // raspberry and blackberry: arching canes with a pale bloom, leaves in threes
    for (int i = 0; i < 6; i++) {
      float f = float(i), d = row + f * 1.35, side = cos(d - turn), near = -sin(d - turn), top = frCaneTop(h, f, row), reach = side * 0.68;
      reach = abs(reach) < 0.06 ? (reach < 0.0 ? -0.06 : 0.06) : reach;
      float k = q.x / reach;
      if (k > -0.1 && k < 1.15 && near * 0.4 - 0.3 > ink.front) {
        k = clamp(k, 0.0, 1.12);
        float m = k * 1.02 - 0.62, arc = frCane(k, top), slope = -2.0 * top * m * 1.02 / (0.62 * 0.62) * (k < 0.608 ? 1.0 : 1.5) / reach;
        float off = (q.y - arc) / sqrt(1.0 + slope * slope), wide = max(0.0075, pad * 0.8);
        if (q.y > 0.0 && abs(q.x - reach * k) < pad + 0.01 && abs(off) < wide) {
          ink.c = vec4((0.66 + 0.16 * near) * (1.0 - 0.7 * smoothstep(0.25, 1.0, abs(off) / wide)), STROKE, 0.0, atan(slope) / 3.14159 + 1.0); ink.rgb = kind == 20 ? mix(vec3(0.62, 0.7, 0.42), vec3(0.78, 0.5, 0.46), smoothstep(0.2, 1.0, k)) : mix(vec3(0.86, 0.78, 0.92), vec3(0.82, 0.55, 0.66), smoothstep(0.3, 1.0, k)); ink.front = near * 0.4 - 0.3;
        } else if (q.y > 0.0 && off < 0.0 && off > -0.03 && pad < 0.012) { // hooked thorns
          float t = fract(q.y * 9.0 + f * 0.3);
          if (t < 0.12 + off * 3.0) { ink.c = vec4(0.32, STROKE, 0.0, 0.85); ink.rgb = vec3(0.86, 0.62, 0.7); }
        }
      }
      if (dry < 0.6 && near + 0.06 > ink.front && q.y > 0.02 && abs(q.x - reach * 0.5) < 0.3 + abs(reach) * 0.5) for (int j = 0; j < 7; j++) {
        float g = float(j), m = 0.07 + 0.152 * g, r = fract(g * 0.618 + f * 0.37 + row), out_ = mod(g + f, 2.0) < 0.5 ? 1.0 : -1.0;
        vec2 at = vec2(reach * m, frCane(m, top)), way = normalize(vec2(side * 0.5 + out_ * 0.75, 0.25 - 0.5 * r - 0.2 * near));
        if (abs(q.x - at.x) > 0.3 || abs(q.y - at.y) > 0.3 || near + 0.02 * g < ink.front) continue;
        vec2 node = at + way * 0.05;
        float pale = r > 0.74 ? 1.0 : 0.0, n = near + 0.02 * g;
        frLine(q, at, node, 0.0, 0.003, pad, 0.55, vec3(0.8, 0.7, 0.76), n, ink);
        float v = (q.y - node.y) * way.x - (q.x - node.x) * way.y, s_ = v < 0.0 ? -1.0 : 1.0;
        vec2 wing = way * 0.42 + vec2(-way.y, way.x) * 0.907 * s_;
        frBlade(q, node, wing, 0.125, 0.036, vec3(0.62, 0.9, 2.65), 0.15, 6.0, 9.0, pale, n, pad, rgb * 0.94, 0.0, ink);
        frBlade(q, node + way * 0.018, way, 0.165, 0.05, vec3(0.62, 0.9, 2.65), 0.25, 7.0, 11.0, pale, n + 0.01, pad, rgb, 0.0, ink);
      }
    }
  } else if (kind == 21) { // blueberry: a broad, twiggy bush of thin canes, scarlet in autumn
    bool outside = texelFetch(uCards, ivec2(1, vId), 0).w < 0.5;
    float red = outside ? smoothstep(0.15, 0.8, uSeason.z) : 0.0, bare = outside ? uSeason.w : 0.0;
    vec3 leafy = mix(rgb, vec3(0.98, 0.3, 0.32), red), bark = mix(vec3(0.7, 0.5, 0.38), vec3(0.86, 0.42, 0.38), bare), green_ = mix(vec3(0.72, 0.8, 0.36), vec3(0.86, 0.42, 0.38), bare);
    for (int i = 0; i < 12; i++) { // each ends in a cluster of berries
      float f = float(i), r = fract(f * 0.618 + row * 0.37), near;
      vec2 from, tip = blueTip(f, row, h, from, near);
      if (abs(q.x - 0.5 * (from.x + tip.x)) > 0.5 * abs(tip.x - from.x) + 0.2 || q.y > tip.y + 0.2) continue;
      float bow = 0.07 + 0.05 * r, along = clamp((q.y - from.y) / max(tip.y - from.y, 0.1), 0.0, 1.0);
      if (frLine(q, from, tip, bow, mix(0.0095, 0.0045, along), pad, 0.56 + 0.12 * near, mix(bark, green_, smoothstep(0.45, 0.9, along)), near * 0.4 - 0.45, ink) && pad < 0.004) ink.c.y = VEIN; // woody below, green shoots above
      for (int j = 0; j < 8; j++) {
        float g = float(j), m = 0.26 + 0.105 * g, u = fract(g * 0.618 + f * 0.37 + row), out_ = mod(g, 2.0) < 0.5 ? 1.0 : -1.0;
        vec2 at = mix(from, tip, m) + vec2(0.0, bow * 4.0 * m * (1.0 - m)), twig = vec2(out_ * (0.09 + 0.07 * u) * (1.15 - 0.5 * m), 0.035 + 0.05 * u);
        vec2 off = abs(q - at - twig * 0.6);
        if (off.x > 0.2 || off.y > 0.17) continue;
        frLine(q, at, at + twig, 0.0, 0.0032, pad, 0.56, green_, near * 0.4 - 0.4, ink);
        if (bare > 0.5) { frLine(q, at + twig * 0.5, at + twig * 0.6 + vec2(0.01 * out_, 0.07), 0.0, 0.003, pad, 0.55, bark, near * 0.4 - 0.4, ink); continue; }
        for (int t = 0; t < 4; t++) { // small, stiff, pointed leaves, in turn along the twig
          float k = float(t), v = fract(u * 7.0 + k * 0.618), side = mod(k, 2.0) < 0.5 ? 1.0 : -1.0, n = 0.8 * near + 0.07 * k + 0.12 * (v - 0.5);
          if (n < ink.front) continue;
          vec2 way = normalize(twig * 7.0 + vec2(side * 0.75 * out_, side * 0.55 + 0.25 - 0.3 * v) + vec2(0.0, -0.25 * near));
          bool young = m > 0.85 && t > 1;
          float shade = 0.7 + 0.18 * smoothstep(-0.6, 0.7, near) + 0.2 * smoothstep(0.2, 1.0, q.y / h);
          vec3 tone = mix(mix(leafy, vec3(1.0, 0.56, 0.3), red * 0.5 * step(0.7, v)), vec3(0.8, 0.96, 0.46), young && outside ? 0.45 * (1.0 - red) : young ? 0.45 : 0.0);
          frBlade(q, at + twig * (0.3 + 0.24 * k), way, 0.066 + 0.022 * v, 0.0245 + 0.005 * v, vec3(0.62, 0.72, 2.5), 0.14, 4.0, 0.0, 0.35 * step(0.8, v), n, pad, tone * (0.86 + 0.26 * v) * shade, 0.2, ink);
        }
      }
    }
    if (bare < 0.5) for (int i = 0; i < 12; i++) {
      float near;
      vec2 from, tip = blueTip(float(i), row, h, from, near);
      if (outside && uSeason.x > 0.5) { // hanging white bells
        for (int j = 0; j < 5; j++) {
          vec2 e = (q - tip - vec2((mod(float(j) * 2.0, 5.0) - 2.0) * 0.021, -0.03 - 0.016 * mod(float(j), 3.0))) / max(vec2(0.0115, 0.019), pad);
          if (length(e) < 1.0 && near > -0.4) { ink.c = vec4(0.9 - 0.25 * abs(e.x), SKIN, 0.0, 0.0); ink.rgb = mix(vec3(1.0, 0.98, 0.9), vec3(1.0, 0.78, 0.78), smoothstep(0.0, 1.0, e.y)); ink.front = 1.3; }
        }
      } else if (dry < 0.5) blueCluster(q, tip, near, row + float(i) * 1.7, pad, i * 8, green_, ink);
    }
  } else if (kind == 10) { // strawberry: a low crown, leaves in threes, fruit on arching stalks
    if (abs(q.x) > 0.42) return true;
    float s0 = row / 37.0;
    for (int i = 0; i < 4; i++) { // the same places as the fruit slots
      float f = float(i), x = cos(-1.57 + (f - 1.5) * 0.75 + s0 - turn) * 0.27;
      frLine(q, vec2(0.0, 0.05), vec2(x, 0.155 + 0.035 * mod(f, 2.0)), 0.075, 0.004, pad, 0.6, vec3(0.86, 0.82, 0.56), 1.2, ink);
      if (uSeason.x > 0.4 && i < 3) frBloom(q, vec2(x * 0.8 + 0.05, h * (0.8 + 0.12 * f)), 0.026, 1.3, pad, vec3(1.0, 0.8, 0.3), ink);
    }
    for (int i = 0; i < 9; i++) {
      float f = float(i), r = fract(f * 0.618 + row * 0.37), d = row + f * 2.4, side = cos(d - turn), near = -sin(d - turn);
      vec2 at = vec2(side * (0.17 + 0.06 * r), h * (0.62 + 0.24 * r - 0.2 * near));
      frLine(q, vec2(0.0, 0.03), at, 0.02, 0.004, pad, 0.42, vec3(0.8, 0.84, 0.54), near - 0.2, ink);
      if (abs(q.x - at.x) > 0.16 || abs(q.y - at.y) > 0.15) continue;
      vec2 way = normalize(vec2(side * 0.8, 0.35 - 0.5 * near));
      float v = (q.y - at.y) * way.x - (q.x - at.x) * way.y, s_ = v < 0.0 ? -1.0 : 1.0;
      vec2 wing = way * 0.2 + vec2(-way.y, way.x) * 0.98 * s_;
      vec3 form = vec3(0.75, 0.42, 2.12);
      frBlade(q, at, wing, 0.1, 0.044, form, 0.1, 5.0, 6.0, 0.0, near, pad, rgb * 0.94, 0.0, ink);
      frBlade(q, at, way, 0.112, 0.048, form, 0.1, 5.0, 6.0, 0.0, near + 0.01, pad, rgb, 0.0, ink);
    }
  } else return false;
  return true;
}

// k: position in units of the fruit's size. inside < 1 is part of the fruit. thin: one character, in the same units.
// A stalk or sepal is drawn by setting inside to 0.5, which keeps the shared finish from darkening it.
bool frStalk(vec2 k, float from, float to, float lean, float wide, float thin) {
  float t = (k.y - from) / (to - from);
  return t > 0.0 && t < 1.0 && abs(k.x - lean * t * t) < max(wide, thin * 0.6);
}
bool fruitingFruit(vec2 k, int kind, float thin, float shine, vec3 green, inout float inside, inout float lum, inout vec3 rgb, inout float skin) {
  if (kind == 0) { // round: cherry tomato and squash
    inside = length(k);
    float gleam = smoothstep(0.26, 0.12, length((k - vec2(-0.36, 0.36)) / vec2(0.8, 1.1))), glow = smoothstep(0.3, 0.0, abs(inside - 0.82)) * smoothstep(0.1, 0.9, k.x - k.y); // a sharp light, and one thrown back from below
    lum = 0.46 + 0.42 * shine + 0.16 * glow + 0.4 * gleam * detail(0.3, thin);
    rgb = mix(mix(rgb, rgb * vec3(1.1, 1.3, 0.8), 0.4 * smoothstep(0.3, 1.0, k.y)), vec3(1.0, 0.97, 0.9), 0.8 * gleam * detail(0.3, thin));
    if (frStar((k - vec2(0.0, 0.86)) / vec2(1.0, 0.55), 0.95, 5.0, 0.2)) { inside = 0.5; rgb = green * vec3(0.62, 0.86, 0.5); lum = 0.68; }
  } else if (kind == 1) { // Roma: a long plum with square shoulders and a small point
    float w = 0.7 - 0.05 * k.y;
    vec2 e = vec2(k.x / w, (k.y + 0.06) / 1.42);
    inside = pow(pow(abs(e.x), 2.3) + pow(abs(e.y), 2.3), 0.4348) + 0.1 * smoothstep(0.55, 1.0, -e.y) * abs(e.x);
    float gleam = smoothstep(0.17, 0.0, abs(e.x + 0.42)) * smoothstep(0.62, 0.25, abs(e.y - 0.12)), glow = smoothstep(0.2, 0.0, abs(e.x - 0.74)) * smoothstep(0.8, 0.2, abs(e.y));
    lum = 0.5 + 0.34 * smoothstep(1.2, 0.1, length(e - vec2(-0.25, 0.25))) + 0.12 * glow + 0.3 * gleam * detail(0.35, thin);
    lum -= 0.1 * smoothstep(0.35, 1.0, abs(sin(e.x * 3.4 + 0.6))) * smoothstep(0.3, 0.9, e.y) * detail(0.25, thin); // faint folds at the shoulders
    rgb = mix(rgb, rgb * vec3(1.04, 1.4, 0.8), 0.6 * smoothstep(0.35, 0.95, e.y));
    rgb = mix(rgb, vec3(1.0, 0.97, 0.9), 0.7 * gleam * detail(0.35, thin));
    if (frStar((k - vec2(0.0, 1.27)) / vec2(1.0, 0.62), 0.86, 5.0, 0.17)) { inside = 0.5; rgb = green * vec3(0.66, 0.9, 0.52); lum = 0.7; }
  } else if (kind == 4) { // raspberry: one berry, a blunt cone of beads under a small cap
    vec2 e = vec2(k.x / (0.9 + 0.1 * k.y), (k.y + 0.08) / 1.06);
    skin = BERRY;
    vec2 g = vec2(e.x * 2.5, e.y * 2.6); float line_ = floor(g.y); g.x += 0.5 * mod(line_, 2.0);
    float bump = smoothstep(0.62, 0.1, length(fract(g) - vec2(0.46, 0.56))), seen = detail(0.36, thin);
    inside = length(e) + 0.05 * (0.5 - bump) * seen;
    lum = 0.46 + 0.26 * smoothstep(1.3, 0.1, length(e - vec2(-0.3, 0.35))) + seen * (0.36 * bump - 0.12);
    rgb = mix(rgb, vec3(0.97, 0.9, 1.0), 0.24 * bump * seen);
    if (frStar((k - vec2(0.0, 0.95)) / vec2(1.0, 0.5), 0.8, 5.0, 0.3)) { inside = 0.5; rgb = green; lum = 0.76; skin = LEAFY; }
    if (frStalk(k, 1.0, 2.1, 0.2, 0.1, thin)) { inside = 0.5; rgb = vec3(0.8, 0.82, 0.62); lum = 0.62; skin = STROKE; }
  } else if (kind == 20) { // blackberry: a long cone of big glossy beads, its sepals folded back
    vec2 e = vec2(k.x / (0.8 + 0.08 * k.y), (k.y + 0.2) / 1.3), g = vec2(e.x * 2.1, e.y * 2.7);
    float line_ = floor(g.y); g.x += 0.5 * mod(line_, 2.0);
    vec2 b = fract(g) - vec2(0.5, 0.5);
    float seen = detail(0.42, thin), bead = smoothstep(0.62, 0.2, length(b)), gleam = smoothstep(0.24, 0.06, length(b - vec2(-0.13, 0.17)));
    inside = length(e) + 0.1 * (0.55 - bead) * seen;
    lum = mix(0.56, 0.24 + 0.4 * bead, seen) + 0.16 * smoothstep(1.2, 0.1, length(e - vec2(-0.3, 0.3)));
    rgb = mix(rgb, vec3(0.92, 0.9, 1.0), 0.85 * gleam * seen); lum = mix(lum, 1.0, 0.8 * gleam * seen);
    if (frStar((k - vec2(0.0, 1.05)) / vec2(1.0, 0.45), 0.95, 5.0, 0.35)) { inside = 0.5; rgb = green; lum = 0.78; skin = LEAFY; }
    if (frStalk(k, 1.05, 2.1, 0.2, 0.1, thin)) { inside = 0.5; rgb = green; lum = 0.62; skin = STROKE; }
  } else if (kind == 5) { // strawberry: a wedge with sunken seeds under a leafy cap
    float t = (0.95 - k.y) / 2.15, w = 1.08 * pow(clamp(t * 6.0, 0.0, 1.0), 0.4) * sqrt(max(0.0, 1.0 - pow(clamp(t, 0.0, 1.0), 2.2)));
    inside = t < 0.0 || t > 1.0 ? 9.0 : abs(k.x) / max(w, 0.05);
    lum = 0.5 + 0.34 * shine;
    vec2 g = k * vec2(2.5, 2.1); g.x += 0.5 * mod(floor(g.y), 2.0);
    float pip = smoothstep(0.24, 0.1, length((fract(g) - 0.5) * vec2(1.4, 1.0))) * detail(0.2, thin);
    lum += 0.4 * pip; rgb = mix(rgb, vec3(1.0, 0.9, 0.6), 0.85 * pip);
    if (frStar((k - vec2(0.0, 0.92)) / vec2(1.0, 0.5), 1.12, 7.0, 0.45)) { rgb = green * vec3(0.98, 1.1, 0.86); lum = 0.76; inside = 0.5; }
    if (frStalk(k, 1.0, 1.9, 0.0, 0.08, thin)) { rgb = vec3(0.86, 0.82, 0.56); lum = 0.6; inside = 0.5; skin = STROKE; }
  } else return false;
  return true;
}`;
