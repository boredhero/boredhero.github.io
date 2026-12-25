// Basil, thyme, oregano, mint, sage, parsley, chives, dill and lavender: how each plant and its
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

// A shoot of thyme (70) or oregano (71), with leaves in opposite pairs, each pair at right angles to the last.
// x: metres left of the stem, v: metres down from its tip.
Herb herbsShoot(int kind, float x, float v, float bloom, float r, float pad, vec3 rgb) {
  // gap between pairs, leaf length, half its width, how steeply it rises; droop towards the leaf's tip
  vec4 it = kind == 70 ? vec4(0.017, 0.021, 0.0068, 0.55) : vec4(0.031, 0.046, 0.0175, 0.3);
  float droop = 0.15;
  Herb o = Herb(9.0, 0.4, 0.0, rgb, false);
  float e = abs(x), side = x < 0.0 ? -1.0 : 1.0;
  if (bloom > 0.05 && v < 0.06) { // flowers
    float b; vec3 tone = vec3(0.95, 0.8, 0.98);
    if (kind == 70) b = min(herbsBlob(vec2(e, v), vec2(0.0135, 0.015), pad), herbsBlob(vec2(e - 0.007, v - 0.03), vec2(0.0085, 0.0075), pad)); // a loose head, and a ring below it
    else { // small heads at the ends of short branches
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
      if (e < wood && v > 0.0) { o.edge = e / wood; o.lum = kind == 70 ? 0.42 : 0.55; o.rgb = kind == 70 ? vec3(0.74, 0.58, 0.5) : vec3(0.8, 0.6, 0.5); }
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

// A flower spike of lavender: rings of florets, the lowest a little way below the rest. d is from its base.
Herb herbsSpike(vec2 d, float len, float wide, float pad) {
  float s = d.y / len, ring = 0.5 - 0.5 * cos(s * 6.0 * 6.2832), fine = detail(len / 8.0, pad);
  float w = wide * mix(0.85, 0.6 + 0.5 * ring, fine) * sqrt(max(1.0 - s * s * 0.85, 0.0));
  w *= mix(1.0, smoothstep(0.03, 0.05, abs(s - 0.17)), fine);
  Herb o = Herb(9.0, 0.0, 0.0, vec3(0.66, 0.52, 1.0), false);
  if (s < 0.0 || s > 1.0) return o;
  o.edge = abs(d.x) / max(w, pad * 0.65);
  o.lum = mix(0.74, 0.5 + 0.45 * ring, fine) - 0.12 * o.edge;
  o.rgb = mix(vec3(0.5, 0.38, 0.86), vec3(0.8, 0.68, 1.0), ring * fine + 0.4 * (1.0 - fine));
  o.tilt = -sign(d.x) * 0.6 * min(o.edge, 1.0);
  return o;
}

// A flat umbrella of dill flowers: rays from one point, each ending in a small cluster. d is from that point.
Herb herbsUmbel(vec2 d, float size, float pad) {
  Herb o = Herb(9.0, 0.0, 0.0, vec3(0.72, 0.84, 0.46), false);
  vec2 k = d / size;
  float thin = pad / size, u = (k.y + 0.34 * k.x * k.x) / 0.62;
  if (u < 0.0 || u > 1.5 || abs(k.x) > 1.2) return o;
  float c = k.x / max(u, 0.12), i = clamp(floor(c * 3.5 + 0.5), -3.0, 3.0), off = (c * 3.5 - i) / 3.5 * max(u, 0.12), fine = detail(0.2, thin);
  float cluster = length(vec2(off / mix(0.24, 0.135, fine), (u - 1.0) * 0.62 / max(0.13, thin * 0.7)));
  float back = abs(fract(c * 3.5) - 0.5) / 3.5; // and a second row, beyond
  cluster = min(cluster, abs(k.x) > 0.95 ? 9.0 : length(vec2((1.0 / 7.0 - back) / 0.12, (u - 1.33) * 0.62 / max(0.1, thin * 0.7))) + 0.12);
  float ray = abs(off) / max(0.018, thin * 0.5);
  if (cluster < 1.0) { o.edge = cluster; o.lum = 1.0 - 0.3 * cluster * cluster; o.rgb = mix(vec3(1.0, 0.9, 0.42), vec3(0.86, 0.86, 0.36), cluster); o.tilt = off * 6.0; }
  else if (u < 1.0 && ray < 1.0 && (fine > 0.4 || i == 0.0)) { o.edge = 0.6; o.lum = 0.6; o.tilt = -atan(i / 3.5, 0.62); }
  return o;
}

// The round flower head of chives.
Herb herbsPom(vec2 d, float size, float pad) {
  vec2 k = d / size;
  float l = length(k), way = atan(k.y, k.x + 1e-4), fine = detail(0.35, pad / size), ray = 0.5 + 0.5 * cos(way * 12.0);
  Herb o = Herb(l / mix(1.0, 0.86 + 0.2 * ray, fine), 0.0, way - 1.571, vec3(0.0), false);
  o.lum = 0.6 + 0.34 * smoothstep(0.2, 0.8, l) * mix(0.6, ray, fine) + 0.12 * k.y;
  o.rgb = mix(vec3(0.72, 0.46, 0.86), vec3(0.94, 0.76, 1.0), smoothstep(0.2, 0.9, l) * mix(0.5, ray, fine));
  return o;
}

void herbsInk(Herb o, float way, float near, float light, inout Ink ink) {
  ink.front = near;
  ink.c = vec4(o.lum * light, o.blade ? VEIN : STROKE, 0.0, (way + o.tilt) / 3.14159 + 4.0);
  ink.rgb = o.rgb;
}

bool herbsPlant(vec2 q, int kind, float h, float row, float pad, vec3 rgb, float dry, inout Ink ink) {
  if (kind != 3 && kind < 70) return false;
  herbsRow = row;
  if (q.y < 0.0 || q.y > h * 1.05 + 0.1) return true; // clear of the plant
  float summer = smoothstep(0.1, 0.4, uSeason.y);
  if (kind == 3 || kind == 72 || kind == 73) herbsBush(q, kind, h, row, pad, rgb, summer * (1.0 - dry), ink);
  else if (kind <= 71) { // thyme and oregano
    int many = kind == 70 ? 14 : 10;
    float shade = 1.0;
    for (int i = 0; i < 14; i++) { // nearest first, so the first one hit is the one you see
      if (i >= many) break;
      float f = float(i), r = hash(vec2(f, row)), near = 1.0 - f / float(many), a = fract(f * 0.618 + row) * 2.0 - 1.0;
      float tall = h * (1.0 - 0.36 * near - 0.12 * r); // the ones in front lean towards you
      vec2 way = kind == 70 ? vec2(a * 0.27, tall * (0.95 - 0.55 * a * a)) : vec2(a * 0.2, tall * (0.95 - 0.3 * a * a));
      vec3 l = herbsOn(q, vec2(a * 0.03, 0.0), way, kind == 70 ? 0.035 : 0.02);
      float len = length(way), v = (1.0 - l.x) * len;
      if (l.x < 0.0 || v < -0.1 || abs(l.y) > 0.11) continue;
      Herb o = herbsShoot(kind, l.y, v, r > 0.35 || kind == 70 ? summer : 0.0, r, pad, rgb * (0.88 + 0.24 * r));
      if (o.edge > 1.0) { shade *= mix(1.0 - (kind == 70 ? 0.38 : 0.55) * detail(kind == 70 ? 0.006 : 0.014, pad), 1.0, smoothstep(1.0, 1.7, o.edge)); continue; } // leaves cast a dark rim on those behind
      herbsInk(o, herbsWay(way, l), near, max(shade, 0.3) * (kind == 70 ? 1.35 : 1.12) * (0.8 + 0.3 * near) * (0.65 + 0.35 * smoothstep(0.0, 0.5, l.x)), ink);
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
  } else if (kind == 75) { // chives
    float bloom = smoothstep(0.3, 0.8, 4.0 * uSeason.x * uSeason.y);
    for (int i = 0; i < 14; i++) {
      float f = float(i), r = hash(vec2(f, row)), a = (f + 0.5) / 7.0 - 1.0, near = hash(vec2(row, f + 3.0));
      if (near < ink.front) continue;
      bool head = bloom > 0.0 && mod(f, 3.0) < 0.5;
      vec2 from = vec2(a * 0.035, 0.0), way = vec2(a * (0.1 + 0.06 * r), h * (head ? 0.98 - 0.12 * r : 0.98 - 0.2 * a * a - 0.3 * r));
      if (head) {
        Herb o = herbsPom(q - from - way, 0.026 * (0.4 + 0.6 * bloom), pad);
        if (o.edge < 1.0) { herbsInk(o, 1.571, 2.0 + near, 1.0, ink); continue; }
      }
      vec3 l = herbsOn(q, from, way, head ? 0.0 : 0.03);
      float w = max(0.0052 * (1.0 - 0.75 * l.x * l.x), pad * 0.62);
      if (l.x < 0.0 || l.x > 1.0 || abs(l.y) > w) continue;
      ink.front = near;
      ink.c = vec4((0.46 + 0.3 * near + 0.24 * l.x) * (0.6 + 0.4 * smoothstep(0.0, 0.3, l.x)), STROKE, 0.0, herbsWay(way, l) / 3.14159 + 4.0);
      ink.rgb = mix(vec3(0.86, 0.9, 0.72), rgb * (0.85 + 0.3 * r), smoothstep(0.0, 0.2, l.x));
    }
  } else if (kind == 76) { // dill: a hollow stem with a few thread-leaved fronds, and umbrellas on top
    for (int i = 0; i < 3; i++) {
      float f = float(i), side = f < 0.5 ? 0.0 : f < 1.5 ? 1.0 : -1.0;
      vec2 from = vec2(0.0, i == 0 ? 0.0 : h * (0.4 + 0.12 * f)), top = vec2(side * 0.13 + 0.03 * sin(row), h * (i == 0 ? 0.95 : 0.74 + 0.06 * f));
      if (summer > 0.0) {
        Herb o = herbsUmbel(q - top, (i == 0 ? 0.105 : 0.075) * (0.3 + 0.7 * summer), pad);
        if (o.edge < 1.0) { herbsInk(o, 1.571, 3.0, 0.95 - 0.1 * f, ink); continue; }
      }
      vec3 l = herbsOn(q, from, top - from, 0.02);
      if (l.x > 0.0 && l.x < 1.0 && abs(l.y) < max(i == 0 ? 0.006 : 0.003, pad * 0.55)) { ink.front = 0.2; ink.c = vec4(0.56, STROKE, 0.0, herbsWay(top - from, l) / 3.14159 + 4.0); ink.rgb = vec3(0.7, 0.88, 0.62); }
    }
    for (int i = 0; i < 9; i++) {
      float f = float(i), d = row + f * 2.4 - turn, r = hash(vec2(f, row)), c = cos(d), n = -sin(d), up = f / 8.0;
      if (n < ink.front) continue;
      c = abs(c) < 0.25 ? (c < 0.0 ? -0.25 : 0.25) : c;
      float len = mix(0.3, 0.17, up) * (0.85 + 0.3 * r);
      vec2 way = vec2(c * len * 0.85, len * (0.75 - 0.25 * n));
      vec3 l = herbsOn(q, vec2(0.0, h * (0.05 + 0.68 * up)), way, 0.03);
      if (l.x < 0.0 || l.x > 1.0) continue;
      float s = (l.x - 0.2) / 0.8, e = abs(l.y), rib = max(0.0022, pad * 0.45);
      float w = s > 0.0 ? 0.085 * smoothstep(0.0, 0.25, s) * (1.0 - 0.8 * s) : 0.0;
      if (e > max(w, rib)) continue;
      float t = e / max(w, 0.001), ph = s * 6.0 - t * 0.9, fine = detail(0.016, pad);
      float thread = abs(fract(ph) - 0.5) * 2.0; // side threads, forking towards their ends
      thread = min(thread, abs(thread - 0.75 * smoothstep(0.35, 1.0, t)));
      if (e > rib && thread > mix(1.1, 0.27, fine)) continue;
      ink.front = n;
      ink.c = vec4((0.56 + 0.14 * n + 0.2 * s) * mix(0.72, 1.0, fine), STROKE, 0.0, (herbsWay(way, l) + (e > rib ? sign(l.y) * 0.75 : 0.0)) / 3.14159 + 4.0);
      ink.rgb = rgb * (0.84 + 0.26 * r);
    }
  } else { // lavender: a mound of narrow grey leaves; slim flower stems stand well above it in summer
    vec3 grey = vec3(0.64, 0.75, 0.68);
    float bloom = summer * (1.0 - dry);
    for (int i = 0; i < 14; i++) {
      float f = float(i), r = hash(vec2(f, row)), a = (f + 0.5) / 7.0 - 1.0, near = hash(vec2(row, f + 3.0));
      if (bloom > 0.02 && mod(f, 2.0) < 0.5) {
        vec2 way = vec2(a * 0.17, h * (0.98 - 0.14 * a * a - 0.14 * r) * (0.5 + 0.5 * bloom));
        vec3 l = herbsOn(q, vec2(a * 0.03, 0.0), way, 0.02);
        float len = length(way), y = l.x * len;
        if (l.x > 0.3 && abs(l.y) < 0.03 && y < len + 0.08) {
          Herb o = herbsSpike(vec2(l.y, y - len + 0.02), 0.085, 0.0125, pad);
          if (o.edge < 1.0) { herbsInk(o, herbsWay(way, l), 2.0 + near, 0.8 + 0.25 * near, ink); continue; }
          if (l.x < 1.0 && abs(l.y) < max(0.002, pad * 0.7) && ink.front < 1.0 + near) { ink.front = 1.0 + near; ink.c = vec4(0.76, STROKE, 0.0, herbsWay(way, l) / 3.14159 + 4.0); ink.rgb = vec3(0.68, 0.82, 0.62); }
        }
      }
      if (near < ink.front) continue;
      vec2 way = vec2(a * 0.23, h * (0.62 - 0.32 * a * a - 0.14 * r));
      vec3 l = herbsOn(q, vec2(a * 0.03, 0.0), way, 0.03);
      if (l.x < 0.0 || l.x > 1.1) continue;
      float e = abs(l.y), len = length(way), reach = 0.034 * smoothstep(0.05, 0.3, l.x) * min(1.0, (1.12 - l.x) * 4.0), fine = detail(0.014, pad);
      if (e > max(reach, pad * 0.5)) continue;
      float p = abs(fract((l.x * len - e * 2.1) / 0.03 + r * 5.0) - 0.5) * 2.0; // long leaves held close to the stem
      if (p > mix(1.1, 0.75 - 0.35 * e / max(reach, 0.004), fine) && e > pad * 0.5) continue;
      ink.front = near;
      ink.c = vec4((0.36 + 0.3 * l.x + 0.26 * near) * mix(0.85, 1.15 - 0.4 * p, fine), STROKE, 0.0, (herbsWay(way, l) + sign(l.y) * 0.42) / 3.14159 + 4.0);
      ink.rgb = grey * (0.88 + 0.24 * r);
    }
  }
  return true;
}

// k: position in units of the sprig's size. inside < 1 is part of it. thin: one character, in the same units.
bool herbsFruit(vec2 k, int kind, float thin, float shine, vec3 green, inout float inside, inout float lum, inout vec3 rgb, inout float skin) {
  if (kind < 70) return false;
  skin = PETAL; // no rounding: these are tufts, not balls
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
  if (kind <= 71) {
    float unit = kind == 70 ? 0.036 : 0.05; // metres, so it matches the leaves on the plant
    o = herbsShoot(kind, -k.x * unit, (1.0 - k.y) * unit, smoothstep(0.1, 0.4, uSeason.y), 0.4, thin * unit, rgb);
    if (k.y < -1.4) o.edge = 9.0;
    o.lum = o.lum * 1.1 + 0.06;
    foot = 1.0;
  }
  else if (kind == 75) {
    if (uSeason.x + uSeason.y > 0.4) { o = herbsPom(k, 0.95, thin); foot = -0.8; }
    else { // a bundle of blades
      float c = k.x / (0.35 + 0.3 * smoothstep(-1.0, 1.5, k.y)), p = abs(fract(c * 2.0) - 0.5) * 2.0;
      if (abs(k.y) < 1.5) { o.edge = max(abs(c), abs(k.y) / 1.5); o.lum = 0.75 - 0.35 * p * detail(0.2, thin); o.rgb = vec3(0.66, 0.95, 0.58); }
    }
  } else if (kind == 76) { o = herbsUmbel(k + vec2(0.0, 0.5), 1.3, thin); foot = -0.5; }
  else { o = herbsSpike(k + vec2(0.0, 1.2), 2.6, 0.42, thin); foot = -1.2; }
  inside = o.edge; lum = o.lum; rgb = o.rgb;
  float s = abs(k.x) / max(0.07, thin * 0.5);
  if (inside > 1.0 && k.y < foot && k.y > -3.55 && s < 1.0 && kind > 71) { inside = 0.9; lum = 0.55; rgb = stalk; }
  return true;
}`;
