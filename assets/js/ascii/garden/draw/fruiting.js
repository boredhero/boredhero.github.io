// Tomatoes, raspberries, blackberries, blueberries and strawberries: how each plant and its produce is drawn.
// Shared strokes and leaves come from kit.js. See crops.js for sizes, colours and where fruit hangs.
// Two crops share a shape number, so their height (crops.js "tall") tells them apart here.
// Trusses, canes and fruit stalks use the same angles as the fruit slots in crops.js: seed * 37 + step.
export const line = `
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
}`;

export const blade = `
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
}`;

export const tomato = `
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
// frLine with zero bend, returning just the distance in stroke widths. Values above one miss.
// Two frLine calls writing Ink inside frTruss trigger an FXC internal error on D3D11.
float trussOffset(vec2 q, vec2 a, vec2 b, float thick, float pad) {
  vec2 way = b - a;
  float s = dot(q - a, way) / max(dot(way, way), 1e-5);
  vec2 side = normalize(vec2(-way.y, way.x) + vec2(1e-5, 0.0));
  float off = abs(dot(q - (a + way * s), side)) / max(thick, pad * 0.75);
  return s < 0.0 || s > 1.0 || q.y < min(a.y, b.y) - pad || q.y > max(a.y, b.y) + pad + thick ? 2.0 : off;
}
// The short stalk of one tomato, bent at a swollen knuckle, from its truss to the top of the fruit.
void trussJoin(vec2 q, vec2 from, vec2 to, float thick, float near, float pad, vec3 rgb, inout Ink ink) {
  vec2 lift = mix(from, to, 0.55) + vec2(0.0, thick * 1.6), e = (q - lift) / max(thick * 1.5, pad * 0.9);
  if (near < ink.front) return;
  // The fruit end was painted last, so it wins where the strokes overlap.
  float fromOff = trussOffset(q, from, lift, thick, pad), toOff = trussOffset(q, to, lift, thick, pad);
  float off = toOff <= 1.0 ? toOff : fromOff;
  vec2 way = lift - (toOff <= 1.0 ? to : from);
  if (off <= 1.0) {
    ink.c = vec4(0.84 * (1.0 - 0.6 * smoothstep(0.3, 1.0, off)), SKIN, 0.0, atan(way.y, way.x + 1e-5) / 3.14159 + 1.0);
    ink.rgb = rgb; ink.front = near;
  }
  if (dot(e, e) < 1.0 && near >= ink.front) { ink.c = vec4(0.7 + 0.14 * e.y, SKIN, 0.0, 0.5); ink.rgb = rgb; ink.front = near; }
}
vec3 trussTone(vec3 rgb) { return mix(rgb, vec3(0.62, 0.8, 0.36), 0.6); }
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
}`;

export const bloom = `
// Five white petals around a yellow eye.
void frBloom(vec2 q, vec2 at, float r, float near, float pad, vec3 eye_, inout Ink ink) {
  vec2 d = (q - at) / max(r, pad * 1.5);
  float len = length(d);
  if (len > 1.0 || near < ink.front || len > 0.8 + 0.2 * cos(atan(d.x, d.y + 1e-5) * 5.0)) return;
  float heart = 1.0 - smoothstep(0.25, 0.42, len);
  ink.c = vec4(0.95 - 0.1 * heart, PETAL, 0.0, 0.5); ink.rgb = mix(vec3(1.0, 0.97, 0.93), eye_, heart); ink.front = near;
}
// k: position in units of the fruit's size. inside < 1 is part of the fruit. thin: one character, in the same units.
// A stalk or sepal is drawn by setting inside to 0.5, which keeps the shared finish from darkening it.
bool frStalk(vec2 k, float from, float to, float lean, float wide, float thin) {
  float t = (k.y - from) / (to - from);
  return t > 0.0 && t < 1.0 && abs(k.x - lean * t * t) < max(wide, thin * 0.6);
}`;

export default `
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
// A point along an arching cane, and the cane itself. frLine only follows shallow curves; this goes round in short pieces, so it
// passes exactly through caneAt however steep the arch is.
vec2 caneAt(vec2 from, vec2 to, float bend, float s) { return mix(from, to, s) + vec2(0.0, bend * 4.0 * s * (1.0 - s)); }
bool caneArc(vec2 q, vec2 from, vec2 to, float bend, float w0, float w1, float pad, float lum, vec3 rgb, float front, inout Ink ink) {
  bool on = false;
  vec2 a = from;
  for (int i = 1; i <= 7; i++) {
    float s = float(i) / 7.0;
    vec2 b = caneAt(from, to, bend, s), over = (b - a) * 0.06;
    if (frLine(q, a - over, b + over, 0.0, mix(w0, w1, s), pad, lum, rgb, front, ink)) on = true;
    a = b;
  }
  return on;
}
// Black Jewel raspberries. Four canes stand up from the crown, and three long laterals arch out from near the top of each.
void jewelCane(int i, float row, float h, out vec2 foot, out vec2 top, out float d) {
  float f = float(i), r = fract(f * 0.618 + row * 0.37);
  d = row + f * 1.75 + 0.4 * r - turn;
  foot = vec2(0.085 * cos(d), 0.0); top = vec2((0.2 + 0.08 * r) * cos(d), h * (0.7 + 0.13 * r));
}
void jewelArm(int i, int j, float row, float h, out vec2 from, out vec2 to, out float bend, out float near) {
  float g = float(j), v = fract(g * 0.618 + float(i) * 0.37 + row * 0.71), d;
  vec2 foot, top;
  jewelCane(i, row, h, foot, top, d);
  d += (g - 1.0) * 1.5 + 0.6 * (v - 0.5);
  near = -sin(d); bend = 0.09 + 0.07 * v;
  from = mix(foot, top, 1.0 - 0.17 * g);
  to = from + vec2(cos(d) * (0.44 + 0.16 * v), -0.03 - 0.16 * v - 0.12 * max(near, 0.0));
}
// The bark: brilliant maroon under a powdery lavender bloom, freckled all over, and rubbed bare in patches. Palest in winter.
// Sampled from photographs, then adjusted so that they come out right in the garden's light, which is warm.
vec3 jewelBark(vec2 q, float young, float bare, float pad) {
  float rubbed = smoothstep(0.6, 0.72, noise(vec2(q.x * 26.0 + 5.0, q.y * 7.5)) + 0.1 * noise(q * 90.0) + 0.16 * young - 0.03 * bare);
  float freckle = smoothstep(0.66, 0.78, noise(vec2(q.x * 210.0, q.y * 120.0))) * detail(0.007, pad);
  return mix(mix(vec3(0.7, 0.7, 1.0), vec3(0.6, 0.6, 1.0), bare), vec3(0.63, 0.1, 0.34), max(0.95 * rubbed, 0.6 * freckle));
}
// Five berries in a tight tuft at the end of an upright shoot, at every stage at once: salmon, red, wine, then black.
void jewelCluster(vec2 q, vec2 at, float shown, float front, float seed, float pad, int first, inout Ink ink) {
  vec2 d = q - at;
  if (shown < 0.2 || front < ink.front || abs(d.x) > 0.075 || abs(d.y) > 0.075) return;
  for (int j = 0; j < 5; j++) { // the nearest first
    float f = float(j), ripe = ripeness(first + j);
    if (ripe < 0.02) continue;
    float a = f * 1.257 + seed, grown = 0.62 + 0.38 * smoothstep(0.2, 0.9, ripe), r = max(0.0225 * shown * (0.94 + 0.12 * fract(seed + f * 0.618)), pad * 0.9);
    vec2 e = (d - vec2(cos(a), 0.86 * sin(a)) * (j == 0 ? 0.006 : 0.032) * shown) / (r * grown);
    float in_ = length(e);
    if (in_ > 1.0) continue;
    // Round, not pointed. The beads sit on a ball, with fine silver hair in the gaps between them
    float up = asin(clamp(e.y, -0.99, 0.99)), lon = asin(clamp(e.x / sqrt(max(1.0 - e.y * e.y, 0.02)), -0.99, 0.99));
    vec2 g = vec2(lon * 2.0 * cos(up * 0.5) + seed, up * 2.15 + 0.3 * f); g.x += 0.5 * mod(floor(g.y), 2.0);
    vec2 b = fract(g) - 0.5;
    float fine = detail(r * 0.42, pad), bead = 1.0 - smoothstep(0.26, 0.54, length(b)), glint = smoothstep(0.24, 0.1, length(b - vec2(-0.12, 0.15)));
    float red = smoothstep(0.42, 0.58, ripe), wine = smoothstep(0.76, 0.9, ripe), black = smoothstep(0.93, 0.97, ripe);
    vec3 skin = mix(mix(vec3(0.98, 0.66, 0.46), vec3(0.96, 0.2, 0.3), red), vec3(0.56, 0.12, 0.3), wine), gap = mix(skin * vec3(0.72, 0.5, 0.5), vec3(0.5, 0.46, 0.6), black);
    skin = mix(skin, vec3(0.1, 0.07, 0.17), black);
    float lum = 0.62 + 0.24 * smoothstep(1.4, 0.1, length(e - vec2(-0.32, 0.4)));
    lum = mix(lum, lum * (0.72 + 0.36 * bead), fine) * (1.0 - 0.6 * smoothstep(0.72, 1.0, in_));
    ink.rgb = mix(mix(skin, vec3(0.26, 0.2, 0.38), 0.35 * black), mix(gap, skin, bead), fine);
    ink.rgb = mix(ink.rgb, mix(vec3(1.0, 0.9, 0.86), vec3(0.82, 0.86, 1.0), black), mix(0.85, 0.6, black) * glint * fine);
    ink.c = vec4(max(lum, mix(0.95, 0.8, black) * glint * fine), BERRY, 0.08 * black, 0.5);
    ink.front = front; frPart = first + j + 1;
    return;
  }
  // Pale pointed sepals show behind and between them
  float s = abs(fract(atan(d.x, d.y + 1e-4) / 6.28318 * 9.0 + seed) - 0.5) * 2.0;
  if (length(d) < (0.03 + 0.03 * (1.0 - s)) * shown && ripeness(first) > 0.02) { ink.c = vec4(0.62, STROKE, 0.0, 0.5 - atan(d.x, d.y + 1e-4) / 3.14159 + 1.0); ink.rgb = vec3(0.78, 0.84, 0.6); ink.front = front; frPart = 0; }
}
// A raspberry leaf: three pleated, toothed leaflets, the middle one largest and on its own stalk. broad: its half width, as a part of its length.
void raspLeaf(vec2 q, vec2 at, vec2 way, float len, float broad, float near, float pale, float pad, vec3 rgb, inout Ink ink) {
  vec2 off = abs(q - at);
  if (max(off.x, off.y) > len * 1.75) return;
  vec2 node = at + way * len * 0.3;
  frLine(q, at, node + way * len * 0.16, 0.0, 0.003, pad, 0.6, vec3(0.8, 0.82, 0.5), near, ink);
  float v = (q.y - node.y) * way.x - (q.x - node.x) * way.y, s_ = v < 0.0 ? -1.0 : 1.0;
  vec2 wing = way * 0.36 + vec2(-way.y, way.x) * 0.933 * s_;
  frBlade(q, node, wing, len * 0.8, len * broad * 0.75, vec3(0.55, 0.85, 2.45), 0.16, 7.0, 10.0, pale, near, pad, rgb * 0.92, 0.06, ink);
  frBlade(q, node + way * len * 0.14, way, len, len * broad, vec3(0.55, 0.85, 2.45), 0.22, 8.0, 12.0, pale, near + 0.015, pad, rgb, 0.06, ink);
}
// Red raspberries. Seven straight canes come up apart from each other, like suckers, and nod a little at the top.
void redCane(int i, float row, float h, out vec2 foot, out vec2 top, out float d) {
  float f = float(i), r = fract(f * 0.618 + row * 0.53);
  d = row + f * 2.4 - turn;
  foot = vec2((0.07 + 0.2 * fract(f * 0.382 + row)) * cos(d), 0.0); top = vec2(foot.x * 1.25 + (0.05 + 0.12 * r) * cos(d + 0.7), h * (0.74 + 0.26 * r));
}
// One berry on its own long stalk, hanging point down: green, then straw, coral and red.
// Golden ones are round and plump: lime, then lemon, then apricot, each bead rimmed with pale down. c: where the stalk joins it.
bool redBerry(vec2 q, vec2 c, float size, int id, float seed, float front, float pad, inout Ink ink) {
  float ripe = ripeness(id);
  if (ripe < 0.02 || front < ink.front) return false;
  float r = max(size * (0.6 + 0.4 * smoothstep(0.2, 0.9, ripe)), pad * 0.9), lean = 0.18 * sin(seed * 3.0);
  vec2 e = (q - c) / r + vec2(0.0, 1.06);
  e.x += lean * e.y;
  bool gold = own.g > 0.6;
  if (abs(e.x) > 1.5 || abs(e.y) > 1.7) return false;
  float w = 0.94 * (1.0 + 0.13 * e.y) * sqrt(max(1.0 - pow(abs(e.y) / (e.y > 0.0 ? 1.06 : 1.24), 2.6), 0.0)); // a thimble: broad shoulders, a blunt end
  if (gold) w = 1.04 * sqrt(max(1.0 - e.y * e.y / 1.12, 0.0));
  float x = e.x / max(w, 0.05);
  // Sepals: five narrow points, folded back from the top
  vec2 cap = (e - vec2(0.0, 0.92 + 0.42 * e.x * e.x)) / vec2(1.05, 0.6); // their tips curl up
  float star = abs(fract(atan(cap.x, cap.y + 1e-4) / 6.28318 * 5.0 + 0.5 + 0.1 * sin(seed)) - 0.5) * 2.0;
  if (length(cap) < 1.05 * mix(1.0, 0.24, smoothstep(0.0, 0.6, star))) {
    ink.c = vec4(0.74 - 0.2 * step(cap.y, 0.0), SKIN, 0.0, 0.5); ink.rgb = mix(vec3(0.74, 0.86, 0.54), vec3(0.86, 0.72, 0.54), 0.4 * fract(seed * 1.7)); ink.front = front; frPart = id + 1;
    return true;
  }
  if (abs(x) > 1.0 || w < 0.02) return false;
  float lon = asin(clamp(x, -0.99, 0.99));
  vec2 g = gold ? vec2(lon * 1.9 + seed, e.y * 2.3) : vec2(lon * 2.3 + seed, e.y * 2.9); g.x += 0.5 * mod(floor(g.y), 2.0);
  vec2 b = fract(g) - 0.5;
  float fine = detail(r * 0.32, pad), bead = 1.0 - smoothstep(0.24, 0.56, length(b)), glint = smoothstep(0.26, 0.1, length(b - vec2(-0.1, 0.14))) * smoothstep(0.75, 0.2, abs(x + 0.2));
  float straw = smoothstep(0.42, 0.56, ripe), coral = smoothstep(0.66, 0.8, ripe), red = smoothstep(0.88, 0.97, ripe);
  vec3 skin = mix(mix(mix(vec3(0.7, 0.76, 0.44), vec3(0.98, 0.78, 0.46), straw), vec3(1.0, 0.44, 0.34), coral), mix(vec3(0.95, 0.14, 0.26), vec3(0.7, 0.08, 0.24), 0.7 * step(0.7, fract(seed * 2.7))), red);
  if (gold) skin = mix(mix(vec3(0.66, 0.84, 0.34), vec3(0.98, 0.9, 0.44), straw), mix(vec3(1.0, 0.82, 0.22), vec3(1.0, 0.7, 0.24), fract(seed * 2.7)), smoothstep(0.7, 0.95, ripe));
  float lum = (0.66 + 0.2 * smoothstep(0.8, -0.7, x)) * mix(1.0, 0.68 + 0.4 * bead, fine) * (1.0 - 0.5 * smoothstep(0.68, 1.0, abs(x)));
  ink.rgb = mix(mix(skin, skin * vec3(0.7, 0.42, 0.46), (1.0 - bead) * fine), vec3(1.0, 0.86, 0.86), 0.65 * glint * fine);
  if (gold) { // light shines through them, so the middle of a bead glows and its rim is pale
    float rim = smoothstep(0.3, 0.46, length(b)) * smoothstep(0.66, 0.5, length(b));
    lum = (0.8 + 0.16 * smoothstep(0.8, -0.7, x)) * mix(1.0, 0.62 + 0.42 * bead, fine) * (1.0 - 0.45 * smoothstep(0.7, 1.0, abs(x)));
    ink.rgb = mix(mix(skin * vec3(0.84, 0.56, 0.4), skin, mix(1.0, bead, fine)), vec3(1.0, 0.96, 0.8), (0.16 * rim + 0.55 * glint) * fine);
  }
  ink.c = vec4(max(lum, 0.92 * glint * fine), BERRY, 0.08 * red, 0.5);
  ink.front = front; frPart = id + 1;
  return true;
}
// Golden raspberries. Five canes, and from the upper half of each two long branches that bow right over under their fruit.
void goldCane(int i, float row, float h, out vec2 foot, out vec2 top, out float d) {
  float f = float(i), r = fract(f * 0.618 + row * 0.41);
  d = row + f * 2.4 + 0.3 * r - turn;
  foot = vec2(0.11 * cos(d), 0.0); top = vec2((0.2 + 0.1 * r) * cos(d), h * (0.74 + 0.2 * r));
}
void goldArm(int i, int j, float row, float h, out vec2 from, out vec2 to, out float bend, out float near) {
  float g = float(j), v = fract(g * 0.618 + float(i) * 0.37 + row * 0.67), d;
  vec2 foot, top;
  goldCane(i, row, h, foot, top, d);
  d += (g - 0.5) * 1.9 + 0.7 * (v - 0.5);
  near = -sin(d); bend = 0.15 + 0.05 * v;
  from = mix(foot, top, 0.98 - 0.26 * g);
  to = from + vec2(cos(d) * (0.36 + 0.14 * v), -0.26 - 0.14 * v - 0.08 * max(near, 0.0));
}
// Blackberries. Five thick canes that rise from one crown and arch right over.
void bramCane(int i, float row, float h, out vec2 foot, out vec2 tip, out float bend, out float near) {
  float f = float(i), r = fract(f * 0.618 + row * 0.47), d = row + f * 2.4 + 0.3 * r - turn;
  near = -sin(d);
  foot = vec2(0.07 * cos(d), 0.0); tip = vec2((0.46 + 0.16 * r) * cos(d), h * (0.5 + 0.2 * r) - 0.08 * max(near, 0.0));
  bend = h * (0.32 + 0.07 * r);
}
// A blackberry leaf: five separate leaflets from one hub, like a hand. The middle one is largest, on its own stalk;
// two broad ones stand beside it, and two small ones sweep back. Herringbone veins, saw teeth and a rosy stem.
void bramBlade(vec2 q, vec2 at, vec2 dir, float len, float wide, float veins, float near, float pale, float pad, vec3 rgb, vec3 rim, inout Ink ink) {
  vec3 form = vec3(0.6, 0.8, 2.6);
  float was = ink.front, edge = max(0.0035, pad * 0.9);
  frBlade(q, at - dir * edge, dir, len + 2.0 * edge, wide + edge, form, 0.1, 0.0, veins * 1.7, 0.0, near - 0.005, pad, rim, 0.0, ink); // a dark rim keeps the leaflets apart
  if (ink.front != was) ink.c.x *= 0.6;
  frBlade(q, at, dir, len, wide, form, 0.1, veins, veins * 1.7, pale, near, pad, rgb, 0.1, ink);
}
void bramLeaf(vec2 q, vec2 at, vec2 way, float len, float near, float pale, float pad, vec3 rgb, vec3 rim, inout Ink ink) {
  vec2 off = abs(q - at);
  if (max(off.x, off.y) > len * 1.75) return;
  vec2 hub = at + way * len * 0.42, across = vec2(-way.y, way.x), d = q - hub;
  float s_ = dot(d, across) < 0.0 ? -1.0 : 1.0;
  vec3 rosy = vec3(0.8, 0.52, 0.48);
  bramBlade(q, hub, across * s_ * 0.85 - way * 0.53, len * 0.56, len * 0.13, 7.0, near, pale, pad, rgb * 0.86, rim, ink);
  bramBlade(q, hub, across * s_ * 0.89 + way * 0.46, len * 0.8, len * 0.19, 9.0, near + 0.01, pale, pad, rgb * (s_ > 0.0 ? 0.94 : 1.04), rim, ink);
  bramBlade(q, hub + way * len * 0.2, way, len * 0.96, len * 0.235, 10.0, near + 0.02, pale, pad, rgb * 1.1, rim, ink);
  frLine(q, at, hub + way * len * 0.2, 0.0, 0.0032, pad, 0.72, rosy, near + 0.02, ink);
}
// One blackberry, hanging: oblong, with big round beads like black glass. c: where its stalk joins.
bool blackBerry(vec2 q, vec2 c, float size, int id, float seed, float front, float pad, inout Ink ink) {
  float ripe = ripeness(id);
  if (ripe < 0.02 || front < ink.front) return false;
  float r = max(size * (0.52 + 0.48 * smoothstep(0.2, 0.92, ripe)), pad * 0.9);
  vec2 e = (q - c) / r + vec2(0.0, 1.16);
  e.x += 0.12 * sin(seed * 3.0) * e.y;
  if (abs(e.x) > 1.4 || abs(e.y) > 1.7) return false;
  vec2 cap = (e - vec2(0.0, 1.14 - 0.3 * e.x * e.x)) / vec2(0.8, 0.46); // sepals, folded back over the shoulders
  float star = abs(fract(atan(cap.x, cap.y + 1e-4) / 6.28318 * 5.0 + 0.5) - 0.5) * 2.0;
  if (length(cap) < mix(1.0, 0.22, smoothstep(0.0, 0.6, star))) {
    ink.c = vec4(0.72 - 0.16 * step(cap.y, 0.0), SKIN, 0.0, 0.5); ink.rgb = vec3(0.72, 0.84, 0.46); ink.front = front; frPart = id + 1;
    return true;
  }
  float w = 0.92 * sqrt(max(1.0 - pow(abs(e.y) / 1.24, 2.8), 0.0)), x = e.x / max(w, 0.05);
  if (abs(x) > 1.0 || w < 0.02) return false;
  float lon = asin(clamp(x, -0.99, 0.99));
  vec2 g = vec2(lon * 1.55 + seed, e.y * 1.85 + 0.3); g.x += 0.5 * mod(floor(g.y), 2.0);
  vec2 b = fract(g) - 0.5, cell = floor(g);
  float fine = detail(r * 0.42, pad), bead = 1.0 - smoothstep(0.3, 0.6, length(b)), glint = smoothstep(0.22, 0.08, length(b - vec2(-0.12, 0.15))), low = smoothstep(0.42, 0.2, length(b - vec2(0.12, -0.16)));
  float rust = smoothstep(0.36, 0.52, ripe), red = smoothstep(0.62, 0.8, ripe), black = smoothstep(0.92, 0.97, ripe);
  if (hash(cell + floor(seed * 7.0)) > 0.93) black *= 0.25; // here and there one bead is still red
  vec3 skin = mix(mix(vec3(0.62, 0.74, 0.32), vec3(0.94, 0.46, 0.22), rust), vec3(0.92, 0.12, 0.2), red);
  skin = mix(skin, vec3(0.09, 0.08, 0.18), black);
  float lum = (0.7 + 0.18 * smoothstep(0.8, -0.7, x)) * mix(1.0, 0.5 + 0.55 * bead, fine) * (1.0 - 0.5 * smoothstep(0.72, 1.0, abs(x)));
  ink.rgb = mix(mix(skin * vec3(0.6, 0.45, 0.55), skin, mix(1.0, bead, fine)), vec3(0.3, 0.38, 0.58), 0.55 * low * black * fine); // the sky, reflected
  ink.rgb = mix(ink.rgb, mix(vec3(1.0, 0.88, 0.84), vec3(0.94, 0.97, 1.0), black), 0.9 * glint * fine);
  ink.c = vec4(max(lum, glint * fine), BERRY, 0.08 * black, 0.5);
  ink.front = front; frPart = id + 1;
  return true;
}
// One strawberry, hanging point down from c. It grows green, pales to cream, blushes, and reddens from the tip up to the shoulders.
bool strawBerry(vec2 q, vec2 c, float size, int id, float seed, float front, float pad, inout Ink ink) {
  float ripe = ripeness(id);
  if (ripe < 0.02 || front < ink.front) return false;
  float r = max(size * (0.42 + 0.58 * smoothstep(0.05, 0.75, ripe)) * (0.9 + 0.2 * fract(seed * 0.73)), pad * 0.9);
  vec2 e = (q - c) / r + vec2(0.0, 1.0);
  e.x += 0.2 * sin(seed * 3.0) * (e.y - 1.0);
  if (abs(e.x) > 1.6 || e.y > 1.7 || e.y < -1.5) return false;
  bool pine = own.g > 0.7;
  vec2 cap = (e - vec2(0.0, 0.98 - 0.16 * e.x * e.x)) / vec2(1.12, 0.52); // the leafy cap
  float star = abs(fract(atan(cap.x, cap.y + 1e-4) / 6.28318 * 8.0 + 0.5 + 0.1 * sin(seed)) - 0.5) * 2.0;
  if (length(cap) < mix(1.0, 0.42, smoothstep(0.0, 0.8, star))) {
    ink.c = vec4(0.72 - 0.22 * smoothstep(0.1, -0.5, cap.y) + 0.1 * (1.0 - star), SKIN, 0.0, 0.5); ink.rgb = mix(vec3(0.5, 0.76, 0.26), vec3(0.72, 0.88, 0.4), 1.0 - star); ink.front = front; frPart = id + 1;
    return true;
  }
  float t = (1.0 - e.y) / 2.3, w = 1.04 * pow(clamp(t * 5.0, 0.0, 1.0), 0.45) * sqrt(max(1.0 - pow(clamp(t, 0.0, 1.0), 1.9), 0.0)), x = e.x / max(w, 0.05);
  if (t < 0.0 || t > 1.0 || abs(x) > 1.0) return false;
  float here = ripe + 0.16 * (t - 0.62) * (1.0 - smoothstep(0.9, 1.0, ripe)), lon = asin(clamp(x, -0.99, 0.99));
  vec2 g = vec2(lon * 2.1 + seed, e.y * 2.7); g.x += 0.5 * mod(floor(g.y), 2.0);
  vec2 b = (fract(g) - 0.5) * vec2(1.25, 0.95);
  float fine = detail(r * 0.34, pad), pip = smoothstep(0.23, 0.12, length(b * vec2(1.3, 1.0))), pit = smoothstep(0.44, 0.24, length(b)), gleam = smoothstep(0.52, 0.2, length((e - vec2(-0.32, 0.36)) / vec2(0.8, 1.1)));
  float cream = smoothstep(0.3, 0.5, here), blush = smoothstep(0.55, 0.72, here), orange = smoothstep(0.7, 0.84, here), red = smoothstep(0.84, 0.95, here);
  vec3 skin = mix(vec3(0.66, 0.8, 0.36), vec3(0.95, 0.94, 0.72), cream);
  if (pine) skin = mix(skin, vec3(1.0, 0.9, 0.86), blush);
  else {
    skin = mix(mix(skin, vec3(1.0, 0.7, 0.6), blush), mix(vec3(1.0, 0.4, 0.2), vec3(0.93, 0.09, 0.13), red), orange);
    skin = mix(skin, vec3(1.0, 0.72, 0.56), 0.6 * smoothstep(0.16, 0.04, t) * step(0.4, fract(seed * 1.9))); // some stay pale at the shoulders
  }
  float lum = (0.72 + 0.16 * smoothstep(0.8, -0.7, x)) * (1.0 - 0.5 * smoothstep(0.66, 1.0, abs(x))) * mix(1.0, 0.94 - 0.24 * pit, fine) + 0.22 * gleam * (1.0 - 0.7 * pit * fine);
  ink.rgb = mix(skin, vec3(1.0, 0.9, 0.86), 0.45 * gleam * (1.0 - pit * fine)); // the light breaks up round the pits
  ink.rgb = mix(ink.rgb, pine ? mix(vec3(0.8, 0.84, 0.4), vec3(0.94, 0.2, 0.2), blush) : vec3(1.0, 0.84, 0.4), 0.9 * pip * fine);
  ink.c = vec4(mix(lum, 0.92, 0.8 * pip * fine), SKIN, 0.08 * red, 0.5);
  ink.front = front; frPart = id + 1;
  return true;
}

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
  } else if (kind == 20) { // blackberry
    bool outside = texelFetch(uCards, ivec2(1, vId), 0).w < 0.5;
    float bare = outside ? uSeason.w : 0.0, turned = outside ? smoothstep(0.35, 0.95, uSeason.z) : 0.0;
    vec3 leafy = mix(texelFetch(uCards, ivec2(2, vId), 0).rgb, vec3(0.72, 0.24, 0.3), 0.8 * turned), stalk = vec3(0.7, 0.86, 0.38); // burgundy in autumn
    for (int i = 0; i < 5; i++) {
      vec2 foot, tip;
      float bend, near, f = float(i);
      bramCane(i, row, h, foot, tip, bend, near);
      if (abs(q.x - 0.5 * (foot.x + tip.x)) > 0.5 * abs(tip.x - foot.x) + 0.32 || q.y > max(tip.y, 0.5 * tip.y + bend) + 0.42) continue;
      // Thick, ridged and thorny: wine red below, where it is old, and all through winter; green above
      float side = tip.x > foot.x ? 1.0 : -1.0, sun = max(clamp(0.95 - 1.5 * abs(q.x - foot.x) / max(abs(tip.x - foot.x), 0.1) - 0.2 * q.y + 0.5 * (noise(vec2(q.x * 40.0, q.y * 7.0)) - 0.5), 0.0, 0.9), 0.9 * bare);
      if (caneArc(q, foot, tip, bend, 0.0135, 0.0085, pad, 0.78 + 0.08 * near, mix(vec3(0.6, 0.76, 0.34), vec3(0.64, 0.26, 0.32), sun), 0.4 * near - 0.35, ink) && pad < 0.007) ink.c.y = VEIN;
      if (pad < 0.0065) for (int k = 0; k < 9; k++) { // stout thorns, hooked downwards
        float g = float(k), s_ = mod(g, 2.0) < 0.5 ? 1.0 : -1.0;
        vec2 e = q - caneAt(foot, tip, bend, 0.03 + 0.075 * g) - vec2(s_ * 0.0095, 0.0);
        float x = e.x * s_ / 0.017;
        if (x > 0.0 && x < 1.0 && abs(e.y + 0.009 * x * x) < max(0.0065 * (1.0 - x), pad * 0.5) && ink.front < 0.4 * near - 0.25) { ink.c = vec4(0.68, SKIN, 0.0, 0.5); ink.rgb = vec3(0.84, 0.42, 0.4); ink.front = 0.4 * near - 0.3; }
      }
      if (bare > 0.5) continue;
      for (int k = 0; k < 8; k++) {
        float g = float(k), v = fract(g * 0.618 + f * 0.31 + row), s_ = mod(g, 2.0) < 0.5 ? 1.0 : -1.0;
        float fresh = (k == 7 || v > 0.86 ? 1.0 : 0.0) * (1.0 - turned); // new leaves are lime, edged with bronze
        bramLeaf(q, caneAt(foot, tip, bend, 0.16 + 0.115 * g), normalize(vec2(side * 0.3 + s_ * 0.75, 0.5 - 0.9 * v - 0.25 * max(near, 0.0))), (0.13 + 0.035 * v) * (1.0 - 0.25 * fresh), 0.7 * near + 0.04 * g - 0.05, 0.5 * step(0.92, v), pad, mix(leafy * (0.8 + 0.3 * v) * mix(vec3(1.0), vec3(1.1, 0.92, 0.7), 0.5 * turned * v), vec3(0.72, 0.94, 0.36), 0.8 * fresh), mix(leafy * vec3(0.5, 0.55, 0.6), vec3(0.8, 0.42, 0.3), 0.9 * fresh), ink);
      }
      for (int k = 0; k < 2; k++) {
        float t = float(k), v = fract(t * 0.618 + f * 0.47 + row * 1.3), shown = smoothstep(-0.85, -0.4, near), front = near + 0.34 + 0.1 * t;
        vec2 root = caneAt(foot, tip, bend, k == 0 ? 0.66 : 0.98);
        if (shown < 0.3 || abs(q.x - root.x) > 0.15 || q.y > root.y + 0.03 || q.y < root.y - 0.4) continue;
        for (int b = 0; b < 12; b++) { // berries stand out all round the stem of a bunch, largest at the bottom
          float w = float(b), u = fract(w * 0.618 + v * 3.0), out_ = b == 0 ? 0.0 : mod(w, 3.0) < 0.5 ? 0.3 * (u - 0.5) : mod(w, 3.0) < 1.5 ? 1.0 : -1.0, down = 0.27 - 0.0215 * w;
          vec2 on = root + vec2(0.0, -down + 0.035), at = root + vec2(out_ * (0.043 + 0.016 * u) * (0.75 + 0.25 * sin(w * 0.28 + 0.6)), -down);
          if (outside && uSeason.x > 0.55) { if (b % 2 == 0) frBloom(q, at, 0.026, front, pad, vec3(0.86, 0.9, 0.56), ink); continue; }
          bool hit = blackBerry(q, at, 0.03 * shown * (1.04 - 0.012 * w), (i * 2 + k) * 12 + b, row + f * 2.3 + t * 1.7 + w * 0.7, front + 0.03 + 0.03 * (1.0 - abs(out_)) - 0.001 * w, pad, ink);
          if (!hit && frLine(q, at, on, 0.0, 0.003, pad, 0.76, stalk, front, ink)) frPart = 0;
        }
        if (frLine(q, root + vec2(0.0, -0.25), root, 0.0, 0.0044, pad, 0.8, stalk, front - 0.01, ink)) frPart = 0;
      }
    }
  } else if (kind == 24) { // golden raspberry
    bool outside = texelFetch(uCards, ivec2(1, vId), 0).w < 0.5;
    float bare = outside ? uSeason.w : 0.0, turned = outside ? smoothstep(0.35, 0.95, uSeason.z) : 0.0;
    vec3 leafy = mix(texelFetch(uCards, ivec2(2, vId), 0).rgb, vec3(0.98, 0.88, 0.34), 0.85 * turned), fresh = mix(vec3(0.66, 0.84, 0.38), vec3(0.84, 0.64, 0.38), bare);
    for (int i = 0; i < 5; i++) {
      vec2 foot, top;
      float d, f = float(i);
      goldCane(i, row, h, foot, top, d);
      float n = -sin(d);
      if (abs(q.x - 0.5 * (foot.x + top.x)) < 0.5 * abs(top.x - foot.x) + 0.36 && q.y < top.y + 0.28) {
        // Chestnut below, smooth and green above, with a prickle here and there
        vec3 bark = mix(mix(vec3(0.62, 0.36, 0.22), vec3(0.8, 0.56, 0.34), smoothstep(0.45, 0.7, noise(vec2(q.x * 90.0, q.y * 11.0)))), fresh, smoothstep(0.3, 0.6, q.y / top.y));
        if (frLine(q, foot, top, 0.014, 0.0105, pad, 0.8 + 0.08 * n, bark, 0.35 * n - 0.4, ink) && pad < 0.0065) ink.c.y = SKIN;
        if (pad < 0.0055) for (int k = 0; k < 7; k++) {
          float g = float(k), side = mod(g * 3.0 + f, 2.0) < 0.5 ? 1.0 : -1.0;
          vec2 e = q - mix(foot, top, (g + 0.5) / 7.0) - vec2(side * 0.008, 0.004);
          float x = e.x * side / 0.012;
          if (x > 0.0 && x < 1.0 && abs(e.y - 0.004 * x) < max(0.0035 * (1.0 - x), pad * 0.5) && ink.front < 0.35 * n - 0.3) { ink.c = vec4(0.7, SKIN, 0.0, 0.5); ink.rgb = vec3(0.86, 0.72, 0.42); ink.front = 0.35 * n - 0.4; }
        }
        if (bare < 0.5) for (int k = 0; k < 5; k++) { // big, dark, crinkled leaves
          float g = float(k), v = fract(g * 0.618 + f * 0.31 + row), side = mod(g + f, 2.0) < 0.5 ? 1.0 : -1.0, m = 0.24 + 0.19 * g;
          raspLeaf(q, mix(foot, top, m), normalize(vec2(side * (0.75 + 0.3 * v), 0.45 - 0.85 * v - 0.25 * max(n, 0.0) + 0.4 * step(0.95, m))), 0.135 + 0.035 * v, 0.44, 0.6 * n - 0.1 + 0.05 * g, 0.75 * step(0.84, fract(v * 5.0)), pad, leafy * (0.8 + 0.26 * v), ink);
        }
      }
      for (int j = 0; j < 2; j++) {
        vec2 from, to;
        float bend, near, g = float(j);
        goldArm(i, j, row, h, from, to, bend, near);
        if (abs(q.x - 0.5 * (from.x + to.x)) > 0.5 * abs(to.x - from.x) + 0.24 || q.y > from.y + bend + 0.2 || q.y < to.y - 0.24) continue;
        float shown = smoothstep(-0.85, -0.4, near), front = near + 0.32, side = to.x > from.x ? 1.0 : -1.0;
        if (caneArc(q, from, to, bend, 0.0064, 0.0042, pad, 0.78 + 0.08 * near, fresh, 0.4 * near - 0.25, ink) && pad < 0.0036) ink.c.y = SKIN;
        if (bare > 0.5) continue;
        for (int k = 0; k < 4; k++) {
          float t = float(k), v = fract(t * 0.618 + g * 0.29 + f * 0.43 + row), s_ = mod(t, 2.0) < 0.5 ? 1.0 : -1.0;
          raspLeaf(q, caneAt(from, to, bend, 0.16 + 0.25 * t), normalize(vec2(side * 0.45 + s_ * 0.6, 0.35 - 0.9 * v - 0.2 * max(near, 0.0))), 0.1 + 0.03 * v, 0.44, 0.75 * near + 0.05 * t, 0.75 * step(0.84, fract(v * 5.0)), pad, leafy * (0.86 + 0.28 * v), ink);
        }
        for (int k = 0; k < 3; k++) { // three groups of four, the last at the very tip
          float t = float(k), v = fract(t * 0.618 + f * 0.47 + g * 0.31 + row * 1.3);
          vec2 root = caneAt(from, to, bend, 0.42 + 0.29 * t);
          if (shown < 0.3 || abs(q.x - root.x) > 0.11 || q.y > root.y + 0.03 || q.y < root.y - 0.17) continue;
          for (int b = 0; b < 4; b++) {
            float w = float(b), u = fract(w * 0.618 + v * 3.0);
            vec2 at = root + vec2((w < 0.5 ? -0.012 : w < 1.5 ? 0.036 : w < 2.5 ? -0.05 : 0.014) * side + 0.01 * (u - 0.5), w < 0.5 ? -0.032 : w < 1.5 ? -0.044 : w < 2.5 ? -0.058 : -0.082);
            if (outside && uSeason.x > 0.55) { frBloom(q, at, 0.015, front, pad, vec3(0.86, 0.9, 0.56), ink); continue; }
            bool hit = redBerry(q, at, 0.0245 * shown, ((i * 2 + j) * 3 + k) * 4 + b, row + f * 2.3 + g * 1.7 + t * 0.9 + w, front + 0.03 + 0.004 * w, pad, ink);
            if (!hit && frLine(q, at, root, 0.006, 0.0028, pad, 0.76, vec3(0.68, 0.86, 0.4), front, ink)) frPart = 0;
          }
        }
      }
    }
  } else if (kind == 23) { // red raspberry
    bool outside = texelFetch(uCards, ivec2(1, vId), 0).w < 0.5;
    float bare = outside ? uSeason.w : 0.0, turned = outside ? smoothstep(0.35, 0.95, uSeason.z) : 0.0;
    vec3 leafy = mix(texelFetch(uCards, ivec2(2, vId), 0).rgb, vec3(0.96, 0.84, 0.36), 0.75 * turned);
    for (int i = 0; i < 7; i++) {
      vec2 foot, top;
      float d, f = float(i);
      redCane(i, row, h, foot, top, d);
      if (abs(q.x - 0.5 * (foot.x + top.x)) > 0.5 * abs(top.x - foot.x) + 0.34 || q.y > top.y + 0.24) continue;
      float n = -sin(d), young = clamp(q.y / top.y, 0.0, 1.0);
      // Cinnamon bark, peeling in strips, and bristles all the way up
      vec2 ab = top - foot;
      float s = clamp(dot(q - foot, ab) / dot(ab, ab), 0.0, 1.0), off = (q.x - foot.x) * ab.y / length(ab) - (q.y - foot.y) * ab.x / length(ab), wide = mix(0.0098, 0.0048, s), front = 0.35 * n - 0.4;
      if (front >= ink.front && q.y > 0.0 && q.y < top.y) {
        float peel = noise(vec2(off * 420.0 + f * 9.0, q.y * 14.0)), w = max(wide, pad * 0.75);
        vec3 bark = mix(mix(vec3(0.74, 0.4, 0.24), vec3(0.94, 0.66, 0.42), smoothstep(0.5, 0.75, peel)), vec3(0.72, 0.72, 0.34), 0.75 * smoothstep(0.55, 0.95, young) * (1.0 - bare));
        if (abs(off) < w) { ink.c = vec4((0.78 + 0.1 * n - 0.16 * off / w) * (1.0 - 0.45 * smoothstep(0.5, 1.0, abs(off) / w)), wide > pad * 1.3 ? VEIN : STROKE, 0.0, 0.5); ink.rgb = bark; ink.front = front; }
        else if (abs(off) < wide + 0.0075 && pad < 0.0055 && fract(q.y * 62.0 + (off > 0.0 ? 0.5 : 0.0) + abs(off) * 30.0) < 0.34) { ink.c = vec4(0.66, STROKE, 0.0, off > 0.0 ? 0.12 : 0.88); ink.rgb = vec3(0.94, 0.66, 0.44); ink.front = front - 0.02; }
      }
      if (bare > 0.5) continue;
      for (int k = 0; k < 6; k++) {
        float g = float(k), v = fract(g * 0.618 + f * 0.31 + row), side = mod(g + f, 2.0) < 0.5 ? 1.0 : -1.0, m = 0.22 + 0.155 * g, shade = 0.72 + 0.16 * smoothstep(-0.6, 0.7, n) + 0.18 * smoothstep(0.2, 1.0, q.y / h);
        raspLeaf(q, mix(foot, top, m), normalize(vec2(side * (0.75 + 0.3 * v), 0.5 - 0.9 * v - 0.25 * max(n, 0.0) + 0.3 * step(0.95, m))), 0.115 + 0.035 * v, 0.33, 0.75 * n + 0.05 * g, 0.65 * step(0.86, fract(v * 5.0)), pad, leafy * (0.84 + 0.26 * v) * shade, ink);
      }
      for (int k = 0; k < 4; k++) { // nodding sprays, all up the top half
        float g = float(k), v = fract(g * 0.618 + f * 0.47 + row * 1.3), side = mod(g + f, 2.0) < 0.5 ? -1.0 : 1.0, shown = smoothstep(-0.85, -0.4, n), front2 = n + 0.3 + 0.12 * v;
        vec2 root = mix(foot, top, 0.5 + 0.165 * g), tip = root + vec2(side * (0.12 + 0.06 * v), 0.005 + 0.03 * v);
        if (shown < 0.3 || abs(q.x - 0.5 * (root.x + tip.x)) > 0.15 || q.y > tip.y + 0.09 || q.y < root.y - 0.15) continue;
        vec3 stalk = mix(vec3(0.72, 0.86, 0.42), vec3(0.86, 0.5, 0.4), 0.5 * v);
        for (int b = 0; b < 4; b++) {
          float t = float(b), u = fract(t * 0.618 + v * 3.0), along = 1.0 - 0.24 * t;
          vec2 from = mix(root, tip, along) + vec2(0.0, 0.045 * 4.0 * along * (1.0 - along)), to = from + vec2(side * (0.014 - 0.012 * t) + 0.012 * (u - 0.5), -0.02 - 0.058 * u - 0.004 * t);
          if (outside && uSeason.x > 0.55) { frBloom(q, to, 0.015, front2, pad, vec3(0.86, 0.9, 0.56), ink); continue; }
          bool hit = redBerry(q, to, 0.0225 * shown, ((i * 4 + k) * 4) + b, row + f * 2.3 + g * 1.7 + t, front2 + 0.03 - 0.004 * t, pad, ink);
          if (!hit && frLine(q, to, from, 0.0, 0.0028, pad, 0.74, stalk, front2 - 0.01, ink)) frPart = 0;
        }
        if (frLine(q, root, tip, 0.045, 0.0036, pad, 0.74, stalk, front2 - 0.02, ink)) frPart = 0;
      }
    }
  } else if (kind == 22) { // Black Jewel raspberry
    bool outside = texelFetch(uCards, ivec2(1, vId), 0).w < 0.5;
    float bare = outside ? uSeason.w : 0.0, turned = outside ? smoothstep(0.35, 0.95, uSeason.z) : 0.0;
    vec3 leafy = mix(texelFetch(uCards, ivec2(2, vId), 0).rgb, vec3(0.94, 0.72, 0.3), 0.8 * turned); // golden bronze in autumn
    for (int i = 0; i < 4; i++) {
      vec2 foot, top;
      float d, f = float(i), n;
      jewelCane(i, row, h, foot, top, d);
      n = -sin(d);
      if (abs(q.x - 0.5 * (foot.x + top.x)) < 0.5 * abs(top.x - foot.x) + 0.2 && q.y < top.y + 0.25) {
        if (frLine(q, foot, top, 0.012, 0.0125, pad, 0.86 + 0.08 * n + 0.3 * bare, jewelBark(q, 0.0, bare, pad), 0.35 * n - 0.4, ink) && pad < 0.0075 + 0.012 * bare) ink.c.y = SKIN; // bare, they shine out from far off
        if (pad < 0.0065) for (int k = 0; k < 6; k++) { // a few hooked thorns
          float g = float(k), side = mod(g + f, 2.0) < 0.5 ? 1.0 : -1.0;
          vec2 e = q - mix(foot, top, (g + 0.4) / 6.0) - vec2(side * 0.009, 0.0);
          float x = e.x * side / 0.015;
          if (x > 0.0 && x < 1.0 && abs(e.y + 0.006 * x * x) < max(0.005 * (1.0 - x), pad * 0.5) && ink.front < 0.35 * n - 0.3) { ink.c = vec4(0.6, SKIN, 0.0, 0.5); ink.rgb = vec3(0.78, 0.26, 0.36); ink.front = 0.35 * n - 0.4; }
        }
        if (bare < 0.5) for (int k = 0; k < 4; k++) {
          float g = float(k), v = fract(g * 0.618 + f * 0.31 + row), side = mod(g + f, 2.0) < 0.5 ? 1.0 : -1.0;
          raspLeaf(q, mix(foot, top, 0.2 + 0.19 * g), normalize(vec2(side * (0.7 + 0.3 * v), 0.35 - 0.5 * v - 0.2 * n)), 0.115 + 0.025 * v, 0.4, 0.5 * n - 0.15 + 0.05 * g, 0.6 * step(0.92, v), pad, leafy * (0.74 + 0.2 * v), ink);
        }
      }
      for (int j = 0; j < 3; j++) {
        vec2 from, to;
        float bend, near, g = float(j);
        jewelArm(i, j, row, h, from, to, bend, near);
        if (abs(q.x - 0.5 * (from.x + to.x)) > 0.5 * abs(to.x - from.x) + 0.26 || q.y > max(from.y, to.y) + bend + 0.26 || q.y < min(from.y, to.y) - 0.26) continue;
        if (caneArc(q, from, to, bend, 0.0078, 0.005, pad, 0.8 + 0.1 * near + 0.3 * bare, jewelBark(q, 0.8, bare, pad), 0.4 * near - 0.3, ink) && pad < 0.0045 + 0.007 * bare) ink.c.y = SKIN;
        if (bare < 0.5) for (int k = 0; k < 5; k++) {
          float t = float(k), v = fract(t * 0.618 + g * 0.29 + f * 0.43 + row), side = mod(t, 2.0) < 0.5 ? 1.0 : -1.0, shade = 0.76 + 0.16 * smoothstep(-0.6, 0.7, near) + 0.16 * smoothstep(0.4, 1.0, q.y / h);
          raspLeaf(q, caneAt(from, to, bend, 0.14 + 0.2 * t), normalize(vec2(sign(to.x - from.x + 1e-4) * 0.5 + side * 0.55, 0.45 - 0.95 * v - 0.25 * max(near, 0.0))), 0.1 + 0.03 * v, 0.4, 0.75 * near + 0.05 * t, 0.6 * step(0.92, v), pad, leafy * (0.86 + 0.24 * v) * shade, ink);
        }
        if (bare < 0.5) for (int k = 0; k < 2; k++) { // two fruiting shoots stand up from each
          vec2 root = caneAt(from, to, bend, k == 0 ? 0.52 : 0.98), at = root + vec2(0.012 * sign(to.x - from.x + 1e-4), k == 0 ? 0.085 : 0.055);
          float shown = smoothstep(-0.8, -0.35, near), front = near + (k == 0 ? 0.36 : 0.5);
          if (abs(q.x - at.x) > 0.1 || abs(q.y - at.y) > 0.13) continue;
          if (shown > 0.3) frLine(q, root, at, 0.0, 0.0042, pad, 0.7, vec3(0.74, 0.84, 0.46), front - 0.02, ink);
          if (outside && uSeason.x > 0.55) frBloom(q, at, 0.02, front, pad, vec3(0.86, 0.9, 0.56), ink);
          else jewelCluster(q, at, shown, front, row + f * 1.9 + g * 2.3 + float(k) * 1.1, pad, ((i * 3 + j) * 2 + k) * 5, ink);
        }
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
  } else if (kind == 10) { // strawberry: a low crown under a mound of leaves in threes, with sprays of fruit lying out round it
    if (abs(q.x) > 0.56) return true;
    bool outside = texelFetch(uCards, ivec2(1, vId), 0).w < 0.5;
    float turned = outside ? smoothstep(0.35, 0.95, uSeason.z) : 0.0;
    vec3 stalk = vec3(0.7, 0.82, 0.36);
    if (fract(row * 1.7) > 0.5 && dry < 0.5) frLine(q, vec2(0.0, 0.03), vec2(0.5 * cos(row - turn), 0.02), 0.05, 0.0034, pad, 0.72, vec3(0.86, 0.36, 0.3), -0.3, ink); // a red runner
    for (int i = 0; i < 12; i++) {
      float f = float(i), r = fract(f * 0.618 + row * 0.37), d = row + f * 2.4 - turn, side = cos(d), near = -sin(d), inner = i > 7 ? 0.5 : 1.0;
      vec2 at = vec2(side * (0.2 + 0.07 * r) * inner, h * (0.56 + 0.26 * r - 0.2 * near * inner + 0.24 * (1.0 - inner)));
      if (frLine(q, vec2(0.012 * side, 0.02), at, 0.03, 0.0042, pad, 0.66, mix(stalk, vec3(0.84, 0.5, 0.4), 0.4 * r), near - 0.3, ink) && pad < 0.0026) ink.c.y = SKIN;
      if (abs(q.x - at.x) > 0.2 || abs(q.y - at.y) > 0.18) continue;
      vec2 way = normalize(vec2(side * 0.85 + 0.1, 0.3 - 0.55 * near));
      float v = (q.y - at.y) * way.x - (q.x - at.x) * way.y, s_ = v < 0.0 ? -1.0 : 1.0;
      vec2 wing = way * 0.24 + vec2(-way.y, way.x) * 0.97 * s_;
      vec3 form = vec3(0.7, 0.42, 2.1), tone = mix(rgb * (0.76 + 0.36 * r) * (0.86 + 0.2 * near), vec3(0.9, 0.3, 0.2), turned * step(0.45, r)); // some go scarlet in autumn
      frBlade(q, at, wing, 0.118, 0.056, form, 0.12, 6.0, 7.0, 0.0, near, pad, tone * 0.9, 0.1, ink);
      frBlade(q, at, way, 0.13, 0.06, form, 0.14, 6.0, 7.0, 0.0, near + 0.02, pad, tone, 0.1, ink);
    }
    if (dry < 0.5) for (int i = 0; i < 7; i++) {
      float f = float(i), r = fract(f * 0.618 + row * 0.53), d = row + 0.4 + f * 0.898 - turn, side = cos(d), near = -sin(d), front = near + 0.25 + 0.2 * r;
      vec2 from = vec2(0.01 * side, 0.05), tip = vec2(side * (0.27 + 0.1 * r), 0.13 + 0.03 * r - 0.05 * near);
      if (near < -0.75) continue;
      if (outside && uSeason.x > 0.4) { vec2 up = vec2(side * 0.22, h * (0.8 + 0.3 * r) - 0.05 * near); frLine(q, from, up, 0.02, 0.003, pad, 0.7, stalk, near, ink); frBloom(q, up, 0.027, near + 0.5, pad, vec3(1.0, 0.8, 0.3), ink); }
      if (abs(q.x - 0.5 * tip.x) > 0.5 * abs(tip.x) + 0.09 || q.y > 0.26) continue;
      bool any_ = false;
      for (int b = 0; b < 3; b++) {
        float w = float(b), u = fract(w * 0.618 + r * 3.0), along = 1.0 - 0.27 * w;
        vec2 on = caneAt(from, tip, 0.06, along), at = on + vec2((b == 1 ? -0.03 : 0.012) * sign(side + 1e-3), -0.012 - 0.03 * u);
        if (strawBerry(q, at, 0.041, i * 3 + b, row + f * 2.3 + w, front + 0.02 * (2.0 - w), pad, ink)) { any_ = true; break; }
        if (ripeness(i * 3 + b) > 0.02 && frLine(q, at, on, 0.004, 0.0028, pad, 0.74, stalk, front, ink)) frPart = 0;
      }
      if (!any_ && ripeness(i * 3) > 0.02 && caneArc(q, from, tip, 0.06, 0.0038, 0.003, pad, 0.76, stalk, front - 0.02, ink)) frPart = 0;
    }
  } else return false;
  return true;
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
  } else return false;
  return true;
}`;
