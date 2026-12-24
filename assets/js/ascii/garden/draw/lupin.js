// A lupin, measured from photographs and an 1827 botanical plate. Three things make it one: florets in
// separate tiers with the stem showing between, each side rising outwards, and a narrow cone of buds
// that pales to green at the tip. p: from the foot of the flowers, in widths of the spike.
// one: a character, in the same units. tall: height over width. Returns false where grass shows through.
export default `
float petal(vec2 d, float a, vec2 r, out vec2 l) { // below 0 inside
  float c = cos(a), s = sin(a);
  l = vec2(c * d.x + s * d.y, c * d.y - s * d.x) / r;
  return (length(l) - 1.0) * r.y;
}
bool lupin(vec2 p, vec2 one, float tall, float seed, float drift, out vec3 rgb, out float ink, out float a) {
  float across = abs(p.x), side = p.x < 0.0 ? -1.0 : 1.0, up = p.y / tall;
  rgb = vec3(0.0); ink = 0.0; a = 1.5708;
  if (across > max(0.62, one.x) || up > 1.0 + one.y / tall) return false;
  float h1 = hash(vec2(seed, 1.7)), h2 = hash(vec2(seed, 5.3)), h3 = hash(vec2(seed, 9.1)), sort = 0.65 * drift + 0.35 * h1; // colours grow in clumps
  // Wings, their light edge, the banner petal behind them, and young buds
  vec3 body = mix(vec3(0.36, 0.24, 0.8), vec3(0.52, 0.38, 0.92), h2), edge = vec3(0.8, 0.7, 1.0), banner = vec3(0.74, 0.16, 0.56), young = mix(vec3(0.26, 0.2, 0.56), vec3(0.6, 0.5, 0.8), h3);
  if (sort > 0.7) { body = vec3(0.98, 0.94, 0.98); edge = vec3(1.0); banner = vec3(0.94, 0.86, 0.6); young = vec3(0.8, 0.82, 0.58); }
  else if (sort > 0.54) { body = vec3(0.94, 0.42, 0.64); edge = vec3(1.0, 0.76, 0.86); banner = vec3(0.68, 0.2, 0.56); young = vec3(0.84, 0.56, 0.52); }
  else if (h3 > 0.8) banner = vec3(0.96, 0.92, 0.8);
  vec3 stem = mix(vec3(0.44, 0.58, 0.24), vec3(0.5, 0.28, 0.24), step(0.5, h3)), tip = vec3(0.88, 0.95, 0.62);
  bool trunk = across < max(0.05, 0.5 * one.x);
  if (p.y < 0.0) { rgb = stem; ink = 0.5; return trunk; }
  float open_ = mix(0.6, 0.74, h2);
  if (one.x > 0.45) { // a character or two wide: a column of colour, pale on top
    if (across > max(0.5 * one.x, 0.4)) return false;
    rgb = mix(mix(body * 0.85, edge, 0.35 * up), mix(young, tip, 0.5), smoothstep(open_, 0.95, up));
    ink = mix(0.6, 0.85, up);
    return true;
  }
  bool mid = one.x > 0.17;
  float tier = mid ? max(2.0, floor(0.4 / one.y + 0.5)) * one.y : max(0.4, 2.6 * one.y), tiers = max(floor(open_ * tall / tier + 0.5), 1.0), buds = tiers * tier;
  if (p.y > buds) {
    float t = (p.y - buds) / max(tall - buds, 0.3), wide = 0.25 * (1.0 - 0.55 * t) * sqrt(max(1.0 - pow(t, 5.0), 0.0)), row = floor((p.y - buds) / max(0.16, one.y));
    if (across > wide + 0.25 * one.x) return false;
    float seam = abs(fract(p.x / (2.0 * wide + 0.01) * 3.0 + 0.5 * mod(row, 2.0)) - 0.5) * 2.0;
    rgb = mix(young, tip, smoothstep(0.1, 0.7, t) * (mid ? 0.6 : 1.0));
    ink = mix(0.55, 0.92, t) * (1.0 - 0.3 * seam * seam * smoothstep(0.2, 0.1, one.x));
    a = 1.5708 - p.x / max(wide, 0.05) * 0.45 * (1.0 - t);
    return true;
  }
  float row = clamp(floor(p.y / tier), 0.0, tiers - 1.0), v = (p.y - row * tier) / tier * 0.4, age = (row + 0.5) / tiers; // 0 oldest, 1 newest
  float wide = mix(0.86, 1.0, smoothstep(0.0, 0.2, age)) * mix(1.0, 0.8, smoothstep(0.75, 1.0, age)), rise = mix(0.35, 1.0, age * age * age);
  vec3 wing = mix(body * 0.9, mix(body, edge, 0.3), age);
  if (mid) { // a bright row of wings, then a narrow dim one where the stem shows
    bool lit = v > 0.18;
    if (across > (lit ? 0.5 : 0.28) * wide * (0.88 + 0.24 * hash(vec2(row + side * 0.3, seed))) + 0.1 * one.x) return false;
    if (!lit && trunk) { rgb = stem; ink = 0.42; return true; }
    rgb = lit ? mix(wing, edge, across) : mix(banner, wing, 0.3);
    ink = lit ? 0.66 + 0.5 * across : 0.45;
    a = trunk ? 1.5708 : 1.5708 - side * (1.5708 - rise - (lit ? 0.0 : 0.45));
    return true;
  }
  // Close up, each floret: a fat pair of wings, and the banner standing steeper behind
  float best = 9.0, soft = 0.3 * one.x;
  vec2 l;
  for (int i = 0; i < 3; i++) { // centre, inner, outer
    float k = float(i), own = hash(vec2(row * 3.0 + k + 0.5, seed + side * min(k, 1.0)));
    if (i == 0 && own > 0.72 || i == 2 && age < 0.25 && own > 0.6) continue; // some have dropped
    bool centre = i == 0;
    float lean = centre ? 1.5708 : rise + (own - 0.5) * 0.45 + (i == 2 ? -0.08 : 0.12);
    vec2 d = centre ? vec2(p.x - (hash(vec2(row, seed)) - 0.5) * 0.24, v - 0.085) : vec2(across, v) - vec2((i == 2 ? 0.375 : 0.205) * wide, (i == 2 ? 0.165 : 0.095) + (own - 0.5) * 0.06);
    float w = petal(d, lean, centre ? vec2(0.105, 0.08) : vec2(0.13, 0.085), l);
    if (w < soft && 0.03 * k < best) {
      best = 0.03 * k;
      float lift = clamp(0.5 + 0.5 * l.y + (centre ? 0.0 : 0.2 * l.x), 0.0, 1.0);
      rgb = mix(wing * 0.8, mix(wing, edge, 0.75), lift * lift) * (0.88 + 0.24 * own);
      ink = (0.54 + 0.44 * lift) * (1.0 - 0.4 * smoothstep(-0.3 * soft, soft, w));
      a = side > 0.0 || centre ? lean : 3.1416 - lean;
      continue;
    }
    float steep = centre ? 1.5708 : min(lean + 0.55, 1.45);
    vec2 hinge = centre ? vec2(0.0, 0.05) : -0.09 * vec2(cos(lean), sin(lean));
    float b = petal(d - hinge - 0.13 * vec2(cos(steep), sin(steep)), steep, vec2(0.12, 0.05), l);
    if (b < soft && 0.03 * k + 0.02 < best) {
      best = 0.03 * k + 0.02;
      rgb = mix(banner, wing, 0.18);
      ink = (0.55 + 0.14 * l.x) * (1.0 - 0.4 * smoothstep(0.0, soft, b));
      a = side > 0.0 || centre ? steep : 3.1416 - steep;
    }
  }
  if (best < 1.0) return true;
  rgb = stem; ink = 0.42;
  return trunk;
}`;
