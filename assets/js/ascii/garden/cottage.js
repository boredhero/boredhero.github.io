// The cottage at the end of the walk: grey shingles, white trim, a teal door and window boxes.
// Used by scenes/garden.js, which declares box(), cellSpan(), stripe(), paint() and eye first.
export default `
const vec3 TRIM = vec3(0.98, 0.94, 0.92), TEAL = vec3(0.34, 0.68, 0.68);
float cottageDay() { return clamp(uSky.y + 0.55 * uSky.x + 0.5 * uSky.z, 0.0, 1.0); }
float cottageLit(float day) { return mix(0.74 + 0.14 * uMoonBeam.w, 1.12, day); }

// Overlapping shingles. k: along the wall and up, in metres. round_: 1 for the scalloped ones in the gable
void shingles(vec2 k, vec2 span, float lit, float round_, inout vec4 c) {
  float row = k.y / 0.17, r = floor(row), up = fract(row);
  float x = k.x / 0.21 + 0.5 * mod(r, 2.0) + 0.22 * (hash(vec2(r, 7.0)) - 0.5), id = floor(x), across = fract(x) - 0.5;
  float fine = smoothstep(0.17, 0.07, span.y), s = hash(vec2(id, r + 3.0));
  float hem = round_ * 0.75 * (1.0 - sqrt(max(1.0 - 3.6 * across * across, 0.0))) + 0.1 * (s - 0.5) * (1.0 - round_); // the lower edge
  float under = smoothstep(hem + 0.24, hem + 0.02, up), gap = smoothstep(0.4, 0.48, abs(across)) * (1.0 - round_ * 0.6);
  float grain = noise(vec2(k.x * 34.0, k.y * 5.0 + s * 20.0));
  float lum = 0.5 + 0.2 * s + 0.12 * (grain - 0.5) + 0.1 * smoothstep(hem + 0.2, hem + 0.5, up) * (1.0 - up);
  c = vec4(mix(0.55, lum * (1.0 - 0.6 * max(under, 0.75 * gap)), fine) * lit, ROOF, 0.0, 0.0);
  paint(mix(mix(vec3(0.66, 0.64, 0.7), vec3(0.8, 0.74, 0.74), s), vec3(0.62, 0.68, 0.76), step(0.82, s) * 0.7), 0.9);
}

// Panes with curtains. d: from the middle, h: half its size. Warm at night, cool sky by day
void panes(vec2 d, vec2 h, vec2 bars, float pad, float day, inout vec4 c) {
  vec2 cut = abs(fract(d / (2.0 * h) * bars + 0.5 * bars) - 0.5) * 2.0 * h / bars; // distance from the middle of a pane
  vec2 half_ = h / bars;
  if (h.x - abs(d.x) > 0.02 && half_.x - cut.x < max(0.014, pad * 0.45) || half_.y - cut.y < max(0.014, pad * 0.6)) { c = vec4(0.72 * cottageLit(day), SOLID, 0.0, 0.0); paint(TRIM, 0.9); return; }
  float up = d.y / h.y, side = abs(d.x) / h.x, drape = 0.74 - 0.2 * up * up * sign(up); // tied back below the middle
  if (side > drape) {
    float fold = 0.5 + 0.5 * cos(d.x / h.x * 26.0 + up * 2.0 * sign(d.x));
    c = vec4((0.5 + 0.26 * fold) * mix(1.0, 0.95, day), LIGHT, 0.35 * (1.0 - day), 0.0);
    paint(mix(vec3(1.0, 0.74, 0.56), vec3(0.96, 0.84, 0.86), day), 0.9);
  } else {
    float gleam = smoothstep(0.12, 0.0, abs(fract((d.x + d.y * 0.7) * 1.6 + eye.x * 0.12) - 0.5) - 0.06) * day;
    c = vec4(mix(0.96 - 0.12 * up * up, 0.34 + 0.12 * up + 0.4 * gleam, day), LIGHT, mix(0.85, 0.05, day), 0.0);
    paint(mix(vec3(1.0, 0.8, 0.5), vec3(0.56, 0.7, 0.92), day), 0.8);
  }
}

// A box of flowers under a window. d: from the middle of its top edge
bool flowerBox(vec2 d, float side, float pad, float lit, inout vec4 c) {
  if (abs(d.x) > 0.66 || d.y > 0.26 || d.y < -0.34) return false;
  float cold = uSeason.w, bushy = 0.1 + 0.11 * noise(vec2(d.x * 9.0 + side * 5.0, 2.0)) * (1.0 - 0.5 * cold);
  float trail = 0.05 + 0.24 * smoothstep(0.45, 0.8, noise(vec2(d.x * 13.0 + side * 9.0, 7.0))) * (1.0 - cold);
  bool leaf_ = abs(d.x) < 0.6 && d.y < bushy && d.y > -trail;
  if (leaf_) {
    vec2 g = d / max(vec2(0.055, 0.06), pad * vec2(1.3, 2.0)), id = floor(g), f = fract(g) - 0.5;
    float s = hash(id + side * 11.0 + 40.0);
    if (s > mix(0.52, 0.86, cold) && length(f) < 0.46) {
      float pick = hash(id + side * 3.0 + 9.0);
      vec3 summer = pick < 0.4 ? vec3(1.0, 0.42, 0.52) : pick < 0.7 ? vec3(1.0, 0.92, 0.94) : vec3(0.76, 0.56, 1.0);
      vec3 bloom = uSeason.x > 0.5 ? (pick < 0.5 ? vec3(1.0, 0.86, 0.4) : vec3(0.8, 0.66, 1.0)) : uSeason.z > 0.5 ? (pick < 0.6 ? vec3(1.0, 0.6, 0.28) : vec3(0.8, 0.36, 0.5)) : cold > 0.5 ? vec3(0.96, 0.3, 0.32) : summer;
      c = vec4(0.9 * min(lit + 0.15, 1.0), PETAL, 0.0, 0.0); paint(bloom, 1.0);
    } else { c = vec4((0.36 + 0.34 * s) * lit, STROKE, 0.0, 0.5 + (s - 0.5) * 1.5); paint(mix(vec3(0.42, 0.7, 0.4), vec3(0.62, 0.84, 0.46), s), 0.95); }
    if (cold > 0.5 && d.y > bushy - 0.05) { c = vec4(0.85 * lit, SNOW, 0.0, 0.0); paint(vec3(0.94, 0.95, 1.0), 0.95); }
    return true;
  }
  if (abs(d.x) < 0.58 && d.y < 0.0 && d.y > -0.2) { c = vec4((0.78 - 0.3 * smoothstep(-0.12, -0.2, d.y) - 0.3 * step(0.0, d.y + 0.03)) * lit, WOOD, 0.0, 0.0); paint(TRIM, 0.9); return true; }
  return false;
}

// The front wall, painted from the outermost things inwards. q: metres across and up
void front(vec2 q, vec2 span, float pad, float day, inout vec4 c) {
  float lit = cottageLit(day), x = abs(q.x);
  vec2 l = vec2(x - 0.92, q.y - 1.78); // lanterns
  if (abs(l.x) < 0.075 && abs(l.y) < 0.13) { bool cage = abs(l.y) > 0.09 || abs(l.x) > max(0.045, 0.075 - pad); c = vec4(cage ? 0.3 : mix(1.0, 0.6, day), cage ? SOLID : LIGHT, cage ? 0.0 : 0.9 * (1.0 - 0.8 * day), 0.0); paint(cage ? vec3(0.5, 0.44, 0.5) : vec3(1.0, 0.82, 0.5), 0.9); return; }
  if (x < 0.66 && q.y < 2.3) { // the door and its frame
    if (x > 0.5 || q.y > 2.14) { c = vec4((0.8 - 0.3 * smoothstep(0.03, 0.0, abs(x - 0.51)) - 0.16 * step(2.26, q.y)) * lit, WOOD, 0.0, 0.0); paint(TRIM, 0.9); return; }
    vec2 light_ = vec2(q.x, q.y - 1.7), knob = vec2(q.x - 0.4, q.y - 1.06);
    if (length(knob) < max(0.032, pad * 0.7)) { c = vec4(0.95, SPARK, 0.1, 0.0); paint(vec3(1.0, 0.82, 0.4), 1.0); return; }
    if (abs(light_.x) < 0.3 && abs(light_.y) < 0.29) { panes(light_, vec2(0.3, 0.29), vec2(3.0, 2.0), pad, day, c); return; }
    vec2 panel = vec2(abs(x - 0.22) - 0.155, abs(q.y - 0.74) - 0.45);
    float edge = max(panel.x, panel.y);
    c = vec4((0.56 + 0.08 * noise(vec2(q.x * 40.0, q.y * 4.0)) - 0.3 * smoothstep(0.035, 0.0, abs(edge)) + 0.12 * step(edge, -0.05)) * lit, WOOD, 0.0, 0.0);
    paint(TEAL, 0.95); return;
  }
  vec2 w = vec2(x - 2.1, q.y - 1.5);
  if (flowerBox(vec2(w.x, q.y - 0.94), sign(q.x), pad, lit, c)) return;
  if (abs(w.x) < 0.5 && abs(w.y) < 0.58) {
    if (abs(w.x) < 0.42 && abs(w.y) < 0.5) panes(w, vec2(0.42, 0.5), vec2(2.0, 3.0), pad, day, c);
    else { c = vec4((0.82 - 0.2 * step(0.0, -w.y)) * lit, WOOD, 0.0, 0.0); paint(TRIM, 0.9); }
    return;
  }
  if (abs(w.x) < 0.76 && abs(w.y) < 0.56) { // shutters
    float slat = stripe(q.y / 0.075, span.y / 0.075, 0.35), rim = max(step(0.71, abs(w.x)) + step(abs(w.x), 0.55), step(0.5, abs(w.y)));
    c = vec4((0.62 - 0.32 * slat * (1.0 - rim)) * lit, WOOD, 0.0, 0.0); paint(TEAL, 0.95); return;
  }
  if (x > 3.24) { c = vec4((0.78 - 0.3 * smoothstep(0.03, 0.0, x - 3.24)) * lit, WOOD, 0.0, 0.0); paint(TRIM, 0.9); return; }
  if (q.y < 0.24) { // stone footing
    vec2 k = vec2(q.x * 3.2 + 0.5 * step(0.12, q.y), q.y / 0.12); float s = hash(floor(k));
    c = vec4((0.36 + 0.24 * s) * (1.0 - 0.5 * smoothstep(0.4, 0.48, abs(fract(k.x) - 0.5))) * lit, BRICK, 0.0, 0.0); paint(vec3(0.7, 0.68, 0.72), 0.9); return;
  }
  shingles(q, span, lit, 0.0, c);
  float glow = (1.0 - day) * (exp(-2.0 * max(length(max(abs(w) - vec2(0.42, 0.5), 0.0)), 0.0)) + 0.8 * exp(-9.0 * dot(l, l)));
  c.x *= 1.0 + 0.75 * glow; dye.rgb = mix(dye.rgb * mix(vec3(0.84, 0.86, 1.08), vec3(1.0), day), vec3(1.0, 0.74, 0.5), 0.6 * glow);
}

bool cottage(vec3 rd, float cell, inout float best) {
  if (eye.z + rd.z * best < 50.0 || rd.z < 0.0 && eye.z < 50.0) return false;
  bool hit = false;
  float day = cottageDay(), lit = cottageLit(day);
  vec3 n; vec4 c = vec4(0);
  if (box(rd, vec3(0.0, 1.35, 54.0), vec3(3.4, 1.35, 1.6), best, n)) {
    vec3 q = eye + rd * best, span = cellSpan(rd, best, n);
    if (n.z < -0.5) front(q.xy, span.xy, cell * best, day, c);
    else shingles(q.zy, span.zy, lit * 0.86, 0.0, c);
    hit = true;
  }
  if (box(rd, vec3(0.0, 0.06, 52.16), vec3(0.86, 0.06, 0.24), best, n)) { // a stone step
    vec3 q = eye + rd * best;
    c = vec4((n.y > 0.5 ? 0.66 : 0.4) * (0.85 + 0.3 * noise(q.xz * 14.0)) * lit, BRICK, 0.0, 0.0); paint(vec3(0.76, 0.74, 0.78), 0.9);
    if (uSeason.w > 0.5 && n.y > 0.5) { c.x = 0.8 * lit; paint(vec3(0.94, 0.95, 1.0), 0.9); }
    hit = true;
  }
  float t = (52.3 - eye.z) / rd.z;
  if (t > 0.0 && t < best + 2.0) { // the gable
    vec3 q = eye + rd * t;
    float ridge = 4.7 - abs(q.x) * 0.56, in_ = (ridge - q.y) * 0.873, pad = cell * t, lace = 0.24 + 0.075 * abs(sin(q.x * 11.5));
    if (abs(q.x) < 3.8 && (q.y > 2.6 && in_ > 0.0 || in_ > -uPack * (0.11 + 0.09 * noise(vec2(q.x * 1.8, 7.0))) && in_ < lace)) {
      best = min(best, t); hit = true;
      vec2 a = vec2(q.x, q.y - 3.52);
      bool trim = in_ < lace, attic = abs(a.x) < 0.42 && a.y > -0.44 && length(vec2(a.x, max(a.y, 0.0))) < 0.42;
      if (trim) { // carved boards, with a row of little holes
        float hole = length(vec2((fract(q.x * 11.5 / 3.14159) - 0.5) * 0.273, in_ - 0.21));
        c = vec4((hole < 0.036 && pad < 0.03 ? 0.26 : in_ < 0.1 ? 0.92 : 0.76) * lit, WOOD, 0.0, 0.0); paint(TRIM, 0.95);
        if (uSeason.w > 0.5 && in_ < 0.1 || in_ < uPack * (0.12 + 0.07 * noise(vec2(q.x * 4.2, 5.0)))) { c = vec4(0.94 * lit, SNOW, 0.0, 0.0); paint(vec3(0.95, 0.96, 1.0), 0.95); }
      } else if (attic) {
        if (abs(a.x) < 0.33 && a.y > -0.36 && length(vec2(a.x, max(a.y, 0.0))) < 0.33) panes(a, vec2(0.33, 0.36), vec2(2.0, 2.0), pad, day, c);
        else { c = vec4(0.82 * lit, WOOD, 0.0, 0.0); paint(TRIM, 0.9); }
      } else if (q.y < 2.74) { c = vec4((q.y < 2.63 ? 0.4 : 0.84) * lit, WOOD, 0.0, 0.0); paint(TRIM, 0.9); }
      else {
        shingles(q.xy, cellSpan(rd, t, vec3(0, 0, 1)).xy, lit * 0.95, 1.0, c);
        c.x *= 0.62 + 0.38 * smoothstep(lace, lace + 0.22, in_); // the eaves' shade
        dye.rgb *= vec3(0.98, 0.86, 0.96);
      }
    }
  }
  for (int i = 0; i < 2; i++) { // the roof, sloping away on either side
    float s = i == 0 ? -1.0 : 1.0, den = rd.y + rd.x * s * 0.56;
    if (abs(den) < 1e-4) continue;
    t = (4.7 - eye.y - eye.x * s * 0.56) / den;
    vec3 q = eye + rd * t;
    if (t < 0.05 || t > best || q.x * s < 0.0 || q.x * s > 3.8 || q.z < 52.3 || q.z > 55.9) continue;
    best = t; hit = true;
    shingles(vec2(q.z, -q.x * s * 1.146), cellSpan(rd, t, normalize(vec3(s * 0.56, 1.0, 0.0))).zx, lit * 0.8, 0.0, c);
    float snow = max(uSeason.w, uPack) * smoothstep(0.24 - uPack * 0.25, 0.4 - uPack * 0.25, noise(q.xz * vec2(1.4, 1.1) + 7.0)), moss = (1.0 - uSeason.w) * smoothstep(0.62, 0.76, noise(q.xz * 2.1));
    dye.rgb = mix(dye.rgb * vec3(0.86, 0.74, 0.82), vec3(0.56, 0.74, 0.46), 0.6 * moss);
    if (snow > 0.5) { c = vec4((0.7 + 0.2 * noise(q.xz * 2.0)) * lit, SNOW, 0.0, 0.0); paint(vec3(0.9, 0.92, 1.0), 0.9); }
  }
  if (box(rd, vec3(1.75, 4.6, 54.7), vec3(0.34, 1.15, 0.3), best, n) || box(rd, vec3(1.75, 5.8, 54.7), vec3(0.42, 0.08, 0.38), best, n)) { // the chimney
    vec3 q = eye + rd * best; vec2 k = vec2(abs(n.x) > 0.5 ? q.z : q.x, q.y) * vec2(4.4, 9.0), span = cellSpan(rd, best, n).xy * vec2(4.4, 9.0);
    k.x += 0.5 * mod(floor(k.y), 2.0); hit = true;
    c = vec4((q.y > 5.72 ? 0.62 : mix(0.4 + 0.24 * hash(floor(k)), 0.2, mortar(k, span, 0.2))) * lit, BRICK, 0.0, 0.0); paint(vec3(0.86, 0.54, 0.5), 0.9);
  }
  float cold = max(uSeason.w, 0.8 * uSeason.z);
  t = (54.7 - eye.z) / rd.z;
  if (cold > 0.1 && t > 0.0 && t < best) { // and its smoke
    vec3 q = eye + rd * t; float up = q.y - 5.85;
    if (up > 0.0 && up < 4.2) {
      float mid = 1.75 + 0.2 * up * up * 0.35 + 0.16 * up * sin(up * 1.7 - uTime * 0.5), wide = 0.16 + 0.2 * up, d = (q.x - mid) / wide;
      float puff = noise(vec2(d * 1.6, up * 1.8 - uTime * 0.55)) * (1.0 - d * d) * smoothstep(4.2, 1.2, up) * cold;
      if (abs(d) < 1.0 && puff > 0.2) { c = vec4((0.36 + 0.6 * puff) * mix(0.75, 1.0, day), STROKE, 0.0, 0.5 + 0.5 * d + 0.3 * sin(up * 4.0 - uTime)); paint(vec3(0.84, 0.82, 0.92), 0.85); best = t; hit = true; }
    }
  }
  if (hit) cottageInk = c;
  return hit;
}`;
