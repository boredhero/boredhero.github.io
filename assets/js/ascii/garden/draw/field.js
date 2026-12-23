// Corn, squashes, peas, cucumbers, sunflowers and cut flowers: how each plant and its produce is drawn.
// Shared strokes and leaves come from kit.js. See crops.js for sizes, colours and where fruit hangs.
export default `
bool fieldPlant(vec2 q, int kind, float h, float row, float pad, vec3 rgb, float dry, inout Ink ink) {
  if (kind == 0) { // corn
    stem(q, 0.0, 0.026, h, pad, rgb, 0.0, ink);
    for (int i = 0; i < 9; i++) {
      float f = float(i), r = hash(vec2(f, row));
      leaf(q, vec2(0.0, h * (0.08 + f * 0.09)), row + f * 3.14159 + (r - 0.5) * 1.1, h * (0.4 - 0.018 * abs(f - 4.0)), h * (0.26 + 0.02 * f), h * (0.4 + 0.1 * r - 0.012 * f), 0.042, pad * 0.75, rgb, ink, 0.0);
    }
    float up = q.y - h * 0.97;
    if (up > 0.0 && up < 0.36) for (int i = 0; i < 5; i++) {
      float a = (float(i) - 2.0) * 0.3;
      if (abs(q.x - up * a - up * up * a * 1.6) < max(0.012, pad * 0.55)) { ink.c = vec4(0.66, STROKE, 0.1, 0.5 - a * 0.3); ink.rgb = vec3(0.95, 0.82, 0.55); }
    }
  } else if (kind == 8) { // zucchini, squash, pumpkin: big leaves on hollow stalks
    for (int i = 0; i < 10; i++) {
      float f = float(i), d = row + f * 2.4, r = hash(vec2(f, row)), near = -sin(d - turn);
      vec2 at = vec2(cos(d - turn) * (0.24 + 0.32 * r), h * (0.42 + 0.44 * hash(vec2(row, f)) - 0.12 * near));
      float k = q.y / at.y;
      if (k > 0.0 && k < 1.0 && abs(q.x - at.x * k * k) < max(0.012, pad * 0.6) && ink.front < near - 0.3) { ink.c = vec4(0.4, STROKE, 0.0, 0.5 - at.x * 0.4); ink.rgb = rgb; }
      pad_(q, at, 0.165 + 0.06 * r, 5.0, (r - 0.5) * 1.2, near, pad, rgb, ink);
    }
  } else if (kind == 11 || kind == 12) { // peas and cucumbers climbing twine
    float broad = kind == 12 ? 1.0 : 0.0;
    if (abs(abs(q.x) - 0.13) < max(0.006, pad * 0.4) && q.y < h * 1.06) { ink.c = vec4(0.42, SOLID, 0.1, 0.0); ink.rgb = vec3(0.82, 0.72, 0.64); ink.front = -0.9; }
    stem(q, 0.1 * sin(q.y * 7.0 + row), 0.011, h, pad, rgb, 0.12 * cos(q.y * 7.0 + row), ink);
    for (int i = 0; i < 13; i++) {
      float f = float(i), r = hash(vec2(f, row)), k = f / 12.0, d = row + f * 2.4, near = -sin(d - turn);
      vec2 at = vec2(cos(d - turn) * (0.13 + 0.05 * r), h * (0.07 + 0.9 * k));
      if (broad > 0.5) pad_(q, at, 0.125 - 0.035 * k, 5.0, (r - 0.5), near, pad, rgb, ink);
      else pad_(q, at, 0.066, 1.0, 1.57 * sign(cos(d - turn)), near, pad, rgb, ink);
    }
  } else if (kind == 14) { // sunflower
    stem(q, 0.03 * sin(q.y * 1.6 + row), 0.022, h * 0.97, pad, rgb, 0.0, ink);
    for (int i = 0; i < 7; i++) {
      float f = float(i), r = hash(vec2(f, row));
      leaf(q, vec2(0.0, h * (0.16 + 0.105 * f)), row + f * 2.4, 0.42 - 0.02 * f, 0.18 + 0.1 * r, 0.32, 0.085, pad * 0.7, rgb, ink, 0.0);
    }
  } else if (kind == 15) { // zinnia and marigold: a leafy mound with stalks
    for (int i = 0; i < 9; i++) {
      float f = float(i), d = row + f * 2.4;
      stem(q, cos(d - turn) * 0.2 * q.y / h, 0.007, h * (0.6 + 0.06 * mod(f, 4.0)), pad * 0.7, rgb, -0.08 * cos(d - turn), ink);
      leaf(q, vec2(cos(d - turn) * 0.05, h * (0.1 + 0.06 * f)), d, 0.17, 0.11, 0.12, 0.045, pad * 0.7, rgb, ink, 5.0);
    }
  } else return false;
  return true;
}

// k: position in units of the fruit's size. inside < 1 is part of the fruit. thin: one character, in the same units.
bool fieldFruit(vec2 k, int kind, float thin, float shine, vec3 green, inout float inside, inout float lum, inout vec3 rgb, inout float skin) {
  if (kind == 6) {
    vec2 e = vec2(k.x + k.y * 0.22, k.y) / vec2(0.44, 1.75); inside = length(e); lum = 0.6 + 0.35 * abs(cos(k.y * 4.4));
  } else if (kind == 7) {
    vec2 e = vec2(k.x, k.y - 0.12 * k.x) / vec2(2.7, 0.76); inside = pow(pow(abs(e.x), 3.0) + pow(abs(e.y), 2.0), 0.4); lum = 0.5 + 0.32 * step(0.45, fract(e.y * 2.4)) + 0.16 * smoothstep(-0.5, 0.6, e.y); if (e.x > 0.93) rgb = vec3(0.97, 0.8, 0.45);
  } else if (kind == 8) {
    vec2 e = k / vec2(1.32, 1.0); inside = length(e); float rib = abs(sin(asin(clamp(e.x / max(sqrt(1.0 - e.y * e.y), 0.1), -1.0, 1.0)) * 4.0)); lum = 0.36 + 0.36 * rib + 0.3 * shine; if (abs(k.x - 0.08) < 0.13 && k.y > 0.8 && k.y < 1.35) { inside = 0.5; rgb = green; lum = 0.6; }
  } else if (kind == 9) {
    // layered petals round a gold eye
    float a = atan(k.y, k.x), len = length(k), layer = len > 0.62 ? 0.0 : 1.0, petal = abs(cos(a * 4.0 + layer * 1.57));
    inside = len / (0.72 + 0.28 * petal);
    lum = (0.34 + 0.66 * petal) * (0.62 + 0.38 * smoothstep(layer > 0.5 ? 0.3 : 0.62, layer > 0.5 ? 0.62 : 1.0, len));
    rgb = mix(rgb, rgb * vec3(0.92, 0.66, 0.74), 1.0 - petal);
    if (len < 0.26) { rgb = vec3(1.0, 0.86, 0.45); lum = 1.0; }
  } else if (kind == 11) {
    vec2 e = vec2(k.x - k.y * 0.18, k.y) / vec2(0.8, 2.4); inside = length(e); vec2 g = abs(fract(vec2(e.x * 3.0, k.y * 2.2)) - 0.5); lum = 0.66 + 0.34 * step(g.x + g.y, 0.5); if (e.y < -0.12 - 0.35 * abs(e.x)) { rgb = green; lum = 0.62; } if (e.y > 0.86) rgb = vec3(0.93, 0.72, 0.5);
  } else if (kind == 14) {
    vec2 e = vec2(k.x - 0.08 * k.y * k.y, k.y) / vec2(0.62, 2.3); inside = pow(pow(abs(e.x), 2.0) + pow(abs(e.y), 3.0), 0.45); lum = 0.5 + 0.4 * step(0.5, fract(e.x * 1.7 + 0.2)); if (e.y < -0.9) rgb = vec3(0.98, 0.85, 0.5);
  } else if (kind == 15) {
    // sunflower
    float a = atan(k.y, k.x), len = length(k), petal = abs(cos(a * 9.0));
    inside = len / (0.8 + 0.2 * petal);
    if (len < 0.44) { skin = SEED; lum = 0.3 + 0.45 * step(0.5, fract(a * 3.342 + len * 7.0)) * smoothstep(0.0, 0.4, len); rgb = vec3(0.86, 0.52, 0.36); }
    else { lum = 0.36 + 0.64 * petal; rgb = mix(rgb, vec3(1.0, 0.62, 0.32), smoothstep(0.75, 0.44, len)); }
  } else return false;
  return true;
}`;
