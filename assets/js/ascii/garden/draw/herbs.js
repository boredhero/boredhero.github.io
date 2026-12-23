// Thyme, oregano, mint, sage, parsley, chives, dill and lavender: how each plant and its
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

// A shoot of thyme (70), oregano (71), mint (72) or sage (73), with leaves in opposite pairs,
// each pair at right angles to the last. x: metres left of the stem, v: metres down from its tip.
Herb herbsShoot(int kind, float x, float v, float bloom, float r, float pad, vec3 rgb) {
  // gap between pairs, leaf length, half its width, how steeply it rises; droop towards the leaf's tip
  vec4 it = kind == 70 ? vec4(0.017, 0.021, 0.0068, 0.55) : kind == 71 ? vec4(0.03, 0.044, 0.0165, 0.3) : kind == 72 ? vec4(0.037, 0.086, 0.0225, 0.5) : vec4(0.036, 0.115, 0.0185, 1.15);
  float droop = kind == 72 ? 0.5 : kind == 73 ? 0.3 : 0.15;
  Herb o = Herb(9.0, 0.4, 0.0, rgb, false);
  float e = abs(x), side = x < 0.0 ? -1.0 : 1.0;
  if (bloom > 0.05 && v < 0.06) { // flowers
    float b = 9.0, lum = 0.9; vec3 tone;
    if (kind == 70) { // a loose head, and a ring below it
      b = min(herbsBlob(vec2(e, v), vec2(0.0135, 0.015), pad), herbsBlob(vec2(e - 0.007, v - 0.03), vec2(0.0085, 0.0075), pad));
      tone = vec3(0.95, 0.8, 0.98);
    } else if (kind == 71) { // small heads at the ends of short branches
      b = herbsBlob(vec2(e, v + 0.03), vec2(0.019, 0.014), pad);
      float c = herbsBlob(vec2(e - 0.034, v + 0.008 - 0.01 * side), vec2(0.0155, 0.012), pad);
      float arm = abs(v - 0.022 + e * 0.8) / max(0.002, pad * 0.5);
      if (min(b, c) > 1.0 && (arm < 1.0 && e < 0.03 || e < max(0.002, pad * 0.5) && v < 0.0 && v > -0.02)) { o.edge = 0.5; o.lum = 0.5; o.tilt = side * 0.8; o.rgb = vec3(0.78, 0.56, 0.52); return o; }
      b = min(b, c);
      tone = mix(vec3(1.0, 0.84, 0.92), vec3(0.8, 0.46, 0.66), smoothstep(0.45, 1.0, b) * step(v + 0.012, 0.03));
    } else if (kind == 72) { // whorls stacked into a narrow spike
      float up = clamp((0.03 - v) / 0.085, 0.0, 1.0), ring = 0.5 - 0.5 * cos(v / 0.0165 * 6.2832);
      if (v > -0.055 && v < 0.03) b = e / max(0.0135 * (1.05 - up * 0.75) * mix(0.9, 0.5 + 0.6 * ring, detail(0.012, pad)), pad * 0.7);
      lum = mix(0.8, 0.62 + 0.36 * ring, detail(0.012, pad));
      tone = vec3(0.86, 0.76, 1.0);
    }
    if (b < 1.0) { o.edge = b; o.lum = (lum - 0.25 * b * b) * (0.5 + 0.5 * bloom); o.tilt = side * 0.9 * b; o.rgb = tone; return o; }
  }
  if (v < -0.09) return o;
  float span = it.x * 2.0, near = v / span, n = floor(near), old = min((n + 0.5) / 2.5, 1.0);
  // The pair facing you: a short, foreshortened leaf across the stem
  float len = it.y * mix(0.55, 1.0, old), w = it.z * mix(0.65, 1.0, old), s = 0.0, t, p;
  bool facing = false;
  p = v - (n + 0.5) * span;
  float tall = min(len * (kind == 73 ? 0.4 : 0.34), span * 0.48);
  s = p / tall * 0.5 + 0.5;
  if (v > 0.0 && s > 0.0 && s < 1.0) {
    float u = 1.0 - s;
    float ww = max(w * sqrt(max(4.0 * u * (1.0 - u), 0.0)) * (kind == 72 ? 1.25 - 0.5 * u : 1.0), pad * 0.55);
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
    float shape = kind == 73 ? pow(max(4.0 * s * (1.0 - s), 0.0), 0.5) * (0.78 + 0.3 * s) : kind == 72 ? sqrt(max(s, 0.0)) * (1.0 - s) * 2.6 : pow(max(4.0 * s * (1.0 - s), 0.0), 0.6);
    w = it.z * mix(0.6, 1.0, old) * shape;
    if (kind == 72) w *= 1.0 - 0.26 * (0.5 - 0.5 * cos(s * 37.7)) * detail(0.015, pad); // teeth
    w = max(w, pad * 0.55);
    t = p / w;
    if (s > 1.0 || abs(t) > 1.0) {
      o.edge = s > 1.0 ? 9.0 : abs(t);
      float wood = max(kind == 73 ? 0.0045 : kind == 72 ? 0.004 : 0.0022, pad * 0.5);
      if (e < wood && v > 0.0) {
        o.edge = e / wood; o.lum = kind == 70 ? 0.42 : 0.55;
        o.rgb = kind == 70 ? vec3(0.74, 0.58, 0.5) : kind == 71 ? vec3(0.8, 0.6, 0.5) : kind == 72 ? vec3(0.78, 0.5, 0.66) : vec3(0.84, 0.88, 0.76);
      }
      return o;
    }
  }
  float m = abs(t);
  o.edge = m; o.blade = it.z > pad * 2.2;
  o.tilt = facing ? 0.0 : side * atan(1.0, it.w - 2.0 * droop * s);
  o.lum = 0.46 + (facing ? 0.12 : 0.0) + 0.1 * t * (facing ? side : 1.0) + 0.16 * (1.0 - old);
  o.lum += 0.3 * (1.0 - smoothstep(0.08, 0.3, m)) * (1.0 - 0.6 * s) * detail(w * 0.5, pad); // midrib
  if (kind == 72) o.lum -= 0.15 * smoothstep(0.1, 0.4, m) * (0.5 + 0.5 * cos((s * 6.0 - m * 1.4) * 6.2832)) * detail(0.013, pad); // side veins
  if (kind == 73) {
    o.lum += 0.2 * (noise(vec2(s * len, p) * 210.0 + n * 7.0) - 0.5) * detail(0.012, pad); // pebbled
    o.rgb = mix(o.rgb, vec3(0.93, 0.97, 0.9), 0.22 * smoothstep(0.55, 0.95, m));
  }
  o.lum *= 1.0 - 0.6 * smoothstep(0.7, 1.0, m) * detail(w * 0.45, pad) * (kind == 73 ? 0.6 : 1.0);
  o.lum *= 0.62 + 0.38 * smoothstep(0.0, 0.3, s);
  return o;
}

bool herbsCurly() { return fract(herbsRow * 0.77) > 0.74; }
// A leaf of parsley, from where its stalk forks. Curly ones are a ruffled tuft, flat ones cut into three.
Herb herbsParsley(vec2 d, float size, bool curly, float r, float pad, vec3 rgb) {
  Herb o = Herb(9.0, 0.5, 0.0, rgb, false);
  vec2 k = d / size;
  if (abs(k.x) > 1.25 || k.y < -0.5 || k.y > 1.35) return o;
  float thin = pad / size;
  if (curly) {
    vec2 a = k - vec2(0.0, 0.62), b = vec2(abs(k.x) - 0.6, k.y - 0.2 - 0.08 * sin(r * 40.0) * sign(k.x));
    float la = length(a) / 0.6, lb = length(b) / 0.5;
    vec2 c = la < lb ? a : b;
    float way = atan(c.y, c.x + 1e-4), l = min(la, lb), curl = noise(k * 7.5 + r * 50.0), fine = detail(0.13, thin);
    o.edge = l / (1.0 + 0.12 * sin(way * 7.0 + r * 30.0) * fine);
    float rim = smoothstep(0.3, 0.85, l);
    o.lum = 0.26 + 0.14 * k.y + mix(0.24, 0.78 * curl * curl + 0.06, fine) * (0.45 + 0.75 * rim);
    o.tilt = way + (curl - 0.5) * 5.0;
    o.rgb = rgb * mix(vec3(0.72, 0.86, 0.7), vec3(1.12, 1.08, 0.95), smoothstep(0.3, 0.7, curl) * fine);
  } else {
    float way = atan(k.x, k.y + 1e-4), mid = 1.12 * floor(way / 1.12 + 0.5), off = way - mid, l = length(k);
    if (abs(mid) > 1.2) return o;
    float lobe = max(cos(off * 2.5), 0.0), teeth = 0.5 + 0.5 * cos(off * 17.0);
    float reach = (mid == 0.0 ? 1.2 : 1.05) * (0.3 + 0.7 * lobe) * mix(0.92, 0.76 + 0.26 * teeth, detail(0.2, thin));
    o.edge = l / max(reach, thin);
    float rib = (1.0 - smoothstep(0.03, 0.1, abs(off) * l)) * detail(0.12, thin);
    o.lum = 0.42 + 0.2 * smoothstep(0.1, 0.9, l) + 0.24 * rib + 0.08 * sign(off) * detail(0.2, thin);
    o.lum *= 1.0 - 0.45 * smoothstep(0.75, 1.0, o.edge) * detail(0.12, thin);
    o.tilt = -way; o.blade = size > pad * 6.0;
  }
  return o;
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

// Some sage is purple, and some has cream edges.
vec3 herbsTone(int kind, vec3 rgb) { return kind == 73 && fract(herbsRow * 2.17) < 0.36 ? mix(rgb, vec3(0.72, 0.54, 0.76), 0.7) : rgb; }
void herbsVariegate(int kind, inout Herb o) {
  if (kind == 73 && fract(herbsRow * 2.17) > 0.7 && o.blade) o.rgb = mix(o.rgb, vec3(0.92, 0.95, 0.56), smoothstep(0.45, 0.75, o.edge));
}
void herbsInk(Herb o, float way, float near, float light, inout Ink ink) {
  ink.front = near;
  ink.c = vec4(o.lum * light, o.blade ? VEIN : STROKE, 0.0, (way + o.tilt) / 3.14159 + 4.0);
  ink.rgb = o.rgb;
}

bool herbsPlant(vec2 q, int kind, float h, float row, float pad, vec3 rgb, float dry, inout Ink ink) {
  if (kind < 70) return false;
  herbsRow = row;
  if (q.y < 0.0 || q.y > h * 1.05 + 0.1) return true; // clear of the plant
  float summer = smoothstep(0.1, 0.4, uSeason.y);
  if (kind <= 73) {
    int many = kind == 70 ? 14 : kind == 71 ? 9 : 8;
    vec3 tone = herbsTone(kind, rgb);
    float shade = 1.0;
    for (int i = 0; i < 14; i++) { // nearest first, so the first one hit is the one you see
      if (i >= many) break;
      float f = float(i), r = hash(vec2(f, row)), near = 1.0 - f / float(many), a = fract(f * 0.618 + row) * 2.0 - 1.0;
      float tall = h * (1.0 - 0.36 * near - 0.12 * r); // the ones in front lean towards you
      vec2 way;
      if (kind == 70) way = vec2(a * 0.27, tall * (0.95 - 0.55 * a * a));
      else if (kind == 71) way = vec2(a * 0.19, tall * (0.95 - 0.3 * a * a));
      else if (kind == 72) way = vec2(a * 0.16, tall * (1.0 - 0.2 * a * a));
      else way = vec2(a * 0.2, tall * (0.88 - 0.36 * a * a));
      vec3 l = herbsOn(q, vec2(a * (kind == 72 ? 0.07 : 0.03), 0.0), way, kind == 70 ? 0.035 : 0.02);
      float len = length(way), v = (1.0 - l.x) * len;
      if (l.x < 0.0 || v < -0.1 || abs(l.y) > 0.11) continue;
      Herb o = herbsShoot(kind, l.y, v, r > 0.35 || kind == 70 ? summer : 0.0, r, pad, tone * (0.88 + 0.24 * r));
      if (o.edge > 1.0) { shade *= mix(1.0 - 0.38 * detail(kind == 70 ? 0.006 : 0.014, pad), 1.0, smoothstep(1.0, 1.7, o.edge)); continue; } // leaves cast a dark rim on those behind
      herbsVariegate(kind, o);
      herbsInk(o, herbsWay(way, l), near, max(shade, 0.3) * (kind == 70 ? 1.35 : kind == 72 ? 1.12 : 1.0) * (0.8 + 0.3 * near) * (0.65 + 0.35 * smoothstep(0.0, 0.5, l.x)), ink);
      break;
    }
  } else if (kind == 74) { // parsley
    bool curly = herbsCurly();
    for (int i = 0; i < 13; i++) {
      float f = float(i), d = row + f * 2.4 - turn, r = hash(vec2(f, row)), young = f / 12.0, c = cos(d), n = -sin(d) + 0.3 * r;
      if (n < ink.front) continue;
      float size = 0.066 + 0.018 * r;
      vec2 way = vec2(c * mix(0.2, 0.06, young), h * mix(0.42, 0.86, young) - 0.07 * n - 0.02);
      vec2 d_ = q - way;
      if (abs(d_.x) < size * 1.3 && d_.y > -size * 0.6 && d_.y < size * 1.4) {
        float lean = c * 0.5 * (1.0 - young), cs = cos(lean), sn = sin(lean);
        Herb o = herbsParsley(vec2(d_.x * cs - d_.y * sn, d_.x * sn + d_.y * cs), size, curly, r, pad, rgb * (0.86 + 0.24 * r) * (curly ? vec3(1.0) : vec3(0.86, 0.96, 0.8)));
        if (o.edge < 1.0) { herbsInk(o, curly ? 0.0 : 1.571 - lean, n, 0.86 + 0.18 * n, ink); continue; }
      }
      vec3 l = herbsOn(q, vec2(c * 0.01, 0.0), way, 0.02);
      if (l.x > 0.0 && l.x < 1.0 && abs(l.y) < max(0.0028, pad * 0.5)) { ink.front = n; ink.c = vec4(0.46 + 0.1 * n, STROKE, 0.0, herbsWay(way, l) / 3.14159 + 4.0); ink.rgb = rgb * vec3(1.15, 1.0, 0.95); }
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
  Herb o = Herb(9.0, 0.0, 0.0, green, false);
  vec3 stalk = vec3(0.7, 0.86, 0.6);
  float foot = -1.6; // how far down its stalk shows
  if (kind <= 73) {
    float unit = kind == 70 ? 0.036 : 0.05; // metres, so it matches the leaves on the plant
    o = herbsShoot(kind, -k.x * unit, (1.0 - k.y) * unit, kind == 73 ? 0.0 : smoothstep(0.1, 0.4, uSeason.y), 0.4, thin * unit, herbsTone(kind, rgb));
    herbsVariegate(kind, o);
    if (k.y < -1.4) o.edge = 9.0;
    o.lum = o.lum * 1.1 + 0.06;
    foot = 1.0;
  } else if (kind == 74) { o = herbsParsley(k + vec2(0.0, 0.4), 1.2, herbsCurly(), 0.3, thin, rgb); o.lum += 0.06; foot = -0.4; }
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
  if (inside > 1.0 && k.y < foot && k.y > -3.55 && s < 1.0 && kind > 73) { inside = 0.9; lum = 0.55; rgb = stalk; }
  return true;
}`;
