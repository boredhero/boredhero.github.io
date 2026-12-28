// Corn, squashes, cucumbers, sunflowers and cut flowers: how each plant and its produce is drawn.
// Shared strokes and leaves come from kit.js. See crops.js for sizes, colours and where fruit hangs.
export const vines = `
// Which way a loose stroke lies, from a direction on screen.
float fieldLie(vec2 v) { return atan(v.y, abs(v.x) < 1e-4 ? 1e-4 : v.x) / 3.14159 + 1.0; }
// A straight stalk from a to b.
void fieldLine(vec2 q, vec2 a, vec2 b, float w, float near, float lum, float pad, vec3 rgb, inout Ink ink) {
  if (near < ink.front) return;
  vec2 ab = b - a, d = q - a;
  d -= ab * clamp(dot(d, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
  w = max(w, pad * 0.65);
  if (dot(d, d) > w * w) return;
  ink.front = near; ink.rgb = rgb;
  ink.c = vec4(lum, STROKE, 0.0, fieldLie(ab));
}
// A tendril that starts straight and winds into a coil. Only drawn close by.
void fieldCurl(vec2 q, vec2 from, vec2 along, float len, float turns, float amp, float near, float pad, vec3 rgb, inout Ink ink) {
  vec2 d = q - from;
  float s = dot(d, along) / len;
  if (s < 0.0 || s > 1.0 || near < ink.front || pad > amp) return;
  float ph = s * turns * 6.2832, a = amp * smoothstep(0.1, 0.6, s), slope = a * turns * 6.2832 / len * cos(ph);
  float off = (d.y * along.x - d.x * along.y - a * sin(ph)) / sqrt(1.0 + slope * slope);
  if (abs(off) > max(0.003, pad * 0.62)) return;
  ink.front = near; ink.rgb = rgb;
  ink.c = vec4(0.66, STROKE, 0.0, fieldLie(along + vec2(-along.y, along.x) * slope));
}
// A leaf with five lobes fanning out from its stalk: squashes and cucumber.
// tip: where it points on screen; face: how much of it is turned to the viewer; sinus: how far in
// the cuts between lobes stop (1 is none); point: below 1 for sharp lobes, above 1 for round ones.
void fieldPalm(vec2 q, vec2 at, float r, vec2 tip, float face, float near, float sinus, float point, float silver, float pad, vec3 rgb, inout Ink ink) {
  vec2 d = (q - at) / vec2(1.0, face);
  float len = length(d);
  if (len > r * 1.06 || near < ink.front) return;
  vec2 l = vec2(dot(d, tip), d.y * tip.x - d.x * tip.y);
  float a = atan(l.y, l.x + 1e-5), x = a / 0.95, lobe = clamp(floor(x + 0.5), -2.0, 2.0), t = abs(x - lobe), k = min(t * 2.0, 1.0);
  float edge = r * (1.0 - 0.055 * min(x * x, 6.0)) * mix(1.0, sinus, pow(k, point)) * (1.0 - 0.82 * smoothstep(0.5, 1.05, t));
  edge *= 1.0 + (0.02 + 0.09 * (1.0 - sinus)) * detail(0.09 * r, pad) * sin(a * 23.0 + 1.5708);
  if (len > edge) return;
  ink.front = near;
  float across = len * sin(min(t * 0.95, 1.5)), run = len * cos(min(t * 0.95, 1.5));
  float vein = (1.0 - smoothstep(0.35, 1.0, across / max(0.007, pad * 0.75))) * smoothstep(1.0, 0.75, len / edge) * detail(0.06 * r, pad * 0.5);
  float side = 0.5 + 0.5 * sin((run - across * 0.9) / r * 24.0);
  float rim = smoothstep(edge - max(pad * 1.5, r * 0.12), edge, len);
  float lum = 0.64 + 0.12 * near + 0.18 * clamp(d.y / r, -1.0, 1.0) - 0.16 * k * k + 0.12 * (side - 0.5) * detail(0.1 * r, pad);
  float blotch = silver * smoothstep(0.5, 0.66, noise(l / r * vec2(6.5, 8.0) + r * 91.0)) * smoothstep(0.95, 0.35, k) * smoothstep(0.95, 0.7, len / edge) * detail(0.13 * r, pad);
  lum = lum * (1.0 - 0.5 * rim) + 0.26 * vein + 0.2 * blotch;
  bool rib = vein > 0.55;
  ink.rgb = mix(rgb * (0.84 + 0.3 * fract(r * 173.0)), vec3(0.84, 0.92, 0.8), clamp(0.6 * blotch + 0.45 * vein, 0.0, 1.0));
  vec2 way = tip * cos(lobe * 0.95) + vec2(-tip.y, tip.x) * sin(lobe * 0.95);
  ink.c = vec4(lum, r > pad * 7.0 && !rib ? LEAFY : STROKE, 0.0, fieldLie(way * vec2(1.0, face)));
}
// A yellow five-pointed squash or cucumber blossom.
void fieldStar(vec2 q, vec2 at, float r, float near, float pad, inout Ink ink) {
  vec2 d = (q - at) / vec2(1.0, 0.85);
  float len = length(d);
  r = max(r, pad * 1.1);
  if (len > r || near < ink.front) return;
  float a = atan(d.y, d.x + 1e-5) + r * 60.0, petal = abs(sin(a * 2.5)); // 1 along a petal, 0 between two
  if (len > r * (0.5 + 0.5 * petal)) return;
  ink.front = near;
  float deep = smoothstep(0.5, 0.1, len / r);
  ink.rgb = mix(vec3(1.0, 0.84, 0.3), vec3(1.0, 0.6, 0.2), deep);
  ink.c = vec4(0.62 + 0.36 * petal - 0.2 * deep, PETAL, 0.0, 0.0);
}
// How far a fruit on the soil lies to the left or right of its plant, -1 to 1. Its reach is in crops.js.
float vineLean(float x, int kind) { return clamp(x / (kind == 42 ? 0.5 : kind == 41 ? 0.45 : kind == 83 ? 0.4 : 0.34), -1.0, 1.0); }
// What holds the fruit of cucumbers, zucchini, melons, squashes and pumpkins: a fleshy stalk from the
// vine or the crown to the fruit's own stalk end, drawn after the fruit so that it is seen to join.
void vineStalks(vec2 q, int kind, float h, float row, float pad, vec3 rgb, float dry, int part, inout Ink ink) {
  bool climbs = kind == 12, bush = kind == 40;
  if (!climbs && !bush && kind != 41 && kind != 42 && kind != 60 && kind != 83 && kind != 84) return;
  float size = max(vHow.x, 0.05), thick = kind == 42 ? 0.016 : bush ? 0.015 : kind == 83 || kind == 41 ? 0.011 : climbs ? 0.0065 : 0.009;
  vec3 tone = mix(mix(rgb, vec3(0.7, 0.88, 0.42), 0.6), vec3(0.8, 0.68, 0.46), 0.8 * dry), vine = mix(rgb, vec3(0.86, 0.95, 0.66), 0.35);
  for (int i = 0; i < 4; i++) {
    vec4 fr = vFruit[i];
    if (fr.z <= pad * size) continue;
    vec2 mid = fr.xy / size, from, to;
    float r = fr.z / size, own_ = fract(float(i) * 0.618 + row * 0.37), s = own_ > 0.5 ? 1.0 : -1.0, bend = 0.03;
    if (climbs) {
      to = mid + vec2(0.25, 2.28) * r;
      float y = to.y + 0.03;
      from = vec2(0.08 * sin(y * 5.0 + row), y); // on the climbing stem
    } else if (bush) {
      vec2 crown = vec2(0.0, h * 0.42), way = mid - crown;
      from = crown * 0.72;
      to = mid - normalize(way + vec2(1e-4, 0.0)) * r * 2.1 * mix(0.5, 1.0, smoothstep(0.0, 0.2, abs(way.x) * size));
      bend = 0.012;
    } else { // on the soil, the stalk end turned towards the plant. A short stalk reaches back to the vine it lies beside
      s = -vineLean(mid.x, kind);
      float behind = 1.0 - s * s;
      bool topped = kind == 42 || kind == 60; // pumpkins carry their stalk on top, and it bends over to the vine
      vec2 a = normalize(vec2(s, 0.55));
      to = mid + r * (kind == 41 ? a * 1.72 : kind == 42 ? vec2(0.2, 1.26) : kind == 60 ? vec2(0.0, 1.1) : vec2(s * 0.95, 0.42 + 0.45 * behind));
      from = topped ? mid + r * vec2(s * 1.0, 0.72 + 0.3 * behind) : vec2(to.x + s * 0.085, mix(0.06, to.y + 0.03, behind));
      bend = topped ? 0.16 * r : 0.018;
    }
    float front = ink.front;
    ink.front = -2.0;
    if (frLine(q, from, to, bend, thick, pad, 0.92, tone, 2.0, ink)) { ink.c.y = SKIN; continue; }
    vec2 e = (q - to) / max(thick * 1.7, pad), n = (q - from) / max(thick * 1.6, pad);
    if (dot(e, e) < 1.0) { ink.c = vec4(0.6 + 0.16 * e.y, SKIN, 0.0, 0.5); ink.rgb = tone * 0.86; ink.front = 2.0; continue; } // it flares where it meets the fruit
    if (climbs && dot(n, n) < 1.0) { ink.c = vec4(0.66, SKIN, 0.0, 0.5); ink.rgb = tone * 0.94; ink.front = 2.0; continue; }
    ink.front = 0.9;
    if (!bush) fieldCurl(q, from, normalize(vec2(s, 0.8)), climbs ? 0.13 : 0.17, 3.0, 0.015, 1.5, pad, tone, ink);
    // Leaves from the same joint hide part of most fruit, so there is something to hunt for
    if (own_ > 0.25 && dry < 0.6 && ink.front < 1.0) {
      float over = 0.25 + 0.45 * fract(own_ * 7.0), wide = (climbs ? 0.085 : kind == 42 ? 0.17 : kind == 41 || kind == 83 ? 0.13 : 0.1) * (0.85 + 0.3 * own_);
      vec2 at = climbs ? from + vec2(0.05 * s, 0.03) : mix(from, mid + vec2(0.0, 0.75 * r), over) + vec2(0.0, 0.35 * wide), tip = normalize(vec2(climbs ? 0.8 * s : own_ - 0.6, -0.6));
      if (!bush) fieldPalm(q, at, wide, tip, climbs ? 0.95 : 0.74, 1.2, kind == 83 ? 0.45 : kind == 42 || climbs ? 0.8 : 0.9, climbs ? 0.8 : 1.5, kind == 41 ? 0.5 : 0.1, pad, rgb * (0.86 + 0.2 * own_), ink);
    }
    ink.front = max(front, ink.front > 1.0 ? ink.front : front);
  }
}`;

export default `
// A heart-shaped, toothed sunflower leaf hanging from the end of its stalk, quilted between its veins.
void fieldHeart(vec2 q, vec2 at, vec2 tip, float len, float wide, float near, float pad, vec3 rgb, inout Ink ink) {
  vec2 d = q - at;
  float up = tip.x < 0.0 ? -1.0 : 1.0, u = dot(d, tip) / len, v = (d.y * tip.x - d.x * tip.y) / len + 0.2 * up * u * u, s = (u + 0.2) / 1.2, av = abs(v);
  if (s <= 0.0 || s >= 1.0 || near < ink.front || u < 0.0 && av < -u * 1.2) return;
  float edge = wide * 2.41 * pow(s, 0.42) * pow(1.0 - s, 1.05) * (1.0 - 0.13 * fract(u * 10.0 + 0.3 * up) * detail(0.05 * len, pad)); // saw teeth
  if (av > max(edge, pad * 0.4 / len)) return;
  float g = (u - av * 0.8 - 0.5 * av * av) * 6.0, off = abs(fract(g + 0.5) - 0.5) / 6.0 * len * 0.78, fine = detail(0.05 * len, pad), h = av / max(edge, 0.01);
  float lit = smoothstep(-0.04, 0.04, v * up); // the half that faces the sky
  float quilt = 0.5 - 0.5 * cos(g * 6.2832);
  float lum = (0.42 + 0.2 * lit + 0.13 * near + 0.16 * (quilt - 0.4) * fine + 0.07 * (noise(vec2(u, v) * 26.0 + len * 90.0) - 0.5)) * (1.0 - 0.18 * s);
  lum *= 1.0 - 0.6 * smoothstep(1.0 - max(0.1, 1.3 * pad / (len * max(edge, 0.05))), 1.0, h);
  ink.front = near;
  ink.rgb = rgb * mix(vec3(0.76, 0.92, 0.86), vec3(1.06, 1.03, 0.88), 0.25 + 0.55 * lit + 0.2 * quilt);
  ink.c = vec4(lum, len * wide > pad * 5.0 ? LEAFY : STROKE, 0.0, fieldLie(tip));
  bool rib = av * len < max(0.0055 * (1.0 - 0.6 * s), pad * 0.55) && s > 0.1;
  if (rib || fine > 0.5 && off < max(0.0028, pad * 0.45) && h < 0.86 && g > -0.5) { // the midrib, and veins curving up from it
    vec2 across = vec2(-tip.y, tip.x) * (v < 0.0 ? -1.0 : 1.0);
    ink.c = vec4((rib ? 0.88 : 0.72) * (0.8 + 0.2 * lit), STROKE, 0.0, fieldLie(rib ? tip : tip * 0.85 + across));
    ink.rgb = mix(rgb, vec3(0.93, 0.97, 0.7), rib ? 0.62 : 0.4);
  }
}
// A flower still in bud, wrapped in pointed green scales with its petals just showing.
void fieldBud(vec2 q, vec2 at, vec2 way, float r, float near, float pad, vec3 rgb, vec3 petal, inout Ink ink) {
  vec2 d = (q - at) / r, k = vec2(d.x * way.y - d.y * way.x, dot(d, way));
  if (near < ink.front || abs(k.x) > 1.0 || k.y < -0.9 || k.y > 1.5) return;
  float w = k.y < 0.0 ? sqrt(max(1.0 - k.y * k.y * 1.3, 0.0)) : 1.0 - 0.42 * k.y, x = k.x / max(w, 0.05), scale = 0.5 + 0.5 * cos(x * 7.5);
  if (abs(x) > 1.0) return;
  bool open = k.y > 0.35 + 0.5 * scale;
  ink.front = near;
  ink.c = vec4(open ? 0.92 : (0.42 + 0.26 * scale) * (1.0 - 0.3 * x * x), STROKE, 0.0, fieldLie(way + vec2(way.y, -way.x) * x * 0.4));
  ink.rgb = open ? petal : rgb;
}
// A corn leaf: a long strap that climbs, arches over and hangs, with a pale rib and wavy edges.
void fieldStrap(vec2 q, vec2 from, float dir, float len, float rise, float droop, float wide, float pad, vec3 rgb, inout Ink ink) {
  float e = cos(dir - turn) * len, near = -sin(dir - turn);
  if (abs(e) < 0.14 * len) e = e < 0.0 ? -0.14 * len : 0.14 * len;
  float s = (q.x - from.x) / e;
  if (s <= 0.0 || s >= 1.0 || near < ink.front) return;
  float slope = (rise - 3.6 * droop * s * s) / e;
  float steep = min(sqrt(1.0 + slope * slope), 2.6);
  float half_ = max(wide * (0.62 + 0.38 * smoothstep(0.0, 0.3, s)) * (1.0 - pow(s, 2.2)), pad * 0.7);
  float d = (q.y - from.y - rise * s + 1.2 * droop * s * s * s) / (half_ * steep);
  float wave = 1.0 - 0.3 * detail(wide * 0.5, pad) * (0.5 + 0.5 * sin(s * 21.0 + dir * 3.0 + (d > 0.0 ? 0.0 : 2.0)));
  if (abs(d) > wave) return;
  ink.front = near;
  float rib = (1.0 - smoothstep(0.05, 0.05 + max(0.08, 0.9 * pad / half_), abs(d))) * detail(wide * 0.6, pad);
  float over = smoothstep(-0.15, 0.25, d); // the upper half catches the light
  float lines = (0.5 + 0.5 * cos(d * 24.0)) * detail(wide * 0.16, pad); // fine veins run its whole length
  float lum = 0.34 + 0.3 * step(0.0, d) + 0.18 * near + 0.1 * (1.0 - s) + 0.1 * (lines - 0.5);
  lum *= 1.0 - 0.25 * smoothstep(wave - 0.12, wave, abs(d));
  ink.rgb = mix(rgb * (0.84 + 0.3 * hash(from * 31.0 + dir)), vec3(0.97, 0.97, 0.74), 0.6 * rib);
  ink.c = vec4(lum + 0.34 * rib, wide > pad * 2.4 ? VEIN : STROKE, 0.0, fieldLie(vec2(e, slope * e)));
}

vec2 fieldAt; // set by fieldPlant, read by fieldFruit
float fieldPad, fieldHigh, fieldRow, fieldAngle; // the plant just drawn, and the way a petal's strokes lie (0 for none)
// A number for each flower on a plant, so no two are the same.
float fieldSeed(vec2 k) {
  if (vShoot.x >= 0.0) return fract(fieldRow * 0.731 + vShoot.x * 0.618);
  float best = 1e3, slot = 0.0;
  for (int i = 0; i < 5; i++) {
    vec2 d = fieldAt - vFruit[i].xy - k * max(vFruit[i].z, fieldPad * 1.1);
    if (vFruit[i].z > 0.0 && dot(d, d) < best) { best = dot(d, d); slot = float(i); }
  }
  return fract(fieldRow * 0.731 + slot * 0.618);
}
// Which way a zucchini points on screen, out from the crown, and how much of its length shows.
vec4 fieldOut(vec2 k) {
  float best = 1e3;
  vec2 to = vec2(1.0, 0.0);
  for (int i = 0; i < 3; i++) {
    vec2 d = fieldAt - vFruit[i].xy - k * max(vFruit[i].z, fieldPad * 1.1);
    if (vFruit[i].z > fieldPad * 0.5 && dot(d, d) < best) { best = dot(d, d); to = vFruit[i].xy - vec2(0.0, fieldHigh); }
  }
  return vec4(normalize(to + vec2(1e-4, 0.0)), mix(0.5, 1.0, smoothstep(0.0, 0.2, abs(to.x))), to.x);
}

// Which ear of corn this is, and how it leans: away from the stalk, from a joint. x, y: along the ear, up. z: which one.
vec3 fieldEar(vec2 k) {
  float best = 1e3, which = 0.0, lean = 0.0;
  for (int i = 0; i < 2; i++) {
    vec2 d = fieldAt - vFruit[i].xy - k * max(vFruit[i].z, fieldPad * 1.1);
    if (vFruit[i].z > fieldPad * 0.5 && dot(d, d) < best) { best = dot(d, d); which = float(i); lean = vFruit[i].x / max(vHow.x, 0.05); }
  }
  return vec3(normalize(vec2(lean, 0.215)), which);
}
// The leaf an ear grows behind: its foot clasps the stalk and the bottom of the ear.
void cornClasp(vec2 q, float pad, vec3 rgb, inout Ink ink) {
  float size = max(vHow.x, 0.05);
  for (int i = 0; i < 2; i++) {
    if (vFruit[i].z <= pad * size) continue;
    vec2 at = vFruit[i].xy / size, d = q - vec2(at.x * 0.12, at.y - 0.235);
    float t = (d.y + 0.055) / 0.15, x = d.x - at.x * 0.55 * t * t, w = 0.041 * (1.0 - 0.9 * t * t);
    if (t < 0.0 || t > 1.0 || abs(x) > max(w, pad * 0.6)) continue;
    float v = x / w, edge = smoothstep(0.72, 0.95, abs(v));
    ink.c = vec4(0.62 - 0.16 * v + 0.1 * cos(v * 11.0) * detail(0.008, pad) - 0.24 * edge, VEIN, 0.0, 0.5);
    ink.rgb = mix(rgb * vec3(1.06, 1.06, 0.92), vec3(0.62, 0.36, 0.36), 0.6 * edge * smoothstep(0.2, 0.7, t)); // with a dry purple rim
    ink.front = 2.0;
  }
}

bool fieldPlant(vec2 q, int kind, float h, float row, float pad, vec3 rgb, float dry, inout Ink ink) {
  fieldRow = row; fieldAngle = 0.0;
  fieldAt = q * max(vHow.x, 0.05); fieldPad = pad * max(vHow.x, 0.05); fieldHigh = h * 0.42 * max(vHow.x, 0.05);
  if (kind == 0) { // corn
    float y = q.y / h, w = mix(0.027, 0.012, y), joint = abs(fract(y * 7.5) - 0.5) * 2.0; // 1 at a joint
    if (y > 0.0 && y < 0.97 && abs(q.x) < max(w * (1.0 + 0.14 * joint * joint), pad * 0.7)) {
      float ring_ = smoothstep(0.95, 0.985, joint) * detail(0.02, pad);
      ink.c = vec4(0.58 + 0.2 * smoothstep(w, -w, q.x) - 0.3 * ring_, w > pad * 1.6 ? VEIN : STROKE, 0.0, 0.5);
      ink.rgb = mix(mix(rgb, vec3(0.8, 0.92, 0.5), 0.45), vec3(0.72, 0.5, 0.36), 0.5 * ring_); ink.front = -0.25;
    }
    if (q.y < 0.12) for (int i = 0; i < 4; i++) { // brace roots
      float a = float(i) - 1.5;
      fieldLine(q, vec2(a * 0.012, 0.11), vec2(a * 0.055, -0.01), 0.005, 0.4, 0.5, pad, vec3(0.86, 0.62, 0.56), ink);
    }
    for (int i = 0; i < 10; i++) {
      float f = float(i), r = hash(vec2(f, row)), len = h * (0.4 - 0.021 * abs(f - 4.0));
      fieldStrap(q, vec2(0.0, h * (0.07 + f * 0.083)), row + f * 3.14159 + (r - 0.5) * 1.2, len, h * (0.27 + 0.022 * f), h * (0.24 + 0.27 * r - 0.006 * f + 0.16 * dry), 0.068 * (1.0 - 0.35 * dry), pad, rgb, ink);
    }
    float up = q.y - h * 0.94;
    if (up > 0.0 && up < 0.4 && abs(q.x) < 0.2) for (int i = 0; i < 7; i++) { // tassel
      float a = (float(i) - 3.0) * 0.16, from = 0.1 - 0.028 * abs(float(i) - 3.0), v = up - from, top = 0.27 - 0.03 * abs(float(i) - 3.0);
      if (i != 3 && (v < 0.0 || v > top || pad > 0.018 && i % 2 == 0)) continue; // fewer branches far off
      if (i == 3) v = up;
      if (abs(q.x - v * a - v * v * a * 4.0) < max(0.006 + 0.004 * smoothstep(0.0, 0.08, v), pad * 0.7)) { ink.c = vec4(mix(0.5, 0.72, detail(0.014, pad)), STROKE, 0.05, 0.5 - a * (0.3 + 2.0 * v)); ink.rgb = vec3(0.95, 0.8, 0.52); }
    }
  } else if (kind == 40) { // zucchini: an upright bush of cut, silvered leaves on thick stalks
    vec3 stalk = mix(rgb, vec3(0.86, 0.95, 0.7), 0.4);
    for (int i = 0; i < 11; i++) {
      float f = float(i), e = row + f * 2.4 - turn, r = hash(vec2(f, row)), near = -sin(e), out_ = 0.2 + 0.34 * fract(f * 0.618 + 0.2);
      vec2 at = vec2(cos(e) * out_, h * (0.68 + 0.26 * r) - out_ * (0.35 + 0.42 * near));
      float k = q.y / at.y;
      if (k > 0.0 && k < 1.0 && abs(q.x - at.x * k * (0.35 + 0.65 * k)) < max(0.013, pad * 0.65) && ink.front < near - 0.25) { ink.c = vec4(0.56 + 0.1 * near, STROKE, 0.0, fieldLie(vec2(at.x * (0.35 + 1.3 * k), at.y))); ink.rgb = stalk; ink.front = near - 0.25; }
      fieldPalm(q, at, 0.185 + 0.05 * r, vec2(cos(e), sin(e)), 0.78, near, 0.4, 2.0, 0.9, pad, rgb, ink);
    }
    if (dry < 0.4) fieldStar(q, vec2(0.13 * cos(row * 5.0), h * 0.36), 0.06, 0.95, pad, ink);
  } else if (kind == 41 || kind == 42) { // squash and pumpkin: vines running out from the middle
    bool pumpkin = kind == 42;
    float span = pumpkin ? 0.86 : 0.78;
    vec3 vine = mix(rgb, vec3(0.86, 0.95, 0.66), 0.35);
    for (int i = 0; i < 3; i++) {
      float e = row + float(i) * 2.0944 - turn, c = cos(e) * span, s = q.x / (abs(c) < 0.1 ? 0.1 : c);
      if (s > 0.0 && s < 1.08 && abs(q.y - 0.06 - 0.12 * s * sin(e) - 0.022 * sin(s * 13.0 + row)) < max(0.012, pad)) { ink.c = vec4(0.52, STROKE, 0.0, fieldLie(vec2(c, 0.12 * sin(e)))); ink.rgb = vine; ink.front = -0.9; }
      if (pumpkin) fieldCurl(q, vec2(c * 0.72, 0.1 + 0.08 * sin(e)), normalize(vec2(sign(c), 0.75)), 0.24, 3.0, 0.024, 0.96, pad, vine, ink);
    }
    for (int i = 0; i < 12; i++) {
      float f = float(i), arm = mod(f, 3.0), s = (floor(f / 3.0) + 0.7) / 4.0, r = hash(vec2(f, row));
      float e = row + arm * 2.0944 - turn + (r > 0.5 ? 0.35 : -0.35) * (1.2 - s), near = -sin(e) * s;
      vec2 foot = vec2(cos(e) * s * span, 0.06 - 0.12 * near), at = foot + vec2(0.05 * (r - 0.5), h * (0.4 + 0.36 * fract(r * 7.0)) - 0.1 * near);
      fieldLine(q, foot, at, 0.009, near - 0.12, 0.46, pad, vine, ink);
      float d = e + (r - 0.5) * 2.0;
      if (pumpkin) fieldPalm(q, at, 0.175 + 0.055 * r, vec2(cos(d), sin(d)), 0.72, near, 0.8, 1.5, 0.15, pad, rgb, ink);
      else fieldPalm(q, at, 0.145 + 0.045 * r, vec2(cos(d), sin(d)), 0.74, near, 0.93, 1.6, 0.6, pad, rgb, ink);
    }
    if (dry < 0.4) fieldStar(q, vec2(0.42 * cos(row * 3.0), h * 0.55), 0.062, 0.97, pad, ink);
  } else if (kind == 12) { // cucumber, climbing twine
    if (abs(abs(q.x) - 0.13) < max(0.005, pad * 0.4) && q.y < h * 1.06) { ink.c = vec4(0.42, SOLID, 0.1, 0.0); ink.rgb = vec3(0.82, 0.72, 0.64); ink.front = -0.95; }
    float sway = 0.08 * sin(q.y * 5.0 + row);
    stem(q, sway, 0.01, h, pad, rgb, -0.12 * cos(q.y * 5.0 + row), ink);
    vec3 pale = mix(rgb, vec3(0.92, 1.0, 0.7), 0.4);
    for (int i = 0; i < 13; i++) {
      float f = float(i), r = hash(vec2(f, row)), k = f / 12.0, e = row + f * 2.4 - turn, near = -sin(e), y = h * (0.05 + 0.9 * k);
      if (abs(q.y - y) > 0.24) continue;
      vec2 node = vec2(0.08 * sin(y * 5.0 + row), y), at = node + vec2(cos(e) * (0.12 + 0.06 * r), 0.05);
      fieldLine(q, node, at, 0.006, near - 0.1, 0.5, pad, pale, ink);
      fieldPalm(q, at, 0.15 - 0.045 * k, normalize(vec2(cos(e) * 0.9, -0.75)), 0.95, near, 0.8, 0.8, 0.0, pad, rgb, ink);
      if (mod(f, 2.0) == 0.0) fieldCurl(q, node, normalize(vec2(-cos(e), 0.5)), 0.17, 4.0, 0.017, 0.7, pad, pale, ink);
      if (mod(f, 4.0) == 3.0 && dry < 0.5) fieldStar(q, node + vec2(-0.07 * sign(cos(e)), 0.02), 0.034, 0.9, pad, ink);
    }
  } else if (kind == 14) { // sunflower: one thick rough stem, leaves on long stalks, and a few buds near the top
    float bend = 0.03 * sin(q.y * 1.6 + row), w = mix(0.023, 0.013, q.y / h), off = q.x - bend;
    if (q.y > 0.0 && q.y < h * 0.97) {
      if (abs(off) < max(w, pad * 0.7)) { ink.c = vec4((0.6 - 0.2 * off / w) * (0.85 + 0.15 * cos(off / w * 9.0) * detail(w * 0.5, pad)), STROKE, 0.0, 0.5 + 0.02 * sin(q.y * 60.0)); ink.rgb = mix(rgb, vec3(0.86, 0.9, 0.62), 0.25); ink.front = -0.2; }
      else if (abs(off) < w + 0.007 && detail(0.009, pad) > 0.3) { ink.c = vec4(0.3 * detail(0.009, pad), STROKE, 0.0, off > 0.0 ? 0.12 : 0.88); ink.rgb = vec3(0.86, 0.92, 0.72); ink.front = -0.95; } // stem hairs
    }
    for (int i = 0; i < 11; i++) {
      float f = float(i), r = hash(vec2(f, row)), e = row + f * 2.4 - turn, near = -sin(e), y = h * (0.11 + 0.075 * f), c = cos(e);
      vec2 node = vec2(0.03 * sin(y * 1.6 + row), y), at = node + vec2(c * (0.2 - 0.011 * f), 0.1 - 0.05 * near - 0.04 * r);
      if (abs(q.y - y) > 0.5) continue;
      vec3 tone = mix(rgb * (0.86 + 0.26 * r), vec3(0.86, 0.78, 0.4), i < 2 ? 0.4 * r : 0.0); // the lowest are the first to yellow
      fieldLine(q, node, at, 0.007, near - 0.05, 0.62, pad, mix(rgb, vec3(0.9, 0.92, 0.62), 0.3), ink);
      fieldHeart(q, at, normalize(vec2(c * (0.8 + 0.4 * r), -0.3 - 0.45 * abs(near) - 0.35 * r)), 0.35 - 0.021 * f + 0.07 * r, 0.4 * mix(0.66, 1.0, abs(near)), near, pad, tone, ink);
    }
    for (int i = 0; i < 2; i++) {
      float f = float(i), e = row * 3.0 + f * 2.7 - turn, near = -sin(e) * 0.6, y = h * (0.7 + 0.1 * f);
      vec2 node = vec2(0.03 * sin(y * 1.6 + row), y), at = node + vec2(cos(e) * 0.13, 0.15);
      fieldLine(q, node, at, 0.006, near, 0.55, pad, rgb, ink);
      fieldBud(q, at, normalize(vec2(cos(e) * 0.6, 1.0)), 0.036, near + 0.02, pad, rgb, own, ink);
    }
  } else if (kind == 15) { // zinnia: straight stalks, each with pairs of clasping leaves and a flower on top
    for (int i = 0; i < 5; i++) {
      float f = float(i), e = row * 7.0 / 37.0 + f * 2.4 - turn, near = -sin(e); // matches at() in crops.js
      vec2 top = vec2(cos(e) * (0.19 + 0.08 * mod(f, 2.0)), 0.46 + 0.1 * mod(f, 4.0));
      float k = clamp(q.y / top.y, 0.0, 1.0), x = top.x * k * (0.5 + 0.5 * k), lean = top.x * (0.5 + k) / top.y;
      vec2 d = vec2(q.x - x, q.y);
      if (abs(d.x) > 0.13 || q.y > top.y) continue;
      if (abs(d.x) < max(0.006, pad * 0.6) && near + 0.05 > ink.front) { ink.front = near + 0.05; ink.c = vec4(0.52, STROKE, 0.0, fieldLie(vec2(lean, 1.0))); ink.rgb = rgb; }
      float gap = 0.125, level = floor((q.y - 0.03) / gap);
      for (int j = 0; j < 2; j++) {
        float n = level - float(j), s = (abs(d.x) - 0.002) / (mod(n + f, 2.0) < 0.5 ? 0.105 : 0.06), s1 = clamp(s, 0.0, 1.0);
        if (n < 0.0 || s >= 1.0 || near < ink.front && ink.c.y > 0.5 || (n + 1.0) * gap > top.y - 0.04) continue;
        float mid = 0.03 + n * gap + 0.125 * s1 - 0.055 * s1 * s1, half_ = max(0.03 * pow(1.0 - s1, 0.7) * (0.75 + 1.1 * s1), pad * 0.45);
        float v = (q.y - mid) / half_;
        if (abs(v) > 1.0) continue;
        float rib = 1.0 - smoothstep(0.0, max(0.2, 0.9 * pad / half_), abs(v));
        ink.front = near;
        ink.c = vec4((0.46 + 0.12 * near + 0.18 * smoothstep(-0.7, 0.7, v)) * (1.0 - 0.35 * smoothstep(0.6, 1.0, abs(v))) + 0.16 * rib * detail(0.02, pad), 0.027 > pad * 2.6 ? VEIN : STROKE, 0.0, fieldLie(vec2(d.x < 0.0 ? -1.0 : 1.0, 1.1 - 0.9 * s1)));
        ink.rgb = rgb * (0.88 + 0.24 * hash(vec2(n, f + row)));
      }
    }
  } else if (kind == 43) { // marigold: a low bush of leaves cut into narrow toothed leaflets
    for (int i = vShoot.x == -2.0 ? 5 : 0; i < 8; i++) { // stalks swell into a green cup under each flower; the last three carry buds
      float f = float(i), e = row * 7.0 / 37.0 + f * 2.4 - turn;
      vec2 top = i < 5 ? vec2(cos(e) * (0.15 + 0.04 * mod(f, 3.0)), 0.27 + 0.045 * mod(f * 2.0, 5.0)) : vec2(cos(e) * 0.15, 0.2 + 0.04 * (f - 4.0)); // matches at() in crops.js
      if (abs(q.x) > 0.26) break;
      fieldLine(q, vec2(top.x * 0.3, 0.05), top, 0.0045, -sin(e) * 0.5 - 0.2, 0.58, pad, rgb, ink);
      if (i < 5) fieldLine(q, top - vec2(0.0, 0.05), top - vec2(0.0, 0.02), 0.012, 0.9, 0.62, pad, rgb * vec3(1.05, 1.05, 0.9), ink);
      else fieldBud(q, top, normalize(vec2(cos(e) * 0.4, 1.0)), 0.015, 0.8, pad, rgb * vec3(1.05, 1.05, 0.9), own, ink);
    }
    float veil = -9.0;
    for (int i = 0; i < 18; i++) {
      float f = float(i), e = row + f * 2.4 - turn, r = hash(vec2(f, row)), near = -sin(e);
      if (near < ink.front) continue;
      vec2 from = vec2(cos(e) * 0.05, h * (0.08 + 0.036 * f)), way = normalize(vec2(cos(e), 0.62 + 0.03 * f - 0.6 * near)), d = q - from;
      float len = 0.13 + 0.06 * r, s = dot(d, way) / len, v = d.y * way.x - d.x * way.y + 0.03 * s * s * (way.x < 0.0 ? -1.0 : 1.0), e_ = abs(v);
      if (s < 0.0 || s > 1.15 || e_ > 0.056) continue;
      float reach = 0.05 * smoothstep(0.0, 0.3, s) * (1.0 - 0.6 * s), a = (s * len - e_ * 0.75) / 0.028 + (v < 0.0 ? 0.0 : 0.25), n = floor(a), bit = hash(vec2(n + (v < 0.0 ? 40.0 : 0.0), r * 19.0)); // leaflets in pairs, swept forward
      float u = e_ / max(reach * (0.8 + 0.3 * bit), 0.001), leafy = max(0.0102 * sqrt(max(1.0 - u * u, 0.0)) * (0.55 + 0.9 * u), pad * 0.45), off = abs(fract(a) - 0.5) * 0.028 * 0.8;
      bool rib = e_ < max(0.002, pad * 0.5) && s < 1.0;
      if (n < 0.0 && !rib) continue;
      if (!rib && (u > 1.0 || off > leafy)) { if (u < 1.0) veil = max(veil, near); continue; }
      ink.front = near;
      ink.c = vec4((rib ? 0.5 : 0.42 + 0.26 * u + 0.2 * bit) * (0.86 + 0.24 * near) * (0.62 + 0.38 * smoothstep(0.02, 0.2, q.y)), STROKE, 0.0, fieldLie(rib ? way : way * 0.75 + vec2(-way.y, way.x) * (v < 0.0 ? -1.0 : 1.0)));
      ink.rgb = rgb * (0.8 + 0.2 * r) * mix(vec3(0.76, 0.92, 0.86), vec3(1.04, 1.04, 0.9), bit);
    }
    if (veil > ink.front && ink.c.y > 0.5) ink.c.x *= 0.62;
  } else return false;
  return true;
}

// k: position in units of the fruit's size. inside < 1 is part of the fruit. thin: one character, in the same units.
bool fieldFruit(vec2 k, int kind, float thin, float shine, vec3 green, inout float inside, inout float lum, inout vec3 rgb, inout float skin) {
  if (kind == 7) { // zucchini
    vec4 out_ = fieldOut(k);
    vec2 e = vec2(-dot(k, out_.xy), k.y * out_.x - k.x * out_.y); // the stalk end is towards the crown, the flower end away
    if (out_.x < 0.0) e.y = -e.y;
    float x = e.x / (2.15 * out_.z), half_ = 0.52 + 0.13 * smoothstep(0.7, -0.7, x); // fuller towards the flower
    inside = pow(pow(abs(x), 5.0) + pow(abs(e.y) / half_, 2.0), 0.42);
    float v = e.y / half_, golden = smoothstep(0.0, 0.2, rgb.r - rgb.g);
    float fleck = smoothstep(0.56, 0.7, noise(vec2(e.x * 6.0, e.y * 12.0) + 3.0)) * detail(0.15, thin), stripe = smoothstep(0.55, 1.0, cos(v * 9.0 + 0.4)) * detail(0.2, thin);
    float gloss = smoothstep(0.2, 0.0, abs(v - 0.42)) * smoothstep(0.92, 0.55, abs(x)) * (0.7 + 0.3 * sin(x * 7.0));
    rgb *= mix(vec3(0.62, 0.86, 0.66), vec3(1.0), max(golden, 0.0)); // the green ones are deep green
    lum = 0.6 + 0.2 * smoothstep(-0.8, 0.6, v) + 0.1 * stripe + 0.16 * fleck * (1.0 - golden) + 0.3 * gloss * detail(0.3, thin);
    rgb = mix(rgb, vec3(0.74, 0.9, 0.5), (0.55 * fleck + 0.25 * stripe) * (1.0 - golden));
    rgb = mix(rgb, vec3(0.96, 1.0, 0.86), 0.6 * gloss * detail(0.3, thin));
    if (x < -0.93) { rgb = vec3(0.95, 0.74, 0.4); lum = 0.66; } // the withered flower
    if (x > 0.84 && abs(e.y) < 0.46 - 0.5 * (x - 0.84)) { rgb = mix(vec3(0.62, 0.82, 0.38), vec3(0.8, 0.92, 0.6), 0.5 + 0.5 * cos(e.y * 22.0) * detail(0.14, thin)); lum = 0.78; } // the ridged, five-sided stalk flares over the end
  } else if (kind == 41) { // butternut: a round base and a long neck, leaning over
    vec2 a = normalize(vec2(-vineLean(fieldOut(k).w / max(vHow.x, 0.05), 41), 0.55)), e = vec2(k.x * a.y - k.y * a.x, dot(k, a)); // its neck lies towards the vine
    float bulb = length((e - vec2(0.0, -0.62)) / vec2(0.86, 0.8)), y = (e.y - 0.5) / 1.15;
    float neck = pow(pow(abs(e.x) / (0.5 + 0.12 * smoothstep(0.1, -0.8, y)), 2.0) + pow(abs(y), 4.0), 0.45);
    inside = min(bulb, neck);
    float round_ = e.x / mix(0.86, 0.52, smoothstep(-0.7, 0.3, e.y));
    lum = 0.72 + 0.14 * smoothstep(0.7, -0.5, round_) + 0.05 * cos(round_ * 11.0) * detail(0.3, thin);
    rgb *= mix(vec3(1.0), vec3(1.0, 0.9, 0.78), smoothstep(0.4, -1.2, e.y));
    rgb = mix(rgb, vec3(0.72, 0.76, 0.42), 0.45 * smoothstep(0.7, 1.6, e.y) * smoothstep(0.2, 0.9, cos(round_ * 11.0)) * detail(0.2, thin)); // green lines run down from the stalk
    lum += 0.16 * smoothstep(0.24, 0.0, abs(round_ + 0.38)) * detail(0.3, thin);
    if (abs(e.x - 0.03) < max(0.13, thin * 0.6) && e.y > 1.58 && e.y < 2.05) { inside = 0.5; rgb = vec3(0.72, 0.62, 0.42); lum = 0.62; skin = WOOD; }
  } else if (kind == 8) { // pumpkin
    vec2 e = k / vec2(1.28, 0.98);
    float bow = sqrt(max(1.0 - e.y * e.y, 0.04)), x = clamp(e.x / bow, -1.0, 1.0), rib = abs(cos(asin(x) * 4.5));
    float dip = 0.1 * smoothstep(0.5, 0.0, abs(e.x)) * step(0.0, e.y);
    inside = length(e) * (1.0 + 0.035 * (1.0 - rib)) + dip * smoothstep(0.6, 1.0, e.y);
    float groove = smoothstep(0.5, 0.0, rib) * detail(0.24, thin);
    lum = 0.66 - 0.32 * groove + 0.24 * shine - 0.14 * smoothstep(0.2, -0.9, e.y);
    rgb = mix(rgb, rgb * vec3(0.92, 0.62, 0.5), groove);
    float sx = k.x - 0.05 - 0.45 * (k.y - 0.75) * (k.y - 0.75), sw = 0.13 + 0.2 * smoothstep(1.02, 0.72, k.y);
    if (abs(sx) < sw && k.y > 0.76 && k.y < 1.36) { inside = 0.5; rgb = vec3(0.7, 0.66, 0.42); lum = 0.56 + 0.2 * cos(sx / sw * 7.0) * detail(0.12, thin); skin = WOOD; }
  } else if (kind == 9) { // zinnia: rows of broad petals stacked round a gold ring
    k.y /= 0.86;
    float a = atan(k.y, k.x + 1e-5), len = length(k), show = detail(0.22, thin);
    float outer = 1.0 - 0.2 * pow(abs(sin(a * 6.0)), 3.0), mid = 0.72 - 0.13 * pow(abs(cos(a * 6.0)), 3.0), inner = 0.48 - 0.08 * pow(abs(sin(a * 4.0)), 3.0);
    inside = len / outer;
    float from = len < inner ? 0.2 : len < mid ? inner : mid, to = len < inner ? inner : len < mid ? mid : outer;
    float s = clamp((len - from) / max(to - from, 0.05), 0.0, 1.0);
    lum = mix(0.74, 0.44 + 0.52 * smoothstep(0.0, 0.8, s), show);
    rgb = mix(rgb * vec3(0.86, 0.6, 0.74), rgb, mix(0.8, smoothstep(0.0, 0.6, s), show));
    float eye_ = smoothstep(0.3, 0.24, len), gold = eye_ * smoothstep(0.1, 0.17, len);
    rgb = mix(mix(rgb, vec3(0.62, 0.26, 0.3), eye_), vec3(1.0, 0.86, 0.36), gold);
    lum = mix(mix(lum, 0.45, eye_), 0.84 + 0.16 * cos(a * 7.0) * detail(0.12, thin), gold);
  } else if (kind == 43) { // marigold: orange and yellow ones are ruffled balls; red ones have broad petals round a gold tuft
    k.y /= 0.88; skin = PETAL;
    float seed = fieldSeed(vec2(k.x, k.y * 0.88)) * 6.2832, a = atan(k.y, k.x + 1e-5), len = length(k), show = detail(0.17, thin);
    bool broad = rgb.g < rgb.r * 0.58;
    float from = 0.0, to = 0.0, n = 0.0;
    for (int i = 0; i < 4; i++) { // rows of petals, the inner ones lying over the outer
      n = float(i); from = to;
      if (broad) to = i == 0 ? 0.34 + 0.05 * sin(a * 9.0 + seed) : i == 1 ? 0.5 + 0.12 * abs(cos(a * 3.0 + seed)) : 0.02 + (i == 2 ? 0.76 : 0.96) - 0.2 * pow(abs(sin(a * (i == 2 ? 3.5 : 4.0) + seed * n)), 5.0) + 0.02 * sin(a * 21.0);
      else to = (0.3 + 0.225 * n) * (1.0 + (0.1 * sin(a * (5.0 + 2.0 * n) + seed + n * 2.0) + 0.06 * sin(a * (11.0 + 3.0 * n) - seed)) * (1.0 - 0.15 * n));
      if (len < to) break;
    }
    inside = len / to < 1.0 ? min(len, 0.95) : 1.0 + len - to;
    float s = clamp((len - from) / max(to - from, 0.04), 0.0, 1.0), lit = 0.8 + 0.24 * k.y - 0.1 * k.x;
    if (broad) {
      float fold = 0.7 + 0.3 * cos(a * (n < 1.5 ? 6.0 : n < 2.5 ? 7.0 : 8.0) + 2.0 * seed * (n < 1.5 ? 1.0 : n));
      lum = mix(0.6, n < 0.5 ? 0.5 + 0.48 * hash(floor(k * 11.0) + seed) : 0.34 + 0.4 * smoothstep(0.0, 0.5, s) * fold + 0.24 * smoothstep(0.72, 0.95, s), show) * (0.86 + 0.2 * lit);
      rgb = n < 0.5 ? mix(vec3(0.95, 0.55, 0.16), vec3(1.0, 0.84, 0.32), lum) : mix(mix(vec3(0.66, 0.13, 0.1), vec3(0.95, 0.3, 0.13), s * fold), vec3(1.0, 0.72, 0.24), smoothstep(0.76, 0.95, s) * show + 0.25 * (1.0 - show));
      if (n > 0.5 && n < 1.5) rgb = mix(rgb, vec3(1.0, 0.62, 0.2), 0.55);
    } else {
      float frill = 0.5 + 0.5 * sin(a * (13.0 + 5.0 * n) + seed * 2.0 + 3.0 * s);
      lum = mix(0.72, 0.3 + 0.62 * smoothstep(0.0, 0.8, s) * (0.72 + 0.28 * frill), show) * lit * 1.18;
      rgb *= mix(vec3(0.92, 0.6, 0.42), vec3(1.04, 1.04, 1.08), smoothstep(0.25, 0.8, lum));
    }
    if (lum < 0.5) { skin = STROKE; lum += 0.12; fieldAngle = fieldLie(broad ? k : vec2(-k.y, k.x)); } // the folds between
  } else if (kind == 11) { // corn: an ear in its husk, parted to show the kernels, silk at the tip
    vec3 ear = fieldEar(k);
    float ripe = vFruit[int(ear.z)].w, open_ = smoothstep(0.84, 0.97, ripe), seed = float(vId) * 1.7 + 3.0 * ear.z, seen = detail(0.12, thin);
    vec2 a = ear.xy;
    float s = dot(k, a), v = k.x * a.y - k.y * a.x; // along the ear from its foot at -2.7 to its tip at 2.1, and across
    // Ripe ears have opened: the husk has slipped down to a cup, and its leaves flop over the rim
    float u = clamp((s + 2.7) / 4.9, 0.0, 1.0), wide = 0.78 * pow(smoothstep(-0.02, 0.4, u), 0.7) * (1.0 - 0.72 * smoothstep(0.55, 1.0, u)), rim = mix(2.3, -0.75, open_) + 0.3 * open_ * cos(v * 5.0 + seed);
    float c_ = clamp((s + 1.0) / 3.05, 0.0, 1.0), cob = 0.6 * sqrt(max(1.0 - c_ * c_ * c_ * c_, 0.0)) * (1.0 - 0.16 * c_);
    vec3 husk = mix(vec3(0.72, 0.94, 0.42), vec3(0.88, 0.98, 0.6), 0.5 * open_ + 0.25 * sin(seed));
    if (s > -1.0 && s < 2.05 && abs(v) < max(cob, thin * 0.6)) { // rows of plump kernels
      float x = v / cob, lon = asin(clamp(x, -0.99, 0.99));
      vec2 g = vec2(lon * 2.5 + 0.5, s * 3.3 + 0.5 * mod(floor(lon * 2.5 + 0.5), 2.0) * 0.4), cell = floor(g), b = fract(g) - 0.5;
      float dome = 1.0 - smoothstep(0.2, 0.56, length(b * vec2(1.0, 0.94))), light_ = smoothstep(0.24, 0.05, length(b - vec2(-0.12, 0.16)));
      inside = abs(x); rgb = own;
      if (own.b > own.r) { // glass gem: every kernel its own colour
        float gem = hash(cell + 7.0 + seed);
        rgb = gem < 0.2 ? vec3(0.55, 0.6, 0.98) : gem < 0.4 ? vec3(0.78, 0.48, 0.92) : gem < 0.6 ? vec3(1.0, 0.56, 0.68) : gem < 0.8 ? vec3(1.0, 0.86, 0.5) : vec3(0.6, 0.86, 0.86);
      }
      rgb *= 0.92 + 0.14 * hash(cell + seed);
      float show = detail(0.2, thin);
      lum = mix(0.82, 0.56 + 0.34 * dome, show) * (1.0 - 0.4 * smoothstep(0.55, 1.0, inside)) + 0.3 * light_ * show;
      rgb = mix(mix(rgb * vec3(0.82, 0.62, 0.5), rgb, mix(1.0, smoothstep(0.0, 0.4, dome), show)), vec3(1.0, 0.98, 0.86), 0.55 * light_ * show);
      skin = SEED;
    }
    if (s > -2.7 && s < rim && abs(v) < max(wide, thin * 0.6)) { // the husk: leaf wrapped over leaf
      float x = v / wide, wrap = x - 0.34 * sin(s * 0.9 + seed), fold = smoothstep(0.09, 0.0, abs(wrap)) * seen, second = smoothstep(0.08, 0.0, abs(x + 0.62 - 0.12 * s)) * seen;
      inside = abs(x); skin = VEIN;
      lum = (0.84 - 0.12 * x + 0.08 * step(0.0, wrap) + 0.08 * cos((x + 0.05 * s) * 26.0) * seen) * (1.0 - 0.45 * smoothstep(0.6, 1.0, inside)) - 0.3 * fold - 0.16 * second;
      rgb = mix(husk, vec3(0.92, 0.96, 0.7), 0.35 * smoothstep(0.35, 0.0, rim - s) * open_ + 0.2 * step(0.0, wrap));
      rgb = mix(rgb, vec3(0.62, 0.4, 0.36), 0.4 * fold);
      lum -= 0.25 * smoothstep(0.12, 0.0, rim - s) * open_;
    }
    if (open_ > 0.05) for (int i = 0; i < 2; i++) { // peeled back on both sides
      float side = i == 0 ? 1.0 : -1.0, along = (v * side - 0.28) / (1.55 * open_ * (i == 0 ? 1.0 : 0.78)), mid = -0.85 + 0.62 * along - (i == 0 ? 1.7 : 1.35) * along * along;
      if (along < 0.0 || along > 1.0) continue;
      float half_ = 0.46 * (1.0 - along * along) * (0.7 + 0.3 * smoothstep(0.0, 0.3, along)) + 0.02, y = (s - mid) / half_;
      if (abs(y) > 1.0) continue;
      inside = abs(y); skin = VEIN;
      lum = (0.86 + 0.12 * y + 0.08 * cos(y * 15.0) * seen) * (1.0 - 0.45 * smoothstep(0.7, 1.0, abs(y))) - 0.2 * smoothstep(0.1, 0.0, abs(y - 0.1)) * seen;
      rgb = mix(husk, vec3(0.94, 0.98, 0.76), 0.35 + 0.3 * smoothstep(-0.2, 0.8, y));
    }
    // Silk spills over the tip and hangs in a long tassel, pale at first, then rosy, then brown
    vec2 d = k - a * 2.0;
    float way = a.x > 0.0 ? 1.0 : -1.0, low = 0.3 - d.y, // it falls on the outer side, clear of the kernels
      long_ = mix(0.9, 2.1, open_), sag = way * 0.86 * (1.0 - exp(-max(low, 0.0) * 4.5)), across = d.x - sag, thick = 0.17 + 0.17 * smoothstep(0.0, 0.5, low) + 0.05 * sin(low * 5.0 + seed);
    float strand = across * 9.0 + 0.8 * sin(low * 6.0 + across * 9.0 + seed), hair = abs(fract(strand) - 0.5), ends = long_ * (0.72 + 0.4 * hash(vec2(floor(strand), seed)));
    if (low > 0.0 && low < ends && abs(across) < thick && (hair < 0.4 || seen < 0.5 || low < 0.35)) {
      inside = 0.5; skin = STROKE;
      lum = 0.92 + 0.2 * smoothstep(0.35, 0.05, hair) * seen - 0.12 * smoothstep(0.4, 1.0, low / long_);
      rgb = mix(vec3(0.94, 0.95, 0.62), mix(vec3(1.0, 0.7, 0.78), vec3(0.95, 0.62, 0.48), smoothstep(0.35, 1.0, low / long_) * 0.7), mix(0.35, 1.0, open_) * smoothstep(0.0, 0.3, low));
    }
  } else if (kind == 14) { // cucumber
    vec2 e = vec2(k.x - 0.07 * k.y * k.y + 0.12, k.y);
    float y = e.y / 2.3, x = e.x / (0.56 + 0.05 * sin(y * 4.0)), lemon = smoothstep(0.75, 0.9, rgb.r);
    inside = pow(pow(abs(x), 2.0) + pow(abs(y), 4.0), 0.45);
    float streak = smoothstep(0.3, 0.9, cos(x * 9.0 + 0.5 * sin(y * 5.0))) * smoothstep(0.45, -0.8, y) * detail(0.2, thin); // pale, from the flower end up
    vec2 g = vec2(x * 2.4 + 0.5 * mod(floor(e.y * 2.6), 2.0), e.y * 2.6), b = fract(g) - vec2(0.5) - 0.2 * (vec2(hash(floor(g)), hash(floor(g) + 7.0)) - 0.5);
    float seen = detail(0.15, thin), bump = smoothstep(0.26, 0.08, length(b)) * seen, under = smoothstep(0.26, 0.1, length(b + vec2(-0.1, 0.2))) * seen * (1.0 - bump); // spiny warts, each with its shade
    float gloss = smoothstep(0.22, 0.0, abs(x + 0.4)) * smoothstep(0.85, 0.5, abs(y)) * (0.65 + 0.35 * sin(y * 11.0));
    rgb *= mix(mix(vec3(0.84, 0.95, 0.72), vec3(0.5, 0.78, 0.56), smoothstep(-0.7, 0.6, y)), vec3(1.0), lemon); // darkest at the shoulder
    lum = 0.6 + 0.14 * smoothstep(0.8, -0.6, x) + 0.16 * streak + 0.24 * bump - 0.18 * under + 0.24 * gloss * detail(0.25, thin);
    rgb = mix(rgb, vec3(0.86, 0.96, 0.6), 0.5 * streak + 0.3 * bump);
    rgb = mix(rgb, vec3(0.95, 1.0, 0.88), 0.5 * gloss * detail(0.25, thin));
    if (y < -0.95) rgb = vec3(0.95, 0.8, 0.42);
    if (y > 0.86 && abs(e.x) < 0.42 - 0.9 * (y - 0.86)) { rgb = green * vec3(0.8, 1.06, 0.62); lum = 0.7; } // the shoulder narrows into the stalk
  } else if (kind == 15) { // sunflower: two rows of long pointed petals, none quite alike, round a dark disc of seeds
    float r = fract(fieldRow * 0.37), lean = (r - 0.5) * 0.7;
    k = vec2(k.x * cos(lean) + k.y * sin(lean), (k.y * cos(lean) - k.x * sin(lean)) / (0.84 + 0.12 * fract(r * 7.0)));
    float a = atan(k.y, k.x + 1e-5) / 6.2832, len = length(k), best = 9.0, side = 0.0, bit = 0.0, row_ = 0.0;
    bool red = rgb.g < rgb.r * 0.65;
    for (int i = 0; i < 2; i++) { // the front row hides the one behind
      float f = float(i), t = (a + len * 0.012 * sin(r * 40.0)) * 17.0 + 0.5 * f + r * 5.0, n = mod(floor(t), 17.0), h = hash(vec2(n, f * 5.0 + r * 13.0));
      float x = fract(t) - 0.5 + 0.22 * (h - 0.5) * smoothstep(0.4, 1.0, len), reach = (f < 0.5 ? 0.87 : 0.94) + 0.16 * (h - 0.4), s = (len - 0.36) / (reach - 0.36);
      float w = 0.76 * pow(max(1.0 - s, 0.0), 0.6) * (0.62 + 0.75 * s); // widest a third of the way out, then a long point
      if (s < 1.0 && abs(x) < max(w, thin * 0.5 * 17.0 / (6.2832 * max(len, 0.3)))) { best = abs(x) / max(w, 0.05); side = x; bit = h; row_ = f; break; }
    }
    inside = best < 1.05 ? min(len, 0.9) : 9.0;
    vec2 c = k - vec2(0.0, -0.02);
    float disc = length(c), ca = atan(c.y, c.x + 1e-5) / 6.2832, rim = 0.43 + 0.014 * sin(ca * 6.2832 * 17.0);
    if (disc < rim) {
      // Seed n sits at n * 137.5 degrees and radius sqrt(n), so rows 13 and 21 apart line up into spirals
      float n = disc * disc * 640.0;
      float seed = 0.5 + 0.25 * (cos(6.2832 * (ca * 13.0 + 0.03444 * n)) + cos(6.2832 * (ca * 21.0 - 0.02129 * n)));
      float ring_ = smoothstep(0.24, 0.3, disc) * smoothstep(0.42, 0.34, disc); // the florets open now, dusted with pollen
      skin = SEED; inside = disc; fieldAngle = 0.5; // matt, so no highlight
      lum = mix(0.34, 0.12 + 0.56 * seed * seed, detail(0.06, thin)) + 0.26 * ring_ * mix(0.6, seed, detail(0.06, thin)) - 0.08 * smoothstep(0.36, 0.43, disc);
      rgb = mix(vec3(0.5, 0.3, 0.2), vec3(0.96, 0.6, 0.24), 0.85 * ring_ * seed);
      rgb = mix(rgb, vec3(0.56, 0.56, 0.3), smoothstep(0.17, 0.05, disc));
    } else if (inside < 1.0) {
      float s = clamp((len - 0.4) / 0.55, 0.0, 1.0), fold = 1.0 - smoothstep(0.0, 0.3, abs(best * sign(side) + 0.15)), fine = detail(0.09, thin);
      lum = (0.62 + 0.2 * s + 0.2 * (bit - 0.5) + 0.14 * sign(side) * fine * (k.x > 0.0 ? 1.0 : -1.0) - 0.16 * fold * fine) * (row_ < 0.5 ? 1.12 : 0.74);
      lum *= 1.0 - 0.5 * smoothstep(0.66, 1.0, best) * fine;
      lum *= 0.55 + 0.45 * smoothstep(rim, rim + 0.1, disc); // shade round the disc
      rgb = mix(rgb * mix(vec3(1.0, 0.9, 0.62), vec3(1.0, 1.02, 1.0), bit), red ? vec3(0.62, 0.16, 0.14) : vec3(1.0, 0.56, 0.16), (red ? 0.85 : 0.6) * smoothstep(0.7, 0.42, len));
      if (row_ > 0.5) rgb *= vec3(0.96, 0.8, 0.66);
      if (lum < 0.5) { skin = STROKE; lum += 0.1; fieldAngle = fieldLie(k); }
    } else if (len < 0.8 && abs(fract(a * 17.0 + r * 5.0 + 0.25) - 0.5) < 0.42 * (0.8 - len) / 0.3) { inside = 0.8; skin = STROKE; lum = 0.42; rgb = green * vec3(0.84, 1.02, 0.7); fieldAngle = fieldLie(k); } // green scales behind
  } else return false;
  return true;
}`;
