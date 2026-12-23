// Basil, garlic, rosemary, beets, carrots and kale: how each plant and its produce is drawn.
// Shared strokes and leaves come from kit.js. See crops.js for sizes, colours and where fruit hangs.
export default `
bool leafyPlant(vec2 q, int kind, float h, float row, float pad, vec3 rgb, float dry, inout Ink ink) {
  if (kind == 3) { // basil
    for (int i = 0; i < 12; i++) {
      float f = float(i), d = row + f * 2.4;
      leaf(q, vec2(cos(d - turn) * 0.06, h * (0.16 + 0.066 * f)), d, 0.21 - 0.007 * f, 0.14, 0.17, 0.05, pad * 0.7, rgb, ink, 0.0);
    }
  } else if (kind == 4) { // garlic: a fan of strappy leaves
    stem(q, 0.0, 0.016, h * 0.5, pad, vec3(0.93, 0.9, 0.82), 0.0, ink);
    for (int i = 0; i < 7; i++) {
      float f = float(i), s = mod(f, 2.0) * 2.0 - 1.0;
      leaf(q, vec2(0.0, h * (0.14 + 0.08 * f)), turn + (s > 0.0 ? 0.35 : 2.8) + (hash(vec2(f, row)) - 0.5) * 0.5, 0.26 + 0.05 * hash(vec2(row, f)), h * 0.85, h * 0.42, 0.013, pad * 0.6, rgb, ink, 0.0);
    }
  } else if (kind == 5) { // rosemary
    for (int i = 0; i < 9; i++) {
      float f = float(i), a = (f - 4.0) / 4.0, top = h * (1.08 - 0.35 * abs(a) - 0.18 * hash(vec2(f, row))), k = q.y / top;
      float x = q.x - a * (0.07 + 0.2 * k);
      if (k > 0.0 && k < 1.0 && abs(x) < max(0.034 * (1.15 - k), pad * 0.6)) { ink.c = vec4(0.32 + 0.4 * k, STROKE, 0.0, 0.5 - sign(x) * 0.17 - a * 0.12); ink.rgb = k > 0.72 && hash(floor(q * 60.0)) > 0.7 ? vec3(0.76, 0.74, 0.98) : rgb; }
    }
  } else if (kind == 6) { // beet: red stems, broad crinkled leaves
    for (int i = 0; i < 8; i++) {
      float f = float(i), d = row + f * 2.4, side_ = cos(d - turn), r = hash(vec2(f, row));
      float k = q.y / (h * (0.72 + 0.28 * r)), x = q.x - side_ * 0.17 * k * k;
      if (k > 0.0 && k < 0.6 && abs(x) < max(0.011, pad * 0.6)) { ink.c = vec4(0.62, STROKE, 0.0, 0.5 - side_ * 0.15); ink.rgb = vec3(0.86, 0.38, 0.52); }
      if (k > 0.38 && k < 1.0) {
        float w = 0.062 * sin((k - 0.38) / 0.62 * 3.0) * (0.85 + 0.3 * noise(vec2(k * 22.0, f)));
        if (abs(x) < max(w, pad * 0.6)) { bool rib = abs(x) < max(0.007, pad * 0.35); ink.c = vec4(rib ? 0.72 : 0.36 + 0.2 * k, STROKE, 0.0, 0.5 - side_ * 0.18 - x * 3.0); ink.rgb = rib ? vec3(0.88, 0.42, 0.56) : mix(rgb, vec3(0.55, 0.72, 0.45), 0.55 + 0.4 * r); }
      }
    }
  } else if (kind == 7) { // carrot: feathery tops
    for (int i = 0; i < 9; i++) {
      float f = float(i), a = (f - 4.0) / 4.0, r = hash(vec2(f, row)), top = h * (1.0 - 0.3 * a * a - 0.2 * r), k = q.y / top;
      if (k < 0.0 || k > 1.0) continue;
      float x = q.x - a * 0.17 * k * k * 1.2, w = 0.036 * smoothstep(0.25, 0.7, k) * (1.25 - k);
      bool frond = abs(x) < w && fract(q.y * 34.0 + abs(x) * 30.0 + r) < 0.55;
      if (abs(x) < max(0.006, pad * 0.45) || frond) { ink.c = vec4(0.34 + 0.4 * k, STROKE, 0.0, 0.5 - (frond ? sign(x) * 0.22 : a * k * 0.2)); ink.rgb = rgb; }
    }
  } else if (kind == 13) { // kale: frilled leaves on a thick stalk
    stem(q, 0.0, 0.026, h * 0.55, pad, vec3(0.82, 0.86, 0.72), 0.0, ink);
    for (int i = 0; i < 11; i++) {
      float f = float(i), d = row + f * 2.4, frill = 0.7 + 0.7 * noise(vec2(q.x * 48.0, q.y * 48.0 + f * 5.0));
      leaf(q, vec2(0.0, h * (0.2 + 0.055 * f)), d, 0.34 - 0.012 * f, 0.26 + 0.025 * f, 0.26, 0.055 * frill, pad * 0.7, mix(rgb, vec3(0.72, 0.58, 0.78), 0.45 * hash(vec2(row, 2.0))), ink, 0.0);
    }
  } else return false;
  return true;
}

// k: position in units of the fruit's size. inside < 1 is part of the fruit. thin: one character, in the same units.
bool leafyFruit(vec2 k, int kind, float thin, float shine, vec3 green, inout float inside, inout float lum, inout vec3 rgb, inout float skin) {
  if (kind == 10) {
    vec2 e = k / vec2(0.95, 0.86); inside = k.y < -0.55 ? 9.0 : length(e); lum = 0.6 + 0.35 * shine - 0.15 * step(0.72, fract(k.y * 3.0));
  } else if (kind == 12) {
    vec2 e = k / vec2(1.0, 0.92); float neck = 0.24; inside = k.y > 0.55 ? (k.y < 1.7 ? abs(k.x) / neck : 9.0) : length(e); lum = 0.62 + 0.3 * abs(cos(k.x * 5.0)); if (k.y < -0.72) inside = 9.0;
  } else if (kind == 13) {
    vec2 e = k / vec2(0.8, 1.15); inside = length(e) + 0.18 * noise(k * 5.0); lum = 0.62 + 0.38 * step(abs(k.x), 0.14);
  } else return false;
  return true;
}`;
