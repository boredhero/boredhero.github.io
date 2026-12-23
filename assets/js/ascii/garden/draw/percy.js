// Percy, a stout orange tabby. Drawn flat, like the plants, in metres from his feet; he faces +x.
// Poses: 0 sitting, 1 stretched out, 2 curled up asleep, 3 walking past, 4 walking away, 5 walking towards you.
export default `
struct Cat { float lum; float mat; float angle; vec3 rgb; bool on; };
const vec3 GINGER = vec3(1.0, 0.63, 0.30), RUST = vec3(0.86, 0.43, 0.19), CREAM = vec3(1.0, 0.91, 0.80), PINK = vec3(1.0, 0.64, 0.62);

float oval(vec2 q, vec2 at, vec2 r) { vec2 d = (q - at) / r; return (length(d) - 1.0) * min(r.x, r.y); }
float limb(vec2 q, vec2 a, vec2 b, float r) { vec2 p = q - a, d = b - a; return length(p - d * clamp(dot(p, d) / dot(d, d), 0.0, 1.0)) - r; }
// Lays one shape over what is already there, with a soft dark rim. d < 0 is inside.
void lay(float d, vec3 rgb, float lum, float angle, inout Cat cat) {
  if (d > 0.0) return;
  cat = Cat(lum * mix(0.5, 1.0, smoothstep(0.0, 0.026, -d)), FUR, angle, rgb, true);
}
// Pale fur blended in, with no edge of its own
void bib(vec2 q, vec2 at, vec2 r, inout Cat cat) {
  float k = smoothstep(1.1, 0.55, length((q - at) / r));
  if (cat.on) { cat.rgb = mix(cat.rgb, CREAM, 0.8 * k); cat.lum = mix(cat.lum, 0.95, k); }
}
vec3 tabby(float wave, float amount, float pad, float width) { return mix(GINGER, RUST, smoothstep(0.1, 0.75, wave) * amount * detail(width, pad)); }
void leg(vec2 q, vec2 hip, vec2 foot, float r, float pad, inout Cat cat) {
  vec3 rgb = mix(tabby(sin(q.y * 95.0), 0.85, pad, 0.03), CREAM, smoothstep(0.045, 0.02, q.y - foot.y + 0.02)); // rings, and white toes
  lay(limb(q, hip, foot, r), rgb, 0.84, 0.5, cat);
  lay(oval(q, foot + vec2(0.008, 0.0), vec2(r * 1.25, r * 0.85)), CREAM, 0.95, 0.0, cat);
}
void tail(vec2 q, vec2 a, vec2 b, vec2 c, float pad, inout Cat cat) { // a curve through three points
  float best = 9.0, along = 0.0;
  for (int i = 0; i < 9; i++) {
    float k = (float(i) + 0.5) / 9.0;
    vec2 p = mix(mix(a, b, k), mix(b, c, k), k);
    float d = length(q - p);
    if (d < best) { best = d; along = k + dot(q - p, normalize(c - a)) * 0.5; }
  }
  lay(best - 0.036, tabby(sin(along * 34.0), 1.0, pad, 0.04), 0.8, 0.5, cat);
}
void face(vec2 q, float size, float blink, bool front, float pad, inout Cat cat) {
  q /= size; pad /= size;
  float side_ = sign(q.x), x = abs(q.x);
  // Wide-set ears with pale insides
  vec2 ear = vec2(x - 0.083, q.y - 0.054);
  float tip = ear.y / 0.084, lean = ear.x - 0.05 * tip;
  float edge = max(abs(lean) - 0.05 * (1.0 - tip), -ear.y - 0.03);
  if (tip < 1.0) {
    lay(edge, GINGER, 0.78, 0.5 - side_ * 0.1, cat);
    if (front) lay(max(abs(lean + 0.002) - 0.031 * (1.0 - tip * 1.12), -ear.y - 0.01), mix(PINK, CREAM, 0.35), 0.86, 0.5, cat);
  }
  float skull = min(oval(q, vec2(0.0), vec2(0.122, 0.102)), oval(vec2(x, q.y), vec2(0.062, -0.034), vec2(0.064, 0.054)));
  float brow = sin(x * 100.0 - 1.2) * smoothstep(0.022, 0.05, q.y) * smoothstep(0.1, 0.05, x); // the M on his forehead
  float cheek = sin((q.y + x * 0.55) * 120.0) * smoothstep(0.064, 0.09, x) * smoothstep(0.05, 0.0, q.y);
  vec3 coat = tabby(max(brow, cheek), 0.95, pad, 0.026);
  lay(skull, coat, 0.86 + 0.12 * smoothstep(-0.05, 0.08, q.y), 0.5 - q.x * 1.6, cat);
  if (skull > 0.0 || !front) return;
  vec2 eye_ = vec2(x - 0.047, q.y - 0.006 - x * 0.1);
  float pale = smoothstep(1.25, 0.8, length(eye_ / vec2(0.039, 0.03)));
  cat.rgb = mix(cat.rgb, CREAM, 0.5 * pale); cat.lum = mix(cat.lum, 0.95, pale);
  if (length(vec2(q.x, q.y + 0.05) / vec2(0.05, 0.032)) < 1.0) { cat.rgb = CREAM; cat.lum = 1.0; } // white muzzle
  // Heavy-lidded pale green eyes
  float open_ = max((1.0 - blink) * 0.021, blink > 0.6 ? 0.0 : pad * 1.7);
  vec2 rim = vec2(max(0.03, pad * 1.5), max(open_, pad * 0.7));
  if (length(eye_ / rim) < 1.0) {
    bool slit = abs(eye_.x) < max(0.0085, pad * 0.5);
    bool shut = blink > 0.6 || eye_.y > open_ * 0.42;
    cat.rgb = shut ? vec3(0.5, 0.24, 0.15) : slit ? vec3(0.16, 0.16, 0.13) : vec3(0.72, 0.98, 0.6);
    cat.lum = shut ? 0.42 : slit ? 0.1 : 1.0;
    cat.mat = shut || slit ? FUR : SKIN;
  }
  vec2 nose = vec2(q.x, q.y + 0.03);
  if (nose.y < max(0.009, pad * 0.5) && nose.y > -max(0.011, pad * 0.5) && abs(nose.x) < max(0.014 + nose.y * 0.5, pad * 0.7)) { cat.rgb = PINK; cat.lum = 0.92; cat.mat = SKIN; }
  float mouth = abs(q.y + 0.05 + 0.012 * cos(x * 130.0));
  if (x < 0.026 && mouth < pad * 0.5 && pad < 0.007) { cat.rgb = vec3(0.6, 0.32, 0.26); cat.lum = 0.45; }
}
void whiskers(vec2 q, float size, float pad, inout Cat cat) {
  q /= size; pad /= size;
  float x = abs(q.x);
  if (x < 0.05 || x > 0.19 || pad > 0.007) return;
  for (int i = 0; i < 3; i++) {
    float f = float(i) - 1.0, y = -0.048 + f * 0.012 + (x - 0.05) * (f * 0.34 - 0.1) - (x - 0.05) * (x - 0.05) * 1.2;
    if (abs(q.y - y) > pad * 0.55) continue;
    if (cat.on) { if (x > 0.075) { cat.rgb = mix(cat.rgb, CREAM, 0.75); cat.lum = max(cat.lum, 0.95); } }
    else cat = Cat(0.75, STROKE, sign(q.x) * (f * 0.1 - 0.1) + 1.0, CREAM, true);
  }
}
void hat(vec2 q, int day, bool front, float pad, inout Cat cat); // drawn in decor.js
// state: which way he faces (1 or -1), blink, stride, purr
Cat percy(vec2 q, int pose, vec4 state, float pad) {
  Cat cat = Cat(0.0, 0.0, 0.0, vec3(0), false);
  q.x *= state.x;
  float blink = state.y, step_ = state.z, purr = state.w, breath = 0.004 * sin(uTime * 1.7);
  float lazy = 0.03 * sin(uTime * 0.9);
  float stripe = sin(q.x * 52.0 + sin(q.y * 15.0) * 1.3);
  if (pose == 0) {
    tail(q, vec2(0.1, 0.04), vec2(0.27, 0.02), vec2(0.23 + lazy * 0.6, 0.12 + lazy), pad, cat);
    lay(oval(q, vec2(0.0, 0.175), vec2(0.18 + breath, 0.188)), tabby(sin(abs(q.x) * 62.0 + q.y * 16.0), 0.9 * smoothstep(0.06, 0.12, abs(q.x)), pad, 0.045), 0.8, 0.5 - q.x * 1.5, cat);
    lay(oval(vec2(abs(q.x), q.y), vec2(0.122, 0.072), vec2(0.082, 0.077)), tabby(sin(q.y * 80.0), 0.7, pad, 0.035), 0.84, 0.4, cat);
    bib(q, vec2(0.0, 0.25), vec2(0.095, 0.115), cat);
    leg(q, vec2(-0.047, 0.17), vec2(-0.05, 0.024), 0.035, pad, cat);
    leg(q, vec2(0.047, 0.17), vec2(0.05, 0.024), 0.035, pad, cat);
    vec2 h = q - vec2(purr * 0.02 * sin(uTime * 2.2), 0.405 + breath);
    face(h, 1.0, blink, true, pad, cat); whiskers(h, 1.0, pad, cat); hat(h / 1.0, int(uHoliday + 0.5), true, pad / 1.0, cat);
  } else if (pose == 1) {
    tail(q, vec2(-0.27, 0.06), vec2(-0.42, 0.01), vec2(-0.47, 0.06 + lazy), pad, cat);
    lay(oval(q, vec2(-0.07, 0.132), vec2(0.24, 0.134 + breath)), tabby(stripe, 0.9, pad, 0.05), 0.8, 0.1, cat);
    lay(oval(q, vec2(-0.2, 0.116), vec2(0.128, 0.116)), tabby(sin(length(q - vec2(-0.2, 0.1)) * 75.0), 0.75, pad, 0.04), 0.88, 0.3, cat);
    leg(q, vec2(-0.2, 0.04), vec2(-0.3, 0.022), 0.03, pad, cat);
    lay(oval(q, vec2(0.12, 0.165), vec2(0.11, 0.135)), GINGER, 0.86, 0.45, cat);
    bib(q, vec2(0.14, 0.19), vec2(0.09, 0.11), cat);
    leg(q, vec2(0.13, 0.075), vec2(0.36, 0.045), 0.031, pad, cat);
    leg(q, vec2(0.11, 0.045), vec2(0.32, 0.02), 0.032, pad, cat);
    vec2 h = q - vec2(0.155 + purr * 0.02 * sin(uTime * 2.2), 0.315 + breath);
    face(h, 0.98, blink, true, pad, cat); whiskers(h, 0.98, pad, cat); hat(h / 0.98, int(uHoliday + 0.5), true, pad / 0.98, cat);
  } else if (pose == 2) {
    lay(oval(q, vec2(0.0, 0.122), vec2(0.24, 0.128 + breath * 1.6)), tabby(sin(atan(q.y - 0.05, q.x) * 17.0), 0.9, pad, 0.05), 0.82, 0.1 - q.x * 0.6, cat);
    vec2 h = q - vec2(0.105, 0.105 + breath);
    face(h, 0.86, 1.0, true, pad, cat); hat(h / 0.86, int(uHoliday + 0.5), true, pad / 0.86, cat);
    tail(q, vec2(-0.2, 0.05), vec2(-0.02, -0.012), vec2(0.17, 0.05), pad, cat);
  } else if (pose == 3) {
    float s = step_ * 6.2832;
    tail(q, vec2(-0.21, 0.27), vec2(-0.35, 0.33), vec2(-0.31 + lazy, 0.53), pad, cat);
    for (int i = 0; i < 2; i++) { // far legs first
      float o = i == 0 ? 3.1416 : 0.0, dim = i == 0 ? 0.02 : 0.0;
      leg(q, vec2(-0.15 + dim, 0.18), vec2(-0.15 + dim + 0.075 * sin(s + o), 0.022 + 0.035 * max(0.0, cos(s + o))), 0.034, pad, cat);
      leg(q, vec2(0.14 + dim, 0.18), vec2(0.14 + dim + 0.075 * sin(s + o + 1.9), 0.022 + 0.035 * max(0.0, cos(s + o + 1.9))), 0.032, pad, cat);
      if (i == 0) { cat.lum *= 0.6; lay(limb(q, vec2(-0.12, 0.23), vec2(0.12, 0.238), 0.128), tabby(stripe, 0.95, pad, 0.05), 0.84, 0.05, cat); }
    }
    vec2 h = q - vec2(0.235, 0.345 + 0.008 * sin(s * 2.0));
    face(h, 0.95, blink, true, pad, cat); whiskers(h, 0.95, pad, cat); hat(h / 0.95, int(uHoliday + 0.5), true, pad / 0.95, cat);
  } else {
    bool away = pose == 4;
    float s = step_ * 6.2832, sway = 0.012 * sin(s);
    if (!away) tail(q, vec2(0.02, 0.33), vec2(0.07, 0.47), vec2(0.1 + lazy, 0.6), pad, cat);
    if (away) { vec2 h = q - vec2(-sway, 0.4); face(h, 0.95, 0.0, false, pad, cat); hat(h / 0.95, int(uHoliday + 0.5), false, pad / 0.95, cat); }
    leg(q, vec2(-0.07, 0.15), vec2(-0.066, 0.022 + 0.04 * max(0.0, sin(s))), 0.036, pad, cat);
    leg(q, vec2(0.07, 0.15), vec2(0.066, 0.022 + 0.04 * max(0.0, -sin(s))), 0.036, pad, cat);
    lay(oval(q, vec2(sway, 0.235), vec2(0.17, 0.155)), tabby(sin(abs(q.x - sway) * 66.0), 0.9, pad, 0.045), 0.84, 0.5 - q.x, cat);
    if (away) tail(q, vec2(sway, 0.3), vec2(0.03, 0.5), vec2(0.01 + lazy, 0.62), pad, cat);
    else {
      bib(q, vec2(sway, 0.25), vec2(0.092, 0.11), cat);
      vec2 h = q - vec2(sway * 0.5, 0.385);
      face(h, 1.0, blink, true, pad, cat); whiskers(h, 1.0, pad, cat); hat(h / 1.0, int(uHoliday + 0.5), true, pad / 1.0, cat);
    }
  }
  return cat;
}`;
