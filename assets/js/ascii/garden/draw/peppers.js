// Habaneros, cayennes, shishitos, poblanos and Thai chilies: how each bush and its pods are drawn.
// Leaves and lines come from fruiting.js. The first branches end where the pods hang, so they use the
// same angles as the slots in crops.js, where s is row / 37.
export default `
vec2 peppersAt; // set by peppersPlant, read by peppersFruit
float peppersRow, peppersPad;

float peppersBump(float x, float at, float w) { float d = (x - at) / w; return exp(-d * d); }
// Inside below 1, then grows evenly, so that the dark outline is one character wide on thin pods too.
float peppersIn(float x, float w) { return x < w ? x / w : 1.0 + x - w; }
// A number for each pod, so that no two on a plant are the same.
float peppersSeed(vec2 k) {
  float best = 1e3, slot = 0.0;
  for (int i = 0; i < 6; i++) {
    vec2 d = peppersAt - vFruit[i].xy - k * max(vFruit[i].z, peppersPad * 1.1);
    float off = vFruit[i].z <= peppersPad * 0.5 ? 1e3 : dot(d, d);
    if (off < best) { best = off; slot = float(i); }
  }
  return peppersRow + 1.9 * slot;
}
// A small star of a flower, nodding from a bent stalk.
void peppersBloom(vec2 q, vec2 at, float r, float pad, vec3 rgb, inout Ink ink) {
  frLine(q, at + vec2(-0.6, 2.6) * r, at, 0.5 * r, 0.004, pad, 0.6, vec3(0.7, 0.85, 0.5), 1.4, ink);
  vec2 d = (q - at) / max(r, pad * 1.3) * vec2(1.3, 0.9);
  float len = length(d);
  if (len > 1.1 || d.y > 0.45) return;
  float a = atan(d.x, -d.y + 1e-5), petal = 0.5 + 0.5 * cos(a * 4.4);
  if (len > 0.5 + 0.6 * petal) return;
  float eye_ = smoothstep(0.42, 0.22, length(d + vec2(0.0, 0.42)));
  ink.c = vec4(0.98 - 0.28 * smoothstep(0.1, 0.5, d.y) - 0.12 * eye_, PETAL, 0.0, 0.5);
  ink.rgb = mix(rgb, vec3(0.84, 0.84, 0.42), eye_ * 0.8); ink.front = 1.4;
}

bool peppersPlant(vec2 q, int kind, float h, float row, float pad, vec3 rgb, float dry, inout Ink ink) {
  if (kind < 90 || kind > 94) return false;
  float size = max(vHow.x, 0.05);
  peppersAt = q * size; peppersPad = pad * size; peppersRow = row;
  bool tiny = kind == 94;
  // leaf length, its half width, height of the fork, how far above a pod's centre its stalk is tied
  vec4 form = kind == 90 ? vec4(0.155, 0.045, 0.3, 0.075) : kind == 91 ? vec4(0.165, 0.025, 0.3, 0.095)
    : kind == 92 ? vec4(0.145, 0.034, 0.28, 0.09) : kind == 93 ? vec4(0.265, 0.08, 0.32, 0.12) : vec4(0.12, 0.034, 0.16, -0.045);
  vec3 blade = kind == 90 ? vec3(0.6, 0.85, 2.67) : kind == 91 ? vec3(0.8, 1.1, 3.64) : kind == 93 ? vec3(0.62, 0.9, 2.79) : vec3(0.72, 0.95, 2.95);
  float purple = smoothstep(0.0, 0.1, own.b - own.r) * (1.0 - dry), gap = kind == 93 ? 2.1 : 1.9;
  int bearing = kind == 93 ? 5 : 6;
  vec3 wood = mix(rgb * vec3(0.95, 0.95, 0.8), vec3(0.56, 0.4, 0.62), 0.6 * purple);
  vec2 fork = vec2(0.0, h * form.z), nodes[6];
  stem(q, 0.0, tiny ? 0.009 : 0.013, fork.y + 0.02, pad, wood, 0.0, ink);
  for (int i = 0; i < 14; i++) {
    float f = float(i), r = fract(f * 0.618 + row * 0.37), k = (f - 5.0) / 8.0, d = row + f * 2.4 - turn;
    vec2 at, from = fork;
    if (i < bearing) {
      d = row * 8.0 / 37.0 + f * gap - turn;
      at = vFruit[i].xy / size + vec2(0.0, form.w);
      nodes[i] = at;
      k = clamp(at.y / h, 0.0, 1.0);
    } else {
      at = tiny ? vec2(cos(d) * 0.21 * sqrt(1.1 - k), h * (0.24 + 0.6 * k)) : vec2(cos(d) * (0.17 - 0.09 * k), h * (0.42 + 0.54 * k));
      vec2 up = nodes[(i - bearing) % bearing];
      if (up.y < at.y) from = mix(fork, up, 0.55); // branches fork again
    }
    frLine(q, from, at, 0.012, 0.0065 - 0.002 * step(5.5, f), pad, 0.46, wood, -1.2, ink);
    vec2 off = abs(q - at);
    if (off.x > form.x * 1.25 || off.y > form.x * 1.35) continue;
    for (int j = 0; j < 4; j++) { // leaves around the joint
      if (j > 2 && !tiny) break;
      float g = float(j), e = d + (g - 1.0) * 1.9 + 0.5 * (r - 0.5), side = cos(e), near = -sin(e), v = fract(r + g * 0.38);
      vec2 way = normalize(vec2(side + 0.05, (tiny ? 0.25 + 0.7 * v : 0.12 + 0.35 * v) + 0.3 * k - (tiny ? 0.55 : 0.85) * max(near, 0.0) - 0.25 * abs(side) - 0.7 * dry));
      float len = form.x * (0.78 + 0.34 * v) * (0.7 + 0.3 * abs(side)) * (g == 1.0 ? 1.0 : 0.82), was = ink.front, shade = 0.62 + 0.24 * smoothstep(-0.5, 0.6, near) + 0.24 * smoothstep(-0.6, 0.9, k);
      near = near * 0.7 + 0.25 * k;
      frBlade(q, at, way, len, form.y * (0.85 + 0.25 * v) * (g == 1.0 ? 1.0 : 0.85), blade, 0.32, kind == 90 ? 7.0 : 6.0, 0.0, 0.0, near, pad, mix(rgb, vec3(0.5, 0.42, 0.56), 0.35 * purple) * (0.84 + 0.28 * v) * mix(vec3(0.82, 0.96, 1.0), vec3(1.0), shade), kind == 90 ? 0.06 : 0.14, ink);
      if (ink.front != was) ink.c.x *= shade; // darker inside the bush
      if (kind == 90 && ink.front != was) { // habanero leaves are puckered between the veins
        vec2 p = (q - at) / 0.03;
        ink.c.x += 0.09 * sin(p.x * 2.0 + p.y) * sin(p.y * 2.3 - p.x * 0.7) * detail(0.02, pad);
      }
    }
  }
  if (dry < 0.3) for (int i = 0; i < 3; i++) {
    float f = float(i);
    peppersBloom(q, vec2((tiny ? 0.15 : 0.13) * cos(row * 2.0 + f * 2.3 - turn), h * (tiny ? 0.66 + 0.1 * f : 0.6 + 0.13 * f)), tiny ? 0.014 : 0.019, pad, mix(vec3(1.0, 0.98, 0.93), vec3(0.8, 0.62, 0.95), purple), ink);
  }
  return true;
}

// k: position in units of the fruit's size. inside < 1 is part of the fruit. thin: one character, in the same units.
bool peppersFruit(vec2 k, int kind, float thin, float shine, vec3 green, inout float inside, inout float lum, inout vec3 rgb, inout float skin) {
  if (kind < 90 || kind > 94) return false;
  float seed = peppersSeed(k), vary = fract(seed * 0.731), bent = sin(seed * 3.0), fine = detail(0.3, thin);
  vec3 stalk = green * vec3(0.95, 1.12, 0.85);
  if (kind == 90) { // habanero: a wrinkled lantern, full shoulders, a waist, and a pinched point
    float t = (0.95 - k.y) / 2.5, x = k.x - 0.3 * bent * t * t;
    float w = 0.93 * peppersBump(t, 0.25, 0.24) + (0.5 + 0.14 * vary) * peppersBump(t, 0.63, 0.17) + 0.09 * smoothstep(1.02, 0.9, t);
    w *= pow(smoothstep(-0.02, 0.16, t), 0.5) * (1.0 + 0.045 * sin(t * 17.0 + seed + (x < 0.0 ? 2.0 : 0.0)) * detail(0.5, thin));
    float v = x / max(w, 0.05), v_ = v + 0.16 * sin(t * 8.0 + seed);
    inside = t < 0.0 || t > 1.0 ? 9.0 : peppersIn(abs(x), max(w, thin * 0.5));
    float crease = max(peppersBump(v_, -0.3, 0.13), peppersBump(v_, 0.42, 0.13)) * smoothstep(0.02, 0.2, t) * smoothstep(0.95, 0.7, t);
    float gloss = (peppersBump(v_, -0.56, 0.13) + peppersBump(v_, 0.06, 0.16)) * (peppersBump(t, 0.24, 0.13) + 0.75 * peppersBump(t, 0.6, 0.1));
    lum = 0.72 + 0.14 * smoothstep(0.7, -0.6, v) - 0.34 * crease * fine - 0.16 * peppersBump(t, 0.46, 0.07) + 0.3 * gloss * fine;
    rgb = mix(rgb * mix(vec3(1.0), vec3(0.92, 0.7, 0.7), crease * fine), vec3(1.0, 0.96, 0.86), 0.5 * gloss * fine);
    if (length((k - vec2(0.0, 0.87)) / vec2(0.36, 0.15)) < 1.0 || frStalk(k, 0.9, 2.0, 0.4 * bent, 0.09, thin)) { inside = 0.5; rgb = stalk; lum = 0.74; }
  } else if (kind == 91) { // cayenne: long, thin and crinkled, curling towards a fine point
    float t = (1.35 - k.y) / 4.75, u = clamp(t, 0.0, 1.0), curl = (bent < 0.0 ? -1.0 : 1.0) * (0.7 + 1.1 * vary);
    float x = k.x - curl * u * u * u - 0.2 * sin(u * 7.0 + seed) * u, slope = (3.0 * curl * u * u + 1.4 * cos(u * 7.0 + seed) * u) / 4.75;
    float w = 0.37 * pow(1.0 - u, 0.55) * smoothstep(-0.03, 0.06, t) * (1.0 + 0.13 * sin(u * 30.0 + seed + (x < 0.0 ? 1.7 : 0.0)) * detail(0.35, thin)) * sqrt(1.0 + slope * slope);
    float v = x / max(w, 0.04);
    inside = t < 0.0 || t > 1.0 ? 9.0 : peppersIn(abs(x), max(w, thin * 0.62));
    float fold = 0.5 + 0.5 * sin(u * 30.0 + 2.2 * v + seed), gloss = peppersBump(v, -0.3, 0.3) * smoothstep(0.02, 0.1, t) * smoothstep(0.95, 0.75, t);
    lum = 0.74 + 0.12 * smoothstep(0.8, -0.6, v) - 0.2 * fold * detail(0.32, thin) + 0.3 * gloss * (0.4 + 0.6 * (1.0 - fold)) * detail(0.25, thin);
    rgb = mix(rgb, vec3(1.0, 0.93, 0.84), 0.5 * gloss * (1.0 - fold) * detail(0.25, thin));
    if (k.y > 1.2 && k.y < 1.62 && abs(k.x) < 0.4 - 0.45 * (k.y - 1.2) || frStalk(k, 1.5, 2.5, 0.5 * bent, 0.1, thin)) { inside = 0.5; rgb = stalk; lum = 0.74; }
  } else if (kind == 92) { // shishito: a furrowed finger with a blunt, folded end like a lion's muzzle
    float t = (1.25 - k.y) / 3.9, u = clamp(t, 0.0, 1.0), bow = 0.55 * bent, x = k.x - bow * u * u;
    float w = (0.4 + 0.12 * peppersBump(u, 0.3, 0.25) + 0.13 * peppersBump(u, 0.88, 0.1)) * pow(smoothstep(-0.02, 0.1, t), 0.6);
    w *= 1.0 + 0.09 * sin(u * 19.0 + seed + (x < 0.0 ? 2.0 : 0.0)) * detail(0.5, thin);
    float v = x / max(w, 0.05), v_ = v + 0.22 * sin(u * 9.0 + seed) + 0.1 * sin(u * 23.0 - seed), end = 1.0 - 0.1 * v * v * v * v - 0.1 * peppersBump(v, 0.05, 0.26);
    inside = t < 0.0 || t > end + 0.05 ? 9.0 : max(peppersIn(abs(x), w), 1.0 + (t - end) * 3.9);
    float furrow = max(peppersBump(v_, -0.28, 0.13), peppersBump(v_, 0.4, 0.13)) * smoothstep(0.04, 0.16, t) * (0.6 + 0.4 * sin(u * 13.0 + seed + 2.0 * v)), pleat = 0.5 + 0.5 * sin(u * 24.0 + 3.0 * v_ + seed);
    float gloss = (peppersBump(v_, -0.6, 0.15) + peppersBump(v_, 0.05, 0.17)) * smoothstep(0.03, 0.14, t) * (0.35 + 0.65 * pleat);
    float nose = peppersBump(v, 0.0, 0.3) * peppersBump(u, 0.9, 0.05);
    lum = 0.74 + 0.1 * smoothstep(0.8, -0.6, v) - 0.36 * furrow * fine - 0.17 * (1.0 - pleat) * fine + 0.26 * gloss * fine - 0.4 * nose * fine;
    rgb = mix(rgb * mix(vec3(1.0), vec3(0.5, 0.78, 0.6), furrow * fine), vec3(0.97, 1.0, 0.8), 0.5 * gloss * fine);
    if (k.y > 1.08 && k.y < 1.42 && abs(k.x) < 0.46 - 0.6 * (k.y - 1.08) || frStalk(k, 1.35, 2.5, 0.6 * bent, 0.12, thin)) { inside = 0.5; rgb = stalk * vec3(0.8, 0.95, 0.75); lum = 0.72; }
  } else if (kind == 93) { // poblano: a flattened heart, broad shoulders around a sunken stalk, drawn out to a point
    float top = 0.86 + 0.16 * peppersBump(abs(k.x), 0.5, 0.28), t = (top - k.y) / (top + 1.75), u = clamp(t, 0.0, 1.0), x = k.x - 0.35 * bent * u * u;
    float w = 1.08 * pow(1.0 - u, 0.72) * (1.0 + 0.32 * u) * pow(smoothstep(-0.03, 0.17, t), 0.45) * (1.0 + 0.03 * sin(u * 9.0 + seed)), v = x / max(w, 0.05);
    inside = t < 0.0 || t > 1.0 ? 9.0 : peppersIn(abs(x), max(w, thin * 0.5));
    float dent = peppersBump(v + 0.12 * sin(u * 4.0 + seed), 0.16, 0.13) * smoothstep(0.05, 0.25, t) * smoothstep(0.85, 0.5, t);
    float gloss = peppersBump(v, -0.45, 0.17) * smoothstep(0.05, 0.16, t) * smoothstep(0.75, 0.4, t) + 0.6 * peppersBump(v, 0.52, 0.12) * smoothstep(0.08, 0.2, t) * smoothstep(0.6, 0.35, t);
    float edge = peppersBump(abs(v), 0.9, 0.12) * detail(0.16, thin); // light catches the edge, so a dark pod keeps its shape
    lum = 0.68 + 0.1 * smoothstep(0.7, -0.6, v) - 0.24 * dent * fine + 0.4 * gloss * fine + 0.32 * edge;
    rgb = mix(rgb, vec3(0.9, 1.0, 0.92), min(0.62 * gloss * fine + 0.2 * edge, 0.8));
    if (length((k - vec2(0.0, 0.84)) / vec2(0.34, 0.13)) < 1.0 || frStalk(k, 0.86, 1.9, 0.35 * bent, 0.13, thin)) { inside = 0.5; rgb = stalk; lum = 0.78; }
  } else { // Thai chili: a tuft of slim pods standing up, not all ripe at once
    vec3 ripe = rgb;
    for (int i = 0; i < 4; i++) {
      float f = float(i), r = fract(f * 0.618 + seed * 0.37), lean = (f - 1.5) * 0.25 + 0.24 * (r - 0.5), len = 1.45 + 0.75 * r;
      vec2 way = vec2(sin(lean), cos(lean)), d = k - vec2((f - 1.5) * 0.22, -1.15);
      float s = dot(d, way), v = d.x * way.y - d.y * way.x, t = (s - 0.55) / len;
      if (s < 0.0 || t > 1.0) continue;
      if (t < 0.0) { if (abs(v) < max(0.07, thin * 0.5) && inside > 1.0) { inside = 0.5; rgb = stalk; lum = 0.66; } continue; }
      float w = max(0.31 * pow(smoothstep(-0.08, 0.12, t), 0.6) * pow(1.0 - t, 0.6), thin * 0.5), in_ = peppersIn(abs(v), w);
      if (in_ > 1.0) { if (inside > 1.0) inside = min(inside, in_); continue; }
      inside = min(in_, 0.8);
      float gloss = peppersBump(v / w, -0.35, 0.28) * smoothstep(0.1, 0.25, t) * smoothstep(0.9, 0.6, t) * detail(0.2, thin);
      lum = 0.88 - 0.4 * smoothstep(0.5, 1.0, in_) * detail(0.12, thin) - 0.08 * mod(f, 2.0) + 0.2 * gloss;
      rgb = mix(ripe, vec3(0.66, 0.84, 0.4), r > 0.8 ? 0.8 : 0.0);
      rgb = mix(mix(rgb, stalk, smoothstep(0.1, 0.06, t)), vec3(1.0, 0.95, 0.86), 0.5 * gloss);
    }
  }
  return true;
}`;
