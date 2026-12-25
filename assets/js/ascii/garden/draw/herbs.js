// Basil, rosemary, thyme, oregano, mint, sage, parsley, chives, dill and lavender: how each plant and its
// pickable sprig is drawn. Shared strokes and leaves come from kit.js.
export default `
// One piece of a plant. edge < 1 is inside it, tilt is the stroke's angle from the way the stem runs.
float herbsRow; // the plant just drawn, so its sprigs match it
struct Herb { float edge; float lum; float tilt; vec3 rgb; bool blade; };

// Where q falls on a stem from a point along the vector way, bowed upwards by arch.
// Gives x: 0 at the base to 1 at the tip, y: metres to its left, z: its slope against that vector there.
vec3 herbsOn(vec2 q, vec2 from, vec2 way, float arch) {
  float len = max(length(way), 0.02);
  vec2 u = way / len, d = q - from;
  float s = dot(d, u) / len, bow = arch * u.x * 4.0, slope = bow * (1.0 - 2.0 * clamp(s, 0.0, 1.0)) / len;
  return vec3(s, (u.x * d.y - u.y * d.x - bow * s * (1.0 - s)) / sqrt(1.0 + slope * slope), slope);
}
// The angle of the stem there. Only worked out once something is hit, as this is the slow part.
float herbsWay(vec2 way, vec3 l) { return atan(way.y, way.x + 1e-4) + atan(l.z); }
float herbsBlob(vec2 d, vec2 r, float pad) { return length(d / max(r, vec2(pad * 0.7))); }

// A shoot of oregano, with leaves in opposite pairs, each pair at right angles to the last.
// x: metres left of the stem, v: metres down from its tip.
Herb herbsShoot(float x, float v, float bloom, float r, float pad, vec3 rgb) {
  // gap between pairs, leaf length, half its width, how steeply it rises; droop towards the leaf's tip
  vec4 it = vec4(0.031, 0.046, 0.0175, 0.3);
  float droop = 0.15;
  Herb o = Herb(9.0, 0.4, 0.0, rgb, false);
  float e = abs(x), side = x < 0.0 ? -1.0 : 1.0;
  if (bloom > 0.05 && v < 0.06) { // flowers
    float b; vec3 tone;
    { // small heads at the ends of short branches
      float c = herbsBlob(vec2(e - 0.03, v + 0.012 - 0.012 * side), vec2(0.0125, 0.0105), pad), arm = abs(v - 0.022 + e * 0.9) / max(0.002, pad * 0.5);
      b = min(min(herbsBlob(vec2(e, v + 0.036), vec2(0.0145, 0.0125), pad), herbsBlob(vec2(e - 0.013, v + 0.018), vec2(0.01, 0.009), pad)), c);
      if (b > 1.0 && (arm < 1.0 && e < 0.028 || e < max(0.002, pad * 0.5) && v < 0.0 && v > -0.03)) { o.edge = 0.5; o.lum = 0.5; o.tilt = side * 0.8; o.rgb = vec3(0.78, 0.56, 0.52); return o; }
      tone = mix(vec3(1.0, 0.84, 0.92), vec3(0.8, 0.46, 0.66), smoothstep(0.4, 1.0, b));
    }
    if (b < 1.0) { o.edge = b; o.lum = (0.9 - 0.25 * b * b) * (0.5 + 0.5 * bloom); o.tilt = side * 0.9 * b; o.rgb = tone; return o; }
  }
  if (v < -0.09) return o;
  float span = it.x * 2.0, near = v / span, n = floor(near), old = min((n + 0.5) / 2.5, 1.0);
  // The pair facing you: a short, foreshortened leaf across the stem
  float len = it.y * mix(0.55, 1.0, old), w = it.z * mix(0.65, 1.0, old), s = 0.0, t, p;
  bool facing = false;
  p = v - (n + 0.5) * span;
  float tall = min(len * 0.34, span * 0.48);
  s = p / tall * 0.5 + 0.5;
  if (v > 0.0 && s > 0.0 && s < 1.0) {
    float u = 1.0 - s, ww = max(w * sqrt(max(4.0 * u * (1.0 - u), 0.0)), pad * 0.55);
    t = x / ww;
    if (abs(t) < 1.0) { facing = true; s = u; w = ww; }
  }
  float slant = sqrt(1.0 + it.w * it.w);
  if (!facing) { // the pair to either side
    float at = e / it.y * slant, a = (v + e * (it.w - droop * at)) / span + 0.5;
    n = floor(a); old = min(n / 2.5, 1.0);
    if (n < 0.0) return o;
    len = it.y * mix(0.45, 1.0, old) * (0.86 + 0.28 * hash(vec2(n * 2.0 + side, r)));
    s = e / len * slant;
    p = -(fract(a) - 0.5) * span / slant;
    w = max(it.z * mix(0.6, 1.0, old) * pow(max(4.0 * s * (1.0 - s), 0.0), 0.6), pad * 0.55);
    t = p / w;
    if (s > 1.0 || abs(t) > 1.0) {
      o.edge = s > 1.0 ? 9.0 : abs(t);
      float wood = max(0.0022, pad * 0.5);
      if (e < wood && v > 0.0) { o.edge = e / wood; o.lum = 0.55; o.rgb = vec3(0.8, 0.6, 0.5); }
      return o;
    }
  }
  float m = abs(t);
  o.edge = m; o.blade = it.z > pad * 2.2;
  o.tilt = facing ? 0.0 : side * atan(1.0, it.w - 2.0 * droop * s);
  o.lum = 0.46 + (facing ? 0.12 : 0.0) + 0.1 * t * (facing ? side : 1.0) + 0.16 * (1.0 - old);
  o.lum += 0.3 * (1.0 - smoothstep(0.08, 0.3, m)) * (1.0 - 0.6 * s) * detail(w * 0.5, pad); // midrib
  o.lum *= 1.0 - 0.6 * smoothstep(0.7, 1.0, m) * detail(w * 0.45, pad);
  o.lum *= 0.62 + 0.38 * smoothstep(0.0, 0.3, s);
  return o;
}

// ---- Basil (3), mint (72) and sage (73): leaves drawn one by one, so near ones cover far ones. ----
float herbsAngle; // the stroke of the sprig just drawn
bool herbsGap; // between its leaves: you can still pick it there
bool herbsPurple() { return own.b > own.g; } // basil
float herbsSage() { return fract(herbsRow * 2.17); } // some sage is purple, and some has cream edges

// One leaf from d = 0 along dir. deep: 0 inside the plant to 1 at its tips.
void herbsBlade(vec2 d, vec2 dir, float len, float wide, int kind, float bend, float near, float deep, float pad, vec3 rgb, inout Ink ink) {
  float s = dot(d, dir) / len;
  if (s <= 0.0 || s >= 1.0 || near < ink.front) return;
  float v = (d.y * dir.x - d.x * dir.y) / wide + bend * s * s, av = abs(v), w;
  if (kind == 3) w = 2.49 * pow(s, 0.55) * pow(1.0 - s, 0.8);
  else if (kind == 72) w = 2.49 * pow(s, 0.5) * pow(1.0 - s, 0.9) * (1.0 - 0.2 * fract(s * 8.0) * detail(len * 0.12, pad)); // toothed like a saw
  else { float u = (s - 0.12) / 0.88; w = u < 0.0 ? 0.14 : max(1.91 * pow(u, 0.4) * pow(1.0 - u, 0.55), 0.14); } // on a short stalk
  if (av > max(w, pad * 0.55 / wide)) return;
  float h = av / max(w, 0.05), side = v < 0.0 ? -1.0 : 1.0, up = dir.x < 0.0 ? -side : side, body = smoothstep(1.0, 0.75, h);
  float rib = (1.0 - smoothstep(0.4, 1.2, av * wide / max(pad * 0.75, 0.0022))) * detail(wide * 0.3, pad) * smoothstep(1.0, 0.75, s);
  float wave = cos((s - av * wide / len * (kind == 73 ? 0.5 : 0.8)) * (kind == 72 ? 44.0 : 31.4)), fine = detail(len * (kind == 72 ? 0.07 : 0.1), pad);
  float lum = 0.4 + 0.13 * up * smoothstep(0.0, 0.3, h) + 0.1 * s + 0.2 * rib;
  vec3 tone = rgb * mix(vec3(0.74, 0.9, 0.95), vec3(1.05, 1.03, 0.92), 0.5 + 0.5 * up);
  if (kind == 3) { // cupped and glossy: each half bulges up into the light
    float gloss = exp(-pow((h - 0.46) / 0.24, 2.0)) * smoothstep(0.08, 0.4, s) * smoothstep(1.0, 0.7, s);
    lum += gloss * (0.24 + 0.14 * up) - 0.1 * smoothstep(0.2, 1.0, wave) * fine * body;
    tone = mix(tone, herbsPurple() ? vec3(0.95, 0.62, 0.86) : vec3(0.9, 1.0, 0.62), (herbsPurple() ? 0.22 : 0.4) * gloss);
  } else if (kind == 72) { // creased along every vein
    lum += (0.13 * wave - 0.03) * fine * body * (1.0 - rib);
  } else { // sage: felted and pebbled, with a pale rim
    lum += 0.22 * (noise(vec2(s * len, av * wide) * 260.0 + near * 9.0) - 0.45) * detail(0.01, pad) + 0.06;
    float rim = smoothstep(0.55, 0.85, h), cream = step(0.7, herbsSage());
    tone = mix(tone, vec3(0.93, 0.97, 0.88), 0.3 * rim * (1.0 - cream));
    tone = mix(tone, vec3(0.96, 0.95, 0.6), cream * smoothstep(0.35, 0.65, h));
    lum += (0.1 + 0.08 * cream) * rim;
  }
  lum *= mix(0.42, 1.36, deep) * mix(0.72, 1.0, smoothstep(0.0, 0.25, s));
  lum *= 1.0 - 0.85 * smoothstep(1.0 - max(0.16, 1.9 * pad / (wide * max(w, 0.4))), 1.0, h) * detail(wide, pad); // a dark edge keeps it off the next
  ink.front = near;
  ink.c = vec4(lum, wide > pad * 2.4 ? LEAFY : STROKE, 0.0, (atan(dir.y, dir.x) + side * (kind == 73 ? 0.35 : 0.75)) / 3.14159 + 2.0);
  ink.rgb = mix(tone * mix(0.8, 1.0, deep), kind == 3 && herbsPurple() ? vec3(0.95, 0.6, 0.85) : vec3(0.92, 1.0, 0.76), 0.42 * rib);
  if (av * wide < max(0.0036, pad * 0.45) && s > 0.06 && s < 0.88 && wide > pad * 2.8) { // the pale midrib, as one clean line
    ink.c = vec4(mix(0.42, 0.86, deep), STROKE, 0.0, (atan(dir.y, dir.x) - 0.7 * bend * s * wide / len) / 3.14159 + 2.0);
    ink.rgb = mix(rgb, kind == 73 ? vec3(0.94, 0.98, 0.9) : vec3(0.92, 0.98, 0.72), 0.62);
  }
}
// The top of one shoot: pairs of leaves, each at right angles to the last. d is from its tip, u the way it grows, a the way its first pair faces.
void herbsTop(vec2 d, vec2 u, int kind, float a, int pairs, float r, float near, float high, float pad, vec3 rgb, inout Ink ink) {
  // gap between pairs, leaf length, half its width, how steeply it rises
  vec4 it = kind == 3 ? vec4(0.075, 0.155, 0.053, 0.0) : kind == 72 ? vec4(0.066, 0.13, 0.038, 0.12) : vec4(0.045, 0.175, 0.029, 0.5);
  float reach = it.y * 1.25;
  if (dot(d, u) > reach || dot(d, u) < -it.x * float(pairs) - reach || abs(d.x * u.y - d.y * u.x) > reach) return;
  for (int j = 0; j < pairs; j++) {
    float f = float(j), old = min(f * 0.5 + 0.12 * r, 1.0);
    vec2 p = d + u * it.x * f;
    if (dot(p, p) > reach * reach) continue;
    for (int i = 0; i < 2; i++) {
      float b = a + f * 1.571 + float(i) * 3.14159 + 0.5 * (hash(vec2(f + float(i) * 7.0, r)) - 0.5), n = -sin(b), x = cos(b);
      vec2 way = vec2(x, it.w + 0.55 * (1.0 - old) - (kind == 73 ? 0.5 * old : 0.0) - 0.6 * n);
      float long_ = length(way), flat_ = mix(0.72, 1.0, abs(n)); // seen edge on, a leaf pointing sideways is slimmer
      herbsBlade(p, way / max(long_, 0.01), it.y * mix(0.46, 1.0, old) * clamp(long_, 0.5, 1.05), it.z * mix(0.55, 1.0, old) * flat_, kind, 0.35 * x * old, near + 0.2 * n - 0.17 * f, clamp(high - 0.27 * f + 0.2 * n, 0.0, 1.0), pad, rgb * (0.84 + 0.3 * hash(vec2(r, f * 3.0 + float(i)))), ink);
    }
  }
}
// Flowers above a shoot of mint or sage. d is from its tip.
void herbsBloom(vec2 d, int kind, float r, float open, float near, float pad, inout Ink ink) {
  if (abs(d.x) > 0.06 || d.y < -0.01 || d.y > 0.13 || near < ink.front) return;
  float b = 9.0; vec3 tone = vec3(0.84, 0.7, 0.98);
  if (kind == 72) { // rings of lilac, smaller towards the top, with stem between them
    for (int i = 0; i < 4; i++) { float f = float(i); b = min(b, herbsBlob(d - vec2(0.012 * (r - 0.5) * f, 0.022 + 0.023 * f), vec2(0.0165 - 0.0028 * f, 0.0082), pad)); }
  } else { // sage: a few hooded violet flowers up one stalk
    for (int i = 0; i < 4; i++) { float f = float(i), s = mod(f, 2.0) < 0.5 ? 1.0 : -1.0; b = min(b, herbsBlob(d - vec2(s * 0.013, 0.03 + 0.021 * f), vec2(0.0115, 0.0085), pad)); }
    tone = vec3(0.68, 0.6, 1.0);
  }
  if (b < 1.0) { ink.front = near; ink.c = vec4((0.96 - 0.35 * b * b) * (0.5 + 0.5 * open), STROKE, 0.0, 0.5 + d.x * 12.0); ink.rgb = tone; }
  else if (d.y < 0.09 && abs(d.x) < max(0.0018, pad * 0.5)) { ink.front = near; ink.c = vec4(0.5, STROKE, 0.0, 0.5); ink.rgb = vec3(0.66, 0.74, 0.5); }
}
void herbsBush(vec2 q, int kind, float h, float row, float pad, vec3 rgb, float bloom, inout Ink ink) {
  int many = kind == 3 ? 7 : 8;
  float spread = kind == 3 ? 0.13 : 0.155;
  if (kind == 73 && herbsSage() < 0.36) rgb = mix(rgb, vec3(0.7, 0.52, 0.76), 0.7);
  if (kind == 3) rgb *= herbsPurple() ? vec3(0.8, 0.54, 0.88) : vec3(0.8, 1.0, 0.62);
  vec3 wood = kind == 3 ? (herbsPurple() ? vec3(0.62, 0.36, 0.6) : vec3(0.66, 0.84, 0.46)) : kind == 72 ? vec3(0.68, 0.46, 0.56) : vec3(0.74, 0.76, 0.66);
  for (int i = 0; i < 8; i++) {
    if (i >= many) break;
    float f = float(i), r = hash(vec2(f, row)), out_ = sqrt((f + 0.35) / float(many)), g = row + f * 2.4 - turn, n = -sin(g) * out_;
    vec2 from = vec2(cos(g) * out_ * 0.05, 0.0), tip = vec2(cos(g) * out_ * spread, h * (0.86 - 0.24 * out_ * out_ - 0.3 * n + 0.14 * (r - 0.5))); // near ones sit lower, as you look down on them
    if (abs(q.x - tip.x) > 0.22) continue;
    vec2 u = normalize(tip - from);
    herbsTop(q - tip, u, kind, g + r * 3.0, 3, r, n, 0.86 + 0.2 * r, pad, rgb, ink);
    if (n - 0.6 > ink.front && q.y < tip.y && abs((q.x - tip.x) * u.y - (q.y - tip.y) * u.x) < max(kind == 3 ? 0.005 : 0.0035, pad * 0.5)) {
      ink.front = n - 0.6; ink.c = vec4(0.44, STROKE, 0.0, atan(u.y, u.x) / 3.14159 + 2.0); ink.rgb = wood;
    }
    if (bloom > 0.05 && kind != 3 && n < 0.35 && r > 0.55) herbsBloom(q - tip, kind, r, bloom, n + 0.3, pad, ink);
  }
  // The shade inside the bush
  vec2 e = vec2(q.x / spread, (q.y - h * 0.4) / (h * 0.36));
  if (ink.front < -1.9 && length(e) < 0.86 + 0.3 * noise(q * 60.0 + row)) { ink.front = -1.9; ink.c = vec4(0.16 + 0.12 * noise(q * 95.0), STROKE, 0.0, noise(q * 40.0) * 2.0); ink.rgb = rgb * vec3(0.5, 0.62, 0.6); }
}

bool herbsCurly() { return fract(herbsRow * 0.77) > 0.74; }
// A ruffled tuft of curly parsley.
Herb herbsCurl(vec2 d, float size, float r, float pad, vec3 rgb) {
  Herb o = Herb(9.0, 0.5, 0.0, rgb, false);
  vec2 k = d / size;
  if (abs(k.x) > 1.25 || k.y < -0.5 || k.y > 1.35) return o;
  float thin = pad / size;
  vec2 a = k - vec2(0.0, 0.62), b = vec2(abs(k.x) - 0.6, k.y - 0.2 - 0.08 * sin(r * 40.0) * sign(k.x));
  float la = length(a) / 0.6, lb = length(b) / 0.5;
  vec2 c = la < lb ? a : b;
  float way = atan(c.y, c.x + 1e-4), l = min(la, lb), curl = noise(k * 7.5 + r * 50.0), fine = detail(0.13, thin);
  o.edge = l / (1.0 + 0.12 * sin(way * 7.0 + r * 30.0) * fine);
  float rim = smoothstep(0.3, 0.85, l);
  o.lum = 0.26 + 0.14 * k.y + mix(0.24, 0.78 * curl * curl + 0.06, fine) * (0.45 + 0.75 * rim);
  o.tilt = way + (curl - 0.5) * 5.0;
  o.rgb = rgb * mix(vec3(0.72, 0.86, 0.7), vec3(1.12, 1.08, 0.95), smoothstep(0.3, 0.7, curl) * fine);
  return o;
}
// One flat leaflet of parsley: a fan cut into three, with rounded teeth. d is from its base.
void herbsFan(vec2 d, vec2 dir, float size, float near, float deep, float pad, vec3 rgb, inout Ink ink) {
  float l = length(d) / size;
  if (l > 1.05 || near < ink.front) return;
  float a = atan(dir.x * d.y - dir.y * d.x, dot(d, dir) + 1e-5), mid = clamp(floor(a / 0.92 + 0.5), -1.0, 1.0) * 0.92, off = a - mid, fine = detail(size * 0.16, pad);
  if (abs(off) > 0.8) return;
  float teeth = mix(0.94, 0.84 + 0.16 * abs(cos(off * 6.6)), fine), edge = l / ((mid == 0.0 ? 1.0 : 0.88) * mix(0.42, 1.0, pow(max(cos(off * 2.6), 0.0), 0.55)) * teeth);
  if (edge > 1.0) return;
  float rib = (1.0 - smoothstep(0.4, 1.2, abs(sin(off)) * l * size / max(pad * 0.7, 0.002))) * detail(size * 0.2, pad) * smoothstep(1.0, 0.6, edge);
  float lum = (0.42 + 0.16 * smoothstep(0.1, 0.8, l) + 0.09 * sign(off) + 0.2 * rib) * mix(0.36, 1.4, deep) * mix(0.38, 1.0, smoothstep(0.0, 0.5, l));
  lum *= 1.0 - 0.85 * smoothstep(1.0 - max(0.16, 1.7 * pad / size), 1.0, edge) * detail(size * 0.4, pad);
  ink.front = near;
  ink.c = vec4(lum, size > pad * 3.5 ? LEAFY : STROKE, 0.0, (atan(dir.y, dir.x) + a) / 3.14159 + 2.0);
  ink.rgb = mix(rgb * mix(vec3(0.76, 0.9, 0.84), vec3(1.04, 1.03, 0.9), 0.5 + 0.5 * sign(off)) * mix(0.8, 1.0, deep), vec3(0.88, 1.0, 0.66), 0.35 * rib);
}
// A whole flat leaf: one leaflet at the end, and one to either side.
void herbsSpray(vec2 d, vec2 dir, float size, float r, float near, float deep, float pad, vec3 rgb, inout Ink ink) {
  if (dot(d, d) > size * size * 3.4) return;
  vec2 across = vec2(-dir.y, dir.x);
  herbsFan(d - dir * size * 0.42, dir, size * 1.06, near + 0.03, deep, pad, rgb, ink);
  herbsFan(d, normalize(across + dir * (0.05 + 0.4 * r)), size * 0.94, near, deep * 0.8, pad, rgb * 0.94, ink);
  herbsFan(d, normalize(-across + dir * (0.45 - 0.4 * r)), size * 0.94, near, deep * 0.68, pad, rgb * 0.88, ink);
}

void herbsInk(Herb o, float way, float near, float light, inout Ink ink) {
  ink.front = near;
  ink.c = vec4(o.lum * light, o.blade ? VEIN : STROKE, 0.0, (way + o.tilt) / 3.14159 + 4.0);
  ink.rgb = o.rgb;
}

// ---- Rosemary (5), thyme (70) and lavender (77): many upright shoots of small, narrow leaves. ----
// gap between leaves, leaf length, half its width, how steeply it rises
vec4 herbsNeedles(int kind) { return kind == 5 ? vec4(0.0165, 0.03, 0.0026, 1.0) : kind == 70 ? vec4(0.0125, 0.0135, 0.0042, 0.45) : vec4(0.022, 0.046, 0.003, 1.7); }
// One shoot. x: metres left of its stem, v: metres down from its tip. edge is 2 in the gaps between its leaves.
Herb herbsNeedle(int kind, float x, float v, float r, float bloom, float pad, vec3 rgb) {
  Herb o = Herb(9.0, 0.4, 0.0, rgb, false);
  vec4 it = herbsNeedles(kind);
  float e = abs(x), side = x < 0.0 ? -1.0 : 1.0;
  if (e > it.y || v < -it.y) return o;
  if (kind == 70 && bloom > 0.05) { // thyme: a loose head of tiny flowers, with green showing between them
    float b = herbsBlob(vec2(x, v - 0.004), vec2(0.0125, 0.0145), pad), bit = hash(floor(vec2(x + 0.05, v + 0.05) / 0.0062) + r * 40.0);
    if (b < 1.0 && bit > 0.3) { o.edge = b; o.lum = (0.68 + 0.3 * bit) * (0.5 + 0.5 * bloom); o.tilt = side * bit * 1.4; o.rgb = mix(vec3(0.9, 0.7, 0.96), vec3(1.0, 0.93, 1.0), bit); return o; }
  }
  if (kind == 5 && bloom > 0.0 && v > 0.012 && v < 0.17) { // rosemary: pale blue flowers where the leaves join
    float cell = floor(v / 0.027), lean = 0.0125 * side;
    vec2 d = vec2(x - lean, v - (cell + 0.5) * 0.027);
    if (hash(vec2(cell * 2.0 + side, r * 9.0)) < bloom) {
      float b = min(herbsBlob(d, vec2(0.0075, 0.0052), pad), herbsBlob(d - vec2(0.006 * side, 0.0075), vec2(0.0055, 0.006), pad)); // a hood, and a lip hanging below
      if (b < 1.0) { o.edge = b; o.lum = 0.94 - 0.3 * b; o.tilt = side * (d.y > 0.004 ? 2.3 : 0.9); o.rgb = mix(vec3(0.84, 0.84, 1.0), vec3(0.56, 0.58, 0.98), b); return o; }
    }
  }
  float rise = it.w * (1.0 + 1.3 * exp(-max(v, 0.0) / (it.x * 2.5))), slant = sqrt(1.0 + rise * rise); // steeper round the tip
  float a = (v + e * rise * (1.0 - 0.25 * e / it.y)) / it.x + (side > 0.0 ? 0.5 : 0.0), n = floor(a), bit = hash(vec2(n * 2.0 + side, r * 17.0));
  if (n < 0.0) return o;
  o.edge = 2.0;
  float s = e * slant / (it.y * mix(0.6, 1.0, min(n / 3.0, 1.0)) * (0.72 + 0.4 * bit)), t = (fract(a) - 0.5) * it.x / slant / max(it.z * sqrt(max(1.0 - s * s * s, 0.0)), pad * 0.5);
  float wood = max(0.002, pad * 0.5);
  if (s > 1.0 || abs(t) > 1.0) {
    if (e < wood && v > 0.0) { o.edge = 0.9; o.lum = 0.36; o.rgb = kind == 77 ? vec3(0.62, 0.68, 0.56) : vec3(0.72, 0.56, 0.48); }
    return o;
  }
  o.edge = abs(t);
  o.tilt = side * atan(1.0, rise * (1.0 - 0.5 * e / it.y));
  float tip = exp(-max(v, 0.0) / 0.05);
  o.lum = (0.36 + 0.24 * s + 0.2 * bit + 0.16 * tip) * (e < wood ? 0.8 : 1.0);
  o.rgb = mix(rgb * mix(vec3(0.72, 0.86, 0.84), vec3(1.04, 1.04, 0.92), 0.6 * tip + 0.4 * bit), vec3(0.84, 0.93, 0.84), (kind == 70 ? 0.0 : 0.5) * step(0.74, bit)); // some show their pale backs
  return o;
}
void herbsShrub(vec2 q, int kind, float h, float row, float pad, vec3 rgb, float bloom, inout Ink ink) {
  int many = kind == 5 ? 15 : kind == 70 ? 24 : 17;
  float spread = kind == 5 ? 0.2 : kind == 70 ? 0.2 : 0.21, high = kind == 77 ? h * 0.62 : h, wide = herbsNeedles(kind).y, veil = -9.0, grow = max(vHow.x, 0.05);
  for (int i = 0; i < 27; i++) {
    int j = i - many; // the last few shoots are the ones that carry the sprigs you pick
    if (j > 2 || j >= 0 && kind == 77) break;
    float f = float(i), r = hash(vec2(f, row)), out_ = sqrt((f + 0.35) / float(many)), g = row + f * 2.4 - turn, c = cos(g) * out_, n = -sin(g) * out_;
    vec2 tip = vec2(c * spread, high * (0.94 - (kind == 70 ? 0.42 : 0.3) * out_ * out_ - 0.24 * n + 0.2 * (r - 0.5)));
    if (j >= 0) {
      if (vFruit[j].z <= pad) continue;
      tip = vFruit[j].xy / grow; n = 1.0;
    }
    vec2 from = vec2(tip.x * 0.22, 0.0), way = tip - from;
    if (n + 0.2 * r < ink.front) continue;
    vec3 l = herbsOn(q, from, way, (kind == 5 ? 0.035 : 0.025) * (0.5 + r));
    if (abs(l.y) > wide || l.x < 0.0) continue;
    float v = (1.0 - l.x) * length(way), near = n + 0.2 * r, bare = smoothstep(0.08, 0.3, l.x + 0.12 * r);
    if (v < -wide) continue;
    Herb o = herbsNeedle(kind, l.y, v, r, j >= 0 ? 0.0 : bloom * (kind == 70 ? step(0.45, r) : 1.0), pad, rgb * (0.86 + 0.26 * r));
    if (bare < 0.5) { o.edge = abs(l.y) < max(0.0032, pad * 0.5) ? 0.5 : 9.0; o.lum = 0.42; o.tilt = 0.0; o.rgb = kind == 77 ? vec3(0.62, 0.56, 0.5) : vec3(0.7, 0.54, 0.47); } // old wood
    if (o.edge > 1.0) { if (o.edge < 3.0) veil = max(veil, near); continue; }
    herbsInk(o, herbsWay(way, l), near, (0.95 + 0.55 * smoothstep(-0.9, 0.9, n)) * (0.55 + 0.65 * smoothstep(0.05, 0.75, q.y / high)) * (kind == 5 ? 1.0 : 1.2), ink);
  }
  if (veil > ink.front && ink.c.y > 0.5) ink.c.x *= mix(1.0, 0.62, detail(0.009, pad)); // what shows between the leaves of a nearer shoot is in its shade
  vec2 e = vec2(q.x / (spread * 0.8), (q.y - high * 0.42) / (high * 0.36)); // and so is the inside
  if (ink.c.y < 0.5 && length(e) < 0.8 + 0.4 * noise(q * 60.0 + row)) { ink.front = -8.0; ink.c = vec4(0.14 + 0.14 * noise(q * 95.0), STROKE, 0.0, noise(q * 40.0) * 2.0); ink.rgb = rgb * vec3(0.52, 0.62, 0.62); }
}
// A stalk from the foot of the plant that straightens up as it climbs to tip.
void herbsStalk(vec2 q, float from, vec2 tip, float wide, float near, float pad, vec3 rgb, inout Ink ink) {
  float u = q.y / max(tip.y, 0.02);
  if (u < 0.0 || u > 1.0 || near < ink.front || abs(q.x - mix(from, tip.x, u * (2.0 - u))) > max(wide, pad * 0.62)) return;
  ink.front = near; ink.c = vec4(0.66 + 0.2 * u, STROKE, 0.0, atan(tip.y, 2.0 * (tip.x - from) * (1.0 - u) + 1e-4) / 3.14159 + 2.0); ink.rgb = rgb;
}

// A flower spike of lavender: rings of small hooded flowers, with one ring a little way below the rest. d is from its base.
Herb herbsSpike(vec2 d, float len, float wide, float r, float pad) {
  float s = d.y / len, x = d.x / wide, turns = s * 6.5 - 0.3 * abs(x), n = floor(turns), ring = 0.5 - 0.5 * cos(turns * 6.2832), fine = detail(len / 8.0, pad);
  float bit = hash(vec2(n * 3.0 + floor(x * 1.5 + 0.5 * mod(n, 2.0)), r * 31.0)), w = mix(0.85, 0.5 + 0.55 * ring + 0.14 * bit, fine) * sqrt(max(1.0 - s * s * 0.9, 0.0));
  Herb o = Herb(9.0, 0.0, 0.0, vec3(0.66, 0.52, 1.0), false);
  if (s < 0.0 || s > 1.0 || abs(s - 0.21) < 0.055 * fine) return o;
  o.edge = abs(x) / max(w, pad * 0.6 / wide);
  o.lum = mix(0.7, 0.34 + 0.4 * ring + 0.26 * bit, fine) - 0.1 * o.edge;
  o.rgb = mix(mix(vec3(0.46, 0.4, 0.72), vec3(0.62, 0.48, 0.98), ring), vec3(0.86, 0.74, 1.0), bit * ring * fine + 0.35 * (1.0 - fine));
  o.tilt = -sign(d.x) * (0.35 + 0.6 * min(o.edge, 1.0));
  return o;
}

// An open umbrella of dill flowers: a dome of small tufts, each on its own ray. d is from where the rays meet.
Herb herbsUmbel(vec2 d, float size, float r, float pad) {
  Herb o = Herb(9.0, 0.0, 0.0, vec3(0.62, 0.8, 0.44), false);
  vec2 k = d / size;
  if (k.y < -0.1 || k.y > 1.15 || abs(k.x) > 1.25) return o;
  float thin = pad / size, best = -9.0, fine = detail(0.09, thin);
  for (int i = 0; i < 15; i++) {
    float f = float(i), out_ = sqrt((f + 0.4) / 15.0), g = f * 2.4 + r * 6.3, n = -sin(g) * out_;
    vec2 at = vec2(cos(g) * out_, 0.72 - 0.34 * out_ * out_ - 0.2 * n), e = k - at;
    float b = length(e / vec2(max(0.17, thin * 0.8), max(0.115, thin * 0.8)));
    if (b < 1.0 && n + 1.0 > best) { // a tuft: separate dots of yellow, greener underneath
      float bit = hash(floor((e + 3.0) / 0.075) + f);
      if (b > 0.45 && bit < 0.3 * fine) continue;
      best = n + 1.0; o.edge = b; o.lum = 0.62 + 0.24 * bit * fine + 0.14 * n + 1.1 * e.y; o.tilt = bit * 3.0;
      o.rgb = mix(vec3(0.74, 0.82, 0.3), vec3(1.0, 0.92, 0.4), clamp(0.55 + 4.0 * e.y + 0.4 * bit, 0.0, 1.0));
    } else if (best < 0.0 && n * 0.1 - 1.0 > best) {
      float u = clamp(dot(k, at) / dot(at, at), 0.0, 1.0);
      if (length(k - at * u) < max(0.012, thin * 0.45)) { best = n * 0.1 - 1.0; o.edge = 0.5; o.lum = 0.5; o.tilt = atan(at.y, at.x) - 1.571; }
    }
  }
  return o;
}

// The flower head of chives: a dome of narrow florets, all pointing out from the stalk.
Herb herbsPom(vec2 d, float size, float r, float pad) {
  vec2 k = d / size + vec2(0.0, 0.25);
  Herb o = Herb(9.0, 0.0, 0.0, vec3(0.0), false);
  if (dot(k, k) > 2.4) return o;
  float way = atan(k.x, k.y + 1e-4), l = length(k * vec2(1.0, k.y < 0.0 ? 1.5 : 0.86)), fine = detail(0.3, pad / size), cell = floor(way * 2.7 + r * 9.0 + 0.5 * step(0.55, l)), bit = hash(vec2(cell, floor(l * 1.8) + r * 20.0));
  o.edge = l / mix(1.0, 0.84 + 0.3 * bit, fine);
  o.lum = 0.5 + 0.2 * k.y + mix(0.2, 0.42 * bit, fine);
  o.tilt = -way;
  o.rgb = mix(vec3(0.66, 0.38, 0.72), vec3(1.0, 0.74, 0.96), clamp(mix(0.55, bit, fine) + 0.25 * k.y, 0.0, 1.0));
  return o;
}

bool herbsPlant(vec2 q, int kind, float h, float row, float pad, vec3 rgb, float dry, inout Ink ink) {
  if (kind != 3 && kind != 5 && kind < 70) return false;
  herbsRow = row;
  if (q.y < 0.0 || q.y > h * 1.05 + 0.1) return true; // clear of the plant
  float summer = smoothstep(0.1, 0.4, uSeason.y);
  if (kind == 3 || kind == 72 || kind == 73) herbsBush(q, kind, h, row, pad, rgb, summer * (1.0 - dry), ink);
  else if (kind == 5) herbsShrub(q, kind, h, row, pad, rgb * vec3(0.78, 0.94, 0.78), 0.2 + 0.35 * uSeason.x, ink);
  else if (kind == 70) herbsShrub(q, kind, h, row, pad, rgb * vec3(0.86, 1.0, 0.8), summer * (1.0 - dry), ink);
  else if (kind == 71) { // oregano
    float shade = 1.0;
    for (int i = 0; i < 10; i++) { // nearest first, so the first one hit is the one you see
      float f = float(i), r = hash(vec2(f, row)), near = 1.0 - f / 10.0, a = fract(f * 0.618 + row) * 2.0 - 1.0;
      float tall = h * (1.0 - 0.36 * near - 0.12 * r); // the ones in front lean towards you
      vec2 way = vec2(a * 0.2, tall * (0.95 - 0.3 * a * a));
      vec3 l = herbsOn(q, vec2(a * 0.03, 0.0), way, 0.02);
      float len = length(way), v = (1.0 - l.x) * len;
      if (l.x < 0.0 || v < -0.1 || abs(l.y) > 0.11) continue;
      Herb o = herbsShoot(l.y, v, r > 0.35 ? summer : 0.0, r, pad, rgb * (0.88 + 0.24 * r));
      if (o.edge > 1.0) { shade *= mix(1.0 - 0.55 * detail(0.014, pad), 1.0, smoothstep(1.0, 1.7, o.edge)); continue; } // leaves cast a dark rim on those behind
      herbsInk(o, herbsWay(way, l), near, max(shade, 0.3) * 1.12 * (0.8 + 0.3 * near) * (0.65 + 0.35 * smoothstep(0.0, 0.5, l.x)), ink);
      break;
    }
  } else if (kind == 74) { // parsley: a mound of leaves on slim stalks from one crown
    bool curly = herbsCurly();
    int many = curly ? 15 : 13;
    if (!curly) rgb *= vec3(0.8, 0.98, 0.72);
    for (int i = 0; i < 15; i++) {
      if (i >= many) break;
      float f = float(i), r = hash(vec2(f, row)), out_ = sqrt((f + 0.35) / float(many)), g = row + f * 2.4 - turn, c = cos(g), n = -sin(g) * out_, deep = clamp(0.4 + 0.65 * r - 0.1 * out_ + 0.25 * n, 0.0, 1.0);
      float near = n + 0.3 * r;
      vec2 way = vec2(c * out_ * 0.165, h * (0.8 - 0.26 * out_ * out_ - 0.32 * n + 0.12 * (r - 0.5)));
      if (curly) {
        vec2 d = q - way;
        float lean = c * 0.5 * out_, cs = cos(lean), sn = sin(lean);
        if (near > ink.front) {
          Herb o = herbsCurl(vec2(d.x * cs - d.y * sn, d.x * sn + d.y * cs), 0.062 + 0.016 * r, r, pad, rgb * (0.86 + 0.24 * r));
          if (o.edge < 1.0) herbsInk(o, 0.0, near, mix(0.6, 1.14, deep), ink);
        }
      } else herbsSpray(q - way, normalize(vec2(c * (0.4 + 0.6 * out_), 0.5 - 0.75 * n)), 0.07 + 0.014 * r, r, near, deep, pad, rgb * (0.9 + 0.2 * r), ink);
      if (near - 0.7 < ink.front) continue;
      vec3 l = herbsOn(q, vec2(c * 0.012, 0.0), way, 0.02);
      if (l.x > 0.0 && l.x < 1.0 && abs(l.y) < max(0.0026, pad * 0.5)) { ink.front = near - 0.7; ink.c = vec4(0.42 + 0.1 * n, STROKE, 0.0, herbsWay(way, l) / 3.14159 + 4.0); ink.rgb = rgb * vec3(1.15, 1.0, 0.95); }
    }
  } else if (kind == 75) { // chives: a tight vase of hollow blades, with flower heads just above them
    float bloom = smoothstep(0.3, 0.8, 4.0 * uSeason.x * uSeason.y), grow = max(vHow.x, 0.05);
    vec3 deep = rgb * vec3(0.72, 0.92, 0.72);
    for (int i = 0; i < 4; i++) if (vFruit[i].z > pad) { vec2 at = vFruit[i].xy / grow; herbsStalk(q, at.x * 0.25, at, 0.0026, 1.2, pad, rgb * vec3(1.05, 1.02, 0.86), ink); }
    for (int i = 0; i < 26; i++) {
      float f = float(i), r = hash(vec2(f, row)), g = row + f * 2.4 - turn, out_ = sqrt((f + 0.4) / 26.0), c = cos(g) * out_, near = -sin(g) * out_;
      bool head = bloom > 0.0 && mod(f, 4.0) < 0.5;
      vec2 from = vec2(c * 0.04, 0.0), way = vec2(c * (0.13 + 0.06 * r), h * (head ? 0.98 - 0.16 * out_ - 0.12 * near : 0.92 - 0.3 * out_ * out_ - 0.3 * r));
      if (head && near + 1.0 > ink.front) {
        Herb o = herbsPom(q - from - way, (r > 0.75 ? 0.012 : 0.0195) * (0.4 + 0.6 * bloom), r, pad); // the small ones are still opening
        if (o.edge < 1.0) { herbsInk(o, 1.571, near + 1.0, 1.1 + 0.25 * near, ink); continue; }
        if (o.edge < 1.4 && ink.c.y > 0.5) ink.c.x *= 0.6;
      }
      if (near < ink.front) continue;
      vec3 l = herbsOn(q, from, way, head ? 0.0 : 0.045 * (r - 0.1));
      if (l.x < 0.0 || l.x > 1.0 || abs(l.y) > max(0.0038 * (1.0 - 0.7 * l.x * l.x), pad * 0.55)) continue;
      ink.front = near;
      ink.c = vec4((0.5 + 0.2 * near + 0.22 * r + 0.26 * l.x) * (0.5 + 0.5 * smoothstep(0.0, 0.35, l.x)), STROKE, 0.0, herbsWay(way, l) / 3.14159 + 4.0);
      ink.rgb = mix(mix(vec3(0.86, 0.9, 0.72), deep * (0.85 + 0.35 * r), smoothstep(0.0, 0.15, l.x)), vec3(0.86, 0.8, 0.5), 0.6 * step(0.85, r) * smoothstep(0.75, 1.0, l.x)); // a few dry at the tip
    }
  } else if (kind == 76) { // dill: one hollow stem that forks, thread-leaved fronds, and an umbrella on every fork
    float grow = max(vHow.x, 0.05);
    vec3 pale = vec3(0.6, 0.8, 0.54);
    herbsStalk(q, 0.0, vec2(0.03 * sin(row), h * 0.92), mix(0.0062, 0.003, q.y / h), 0.72, pad, pale * 1.15, ink);
    for (int i = 0; i < 5; i++) { // two of its own beside the top one, then the two you pick
      float f = float(i), side = i == 0 ? 0.0 : i == 1 ? 1.0 : -1.0, r = fract(row + f * 0.37);
      vec2 top = vec2(side * 0.15 * cos(row - turn) + 0.03 * sin(row), h * (i == 0 ? 0.92 : 0.66 + 0.07 * f));
      if (i > 2) {
        vec4 fr = vFruit[i - 3];
        if (fr.z <= pad) continue;
        top = (fr.xy - vec2(0.0, 0.5 * fr.z)) / grow;
      } else if (summer > 0.0) {
        Herb o = herbsUmbel(q - top, (i == 0 ? 0.088 : 0.062) * (0.3 + 0.7 * summer), r, pad);
        if (o.edge < 1.0) { herbsInk(o, 1.571, 1.5 - 0.1 * f, 1.15 - 0.08 * f, ink); continue; }
      }
      if (i == 0) continue;
      vec2 from = vec2(0.025 * sin(row), h * (0.3 + 0.07 * f)), way = top - from;
      vec3 l = herbsOn(q, from, way, 0.03);
      if (l.x > 0.0 && l.x < 1.0 && abs(l.y) < max(0.0026, pad * 0.5) && ink.front < 0.71) { ink.front = 0.71; ink.c = vec4(0.62, STROKE, 0.0, herbsWay(way, l) / 3.14159 + 4.0); ink.rgb = pale; }
    }
    for (int i = 0; i < 12; i++) {
      float f = float(i), d = row + f * 2.4 - turn, r = hash(vec2(f, row)), c = cos(d), n = -sin(d), up = f / 11.0;
      if (n < ink.front) continue;
      c = abs(c) < 0.25 ? (c < 0.0 ? -0.25 : 0.25) : c;
      float len = mix(0.27, 0.13, up) * (0.8 + 0.4 * r);
      vec2 way = vec2(c * len * 0.9, len * (0.62 - 0.35 * n));
      vec3 l = herbsOn(q, vec2(0.02 * sin(row) * up, h * (0.05 + 0.66 * up)), way, 0.045);
      if (l.x < 0.0 || l.x > 1.12) continue;
      float s = (l.x - 0.18) / 0.82, e = abs(l.y), rib = max(0.0018, pad * 0.42), side = l.y < 0.0 ? 1.0 : 0.0;
      if (e > rib && s < 0.0) continue;
      float a = (l.x * len - e * (1.1 - 3.0 * e)) / 0.0205 + 0.5 * side, k = floor(a), bit = hash(vec2(k * 2.0 + side, r * 23.0)); // threads curl back as they go
      float w = 0.075 * smoothstep(0.0, 0.3, s) * (1.0 - 0.72 * s) * (0.6 + 0.6 * bit) * (len / 0.2), t = e / max(w, 0.001), fine = detail(0.012, pad);
      if (e > max(w, l.x < 1.0 ? rib : 0.0)) continue;
      float thread = abs(fract(a) - 0.5) * 2.0;
      thread = min(thread, abs(thread - 0.85 * smoothstep(0.3, 1.0, t))); // each forks towards its end
      if (e > rib && thread > mix(1.1, max(0.2, 0.5 * pad / 0.014), fine)) continue;
      ink.front = n;
      ink.c = vec4((0.54 + 0.18 * n + 0.22 * t + 0.2 * bit + 0.1 * s) * (0.78 + 0.22 * up), STROKE, 0.0, (herbsWay(way, l) + (e > rib ? sign(l.y) * (0.85 - 0.5 * t + 0.7 * (bit - 0.5)) : 0.0)) / 3.14159 + 4.0);
      ink.rgb = rgb * mix(vec3(0.7, 0.86, 0.74), vec3(0.98, 1.04, 0.8), 0.5 * bit + 0.5 * t);
    }
  } else { // lavender: a mound of narrow grey leaves; slim flower stems stand well above it in summer
    vec3 grey = rgb * vec3(0.98, 1.08, 1.0), stalk = vec3(0.68, 0.86, 0.6);
    float bloom = summer * (1.0 - dry), grow = max(vHow.x, 0.05);
    for (int i = 0; i < 4; i++) if (vFruit[i].z > pad) { vec2 at = (vFruit[i].xy - vec2(0.0, 1.1 * vFruit[i].z)) / grow; herbsStalk(q, at.x * 0.25, at, 0.0018, 1.2, pad, stalk, ink); }
    if (bloom > 0.02) for (int i = 0; i < 11; i++) {
      float f = float(i), r = hash(vec2(f, row)), g = row + f * 2.4 - turn, out_ = sqrt((f + 0.4) / 11.0), c = cos(g) * out_, near = 1.0 - sin(g) * out_;
      if (near < ink.front) continue;
      vec2 from = vec2(c * 0.05, 0.0), way = vec2(c * 0.2, h * (1.0 - 0.2 * out_ * out_ - 0.14 * (near - 1.0) - 0.14 * r) * (0.5 + 0.5 * bloom));
      vec3 l = herbsOn(q, from, way, 0.025);
      float len = length(way), y = l.x * len;
      if (l.x < 0.3 || abs(l.y) > 0.03) continue;
      Herb o = herbsSpike(vec2(l.y, y - len + 0.02), 0.07 + 0.025 * r, 0.0125, r, pad);
      if (o.edge < 1.0) herbsInk(o, herbsWay(way, l), near, 1.15 + 0.3 * near, ink);
      else if (o.edge < 1.5 && ink.c.y > 0.5 && o.edge > 0.0) ink.c.x *= 0.65;
      if (o.edge > 1.0 && l.x < 1.0 && abs(l.y) < max(0.0016, pad * 0.62)) { ink.front = near - 0.01; ink.c = vec4(0.8, STROKE, 0.0, herbsWay(way, l) / 3.14159 + 4.0); ink.rgb = stalk; }
    }
    if (ink.front < 0.4) herbsShrub(q, kind, h, row, pad, grey, 0.0, ink);
  }
  return true;
}

// k: position in units of the sprig's size. inside < 1 is part of it. thin: one character, in the same units.
bool herbsFruit(vec2 k, int kind, float thin, float shine, vec3 green, inout float inside, inout float lum, inout vec3 rgb, inout float skin) {
  if (kind < 70) return false; // 79 is rosemary
  herbsGap = (kind == 70 || kind > 74 && kind != 78) && abs(k.x) < 0.8 && abs(k.y) < 1.1;
  skin = kind == 70 || kind > 74 && kind != 78 ? STROKE : PETAL; // no rounding: these are tufts, not balls
  herbsAngle = 0.0;
  Herb o = Herb(9.0, 0.0, 0.0, green, false);
  vec3 stalk = vec3(0.7, 0.86, 0.6);
  float foot = -1.6; // how far down its stalk shows
  if (kind == 78 || kind > 71 && kind <= 74) { // a bright young top, drawn like the leaves around it
    bool flat_ = kind == 74 && !herbsCurly();
    Ink top = Ink(vec4(0), rgb, -9.0);
    float unit = kind == 78 ? 0.07 : 0.053; // metres, so it matches the leaves on the plant
    int as_ = kind == 78 ? 3 : kind;
    vec3 tone = kind == 73 && herbsSage() < 0.36 ? mix(rgb, vec3(0.86, 0.6, 0.86), 0.7) : kind == 78 ? rgb * (herbsPurple() ? vec3(0.78, 0.56, 0.86) : vec3(0.88, 1.05, 0.62)) : rgb * 1.08;
    if (flat_) herbsSpray((k + vec2(0.0, 0.3)) * unit, vec2(0.0, 1.0), 0.066, 0.4, 0.0, 1.0, thin * unit, tone, top);
    else if (kind == 74) { Herb o_ = herbsCurl((k + vec2(0.0, 0.4)) * unit, 0.066, 0.3, thin * unit, tone); if (o_.edge < 1.0) { herbsInk(o_, 0.0, 0.0, 1.2, top); } }
    else herbsTop((k - vec2(0.0, 0.7)) * unit, vec2(0.0, 1.0), as_, 0.6 + herbsRow, 3, fract(herbsRow), 0.0, 1.0, thin * unit, tone, top);
    if (top.c.y > 0.5) { inside = 0.5; lum = top.c.x * 1.3 + 0.12; rgb = kind == 78 ? top.rgb : mix(top.rgb, vec3(0.94, 1.0, 0.86), kind == 74 ? 0.14 : 0.28); skin = top.c.y; herbsAngle = top.c.w; }
    else if (kind == 74 && k.y < -0.3 && k.y > -2.6 && abs(k.x) < max(0.05, thin * 0.5)) { inside = 0.9; lum = 0.55; rgb = stalk; skin = STROKE; herbsAngle = 0.5; }
    return true;
  }
  if (kind == 70 || kind == 79) { // the end of a shoot, brighter and in flower
    float unit = kind == 70 ? 0.04 : 0.055;
    o = herbsNeedle(kind == 70 ? 70 : 5, -k.x * unit, -k.y * unit, fract(herbsRow * 3.1), kind == 70 ? max(0.6, smoothstep(0.1, 0.4, uSeason.y)) : 0.75, thin * unit, kind == 70 ? rgb * vec3(0.96, 1.08, 0.86) : vec3(0.68, 0.94, 0.7));
    if (k.y < (kind == 70 ? -1.6 : -2.7)) o.edge = 9.0;
    if (o.edge > 1.0) o.edge = 9.0; // no outline in the gaps, so the leaves behind show through
    o.lum = o.lum * 1.25 + 0.1;
    if (o.rgb.b > o.rgb.g) skin = PETAL; // its flowers are solid marks, its leaves strokes
    inside = o.edge; lum = o.lum; rgb = o.rgb; herbsAngle = (1.571 + o.tilt) / 3.14159 + 2.0;
    return true;
  }
  if (kind == 71) {
    float unit = 0.05; // metres, so it matches the leaves on the plant
    o = herbsShoot(-k.x * unit, (1.0 - k.y) * unit, smoothstep(0.1, 0.4, uSeason.y), 0.4, thin * unit, rgb);
    if (k.y < -1.4) o.edge = 9.0;
    o.lum = o.lum * 1.1 + 0.06;
    foot = 1.0;
  }
  else if (kind == 75) {
    if (uSeason.x + uSeason.y > 0.4) { o = herbsPom(k, 0.82, fract(herbsRow), thin); foot = -0.5; }
    else { // a loose bundle of blades, each its own height
      float c = k.x / (0.3 + 0.24 * (k.y + 1.6)), n = floor(c * 3.0 + 3.0), bit = hash(vec2(n, herbsRow)), p = abs(fract(c * 3.0) - 0.5) * 2.0;
      if (abs(c) < 1.0 && k.y > -2.2 && k.y < 0.9 + 0.9 * bit && p < mix(1.1, max(0.6, thin * 2.4), detail(0.2, thin))) { o.edge = 0.5; o.lum = 0.66 + 0.3 * bit; o.tilt = -0.24 * c; o.rgb = mix(vec3(0.5, 0.86, 0.44), vec3(0.8, 1.0, 0.6), bit); }
      foot = -9.0;
    }
  } else if (kind == 76) { o = herbsUmbel(k + vec2(0.0, 0.5), 1.15, fract(herbsRow), thin); foot = -9.0; }
  else { o = herbsSpike(k + vec2(0.0, 1.2), 2.7, 0.4, fract(herbsRow), thin); foot = -1.2; }
  inside = o.edge; lum = o.lum; rgb = o.rgb;
  if (kind > 74 && !(kind == 75 && rgb.g > rgb.r) && lum > (kind == 76 ? 0.7 : 0.6)) skin = PETAL; // the brightest florets are solid marks
  if (kind > 74 && inside < 1.0) herbsAngle = (1.571 + o.tilt) / 3.14159 + 2.0;
  float s = abs(k.x) / max(0.07, thin * 0.5);
  if (inside > 1.0 && k.y < foot && k.y > -1.9 && s < 1.0 && kind > 71) { inside = 0.9; lum = 0.55; rgb = stalk; }
  return true;
}`;
