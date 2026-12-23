// Tomatoes, peppers, black raspberries and strawberries: how each plant and its produce is drawn.
// Shared strokes and leaves come from kit.js. See crops.js for sizes, colours and where fruit hangs.
export default `
bool fruitingPlant(vec2 q, int kind, float h, float row, float pad, vec3 rgb, float dry, inout Ink ink) {
  if (kind == 1) { // tomato on a stake
    if (abs(q.x - 0.06) < max(0.016, pad * 0.6) && q.y < h * 1.08) { ink.c = vec4(0.6, WOOD, 0.1, 0.0); ink.rgb = vec3(0.82, 0.68, 0.58); ink.front = -0.2; }
    stem(q, 0.04 * sin(q.y * 5.0 + row), 0.018, h * 0.92, pad, rgb, 0.0, ink);
    for (int i = 0; i < 12; i++) {
      float f = float(i), r = hash(vec2(f, row)), k = f / 11.0;
      float rag = 0.6 + 0.6 * hash(vec2(floor(q.x * 24.0), f + row));
      leaf(q, vec2(0.0, h * (0.14 + k * 0.82)), row + f * 2.4, (0.5 - 0.22 * k * k) * (0.8 + 0.35 * r), 0.25 + 0.18 * r, 0.3 + 0.2 * r, 0.12 * rag, pad * 0.7, rgb, ink, 5.0);
    }
  } else if (kind == 2) { // pepper bush
    stem(q, 0.0, 0.018, h * 0.5, pad, rgb, 0.0, ink);
    for (int i = 0; i < 12; i++) {
      float f = float(i), r = hash(vec2(f, row)), d = row + f * 2.4;
      leaf(q, vec2(cos(d - turn) * 0.09, h * (0.32 + 0.056 * f)), d, 0.26 + 0.08 * r, 0.16 + 0.12 * r, 0.22, 0.05, pad * 0.7, rgb, ink, 0.0);
    }
  } else if (kind == 9) { // raspberry: arching canes
    for (int i = 0; i < 6; i++) {
      float f = float(i), d = row + f * 1.35, side_ = cos(d - turn), near = -sin(d - turn), top = h * (0.78 + 0.24 * hash(vec2(f, row)));
      float reach = side_ * 0.62, k = abs(reach) > 0.05 ? q.x / reach : -1.0;
      float arc = top * (1.0 - pow(abs(clamp(k, 0.0, 1.2) * 1.02 - 0.62) / 0.62, 2.0) * (k < 0.62 ? 1.0 : 1.5));
      if (k > 0.0 && k < 1.12 && abs(q.y - arc) < max(0.014, pad * 0.75) * (1.0 + 2.0 * step(k, 0.2)) && q.y > 0.0) { ink.c = vec4(0.52, STROKE, 0.0, 0.5 - sign(reach) * (0.12 + 0.4 * k)); ink.rgb = vec3(0.74, 0.5, 0.66); }
      if (dry < 0.6) for (int j = 0; j < 4; j++) {
        float m = 0.24 + 0.24 * float(j), y = top * (1.0 - pow(abs(m * 1.02 - 0.62) / 0.62, 2.0) * (m < 0.62 ? 1.0 : 1.5));
        leaf(q, vec2(reach * m, y), d + (float(j) - 1.5) * 1.5, 0.19, 0.06, 0.15, 0.045, pad * 0.7, rgb, ink, 0.0);
      }
    }
  } else if (kind == 10) { // strawberry: low trefoils
    for (int i = 0; i < 8; i++) {
      float f = float(i), d = row + f * 2.4, near = -sin(d - turn);
      vec2 at = vec2(cos(d - turn) * 0.23, h * (0.55 + 0.3 * hash(vec2(f, row)) - 0.12 * near));
      pad_(q, at, 0.085, 3.0, 0.0, near, pad, rgb, ink);
    }
  } else return false;
  return true;
}

// k: position in units of the fruit's size. inside < 1 is part of the fruit. thin: one character, in the same units.
bool fruitingFruit(vec2 k, int kind, float thin, float shine, vec3 green, inout float inside, inout float lum, inout vec3 rgb, inout float skin) {
  if (kind == 0) {
    inside = length(k); lum = 0.36 + 0.6 * shine; if (k.y > 0.78) rgb = green;
  } else if (kind == 1) {
    vec2 e = k / vec2(0.74, 1.3); inside = length(e) + 0.12 * max(0.0, -e.y) * abs(e.x); lum = 0.36 + 0.6 * smoothstep(1.2, 0.1, length(e - vec2(-0.3, 0.3))); if (e.y > 0.82) rgb = green;
  } else if (kind == 2) {
    float t = (0.5 - k.y) / 3.4; float w = 0.78 * sqrt(max(0.0, 1.0 - t * t)); inside = t < 0.0 || t > 1.0 ? 9.0 : abs(k.x - 0.35 * t * t) / max(w, 0.05); lum = 0.92 - 0.4 * smoothstep(-0.4, 0.9, k.x / w); if (t < 0.07) rgb = green;
  } else if (kind == 3) {
    vec2 e = abs(k / vec2(0.95, 1.12)); inside = pow(pow(e.x, 3.0) + pow(e.y, 3.0), 0.333); lum = 0.42 + 0.34 * shine + 0.2 * abs(cos(k.x * 4.2)); if (k.y > 0.86 && abs(k.x) < 0.45) rgb = green;
  } else if (kind == 4) {
    vec2 e = k / vec2(0.92, 1.08); inside = length(e); vec2 g = k * 3.1; g.x += 0.5 * mod(floor(g.y), 2.0); lum = 0.3 + 0.62 * smoothstep(0.62, 0.12, length(fract(g) - vec2(0.4, 0.6))); if (k.y > 0.92) rgb = green;
  } else if (kind == 5) {
    float t = (0.85 - k.y) / 2.05; float w = 1.02 * sqrt(max(0.0, 1.0 - pow(max(t, 0.0), 1.7))); inside = t < 0.0 || t > 1.0 ? 9.0 : abs(k.x) / max(w, 0.05); lum = 0.62 + 0.3 * shine; vec2 g = k * 2.6; g.x += 0.5 * mod(floor(g.y), 2.0); if (length(fract(g) - 0.5) < 0.17) { lum = 1.0; rgb = vec3(1.0, 0.9, 0.62); } if (t < 0.14) { rgb = green; lum = 0.8; }
  } else return false;
  return true;
}`;
