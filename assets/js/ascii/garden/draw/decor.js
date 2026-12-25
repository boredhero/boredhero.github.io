// Holiday decorations, and Percy's hats. See holidays.js for where they go.
export const holiday = `
const float TAU = 6.28318;
const vec3 COAL = vec3(0.34, 0.3, 0.4), SNOWY = vec3(0.92, 0.95, 1.0), XMAS_RED = vec3(1.0, 0.24, 0.22), GOLD = vec3(1.0, 0.8, 0.34);
const vec3 FLAG_RED = vec3(1.0, 0.27, 0.29), FLAG_BLUE = vec3(0.34, 0.46, 0.96), FLAG_WHITE = vec3(1.0, 0.97, 0.94);

// Lays one shape over what is there. d < 0 is inside; soft is how far in the dark rim reaches, in metres.
void put(float d, float soft, vec3 rgb, float lum, float skin, float angle, inout Ink ink) {
  if (d > 0.0) return;
  ink.c = vec4(lum * mix(0.5, 1.0, smoothstep(0.0, soft, -d)), skin, 0.0, angle);
  ink.rgb = rgb;
}
void glint(vec2 q, vec2 at, float r, float pad, inout Ink ink) { // a highlight
  float k = smoothstep(1.0, 0.3, length(q - at) / r) * detail(r * 1.6, pad);
  ink.rgb = mix(ink.rgb, vec3(1.0, 0.98, 0.94), 0.8 * k);
  ink.c.x = mix(ink.c.x, 1.25, k);
}
void shines(float d, vec3 rgb, float lum, float glow, inout Ink ink) { if (d < 0.0) { ink.c = vec4(lum, LIGHT, glow, 0.0); ink.rgb = rgb; } }
float boxed(vec2 q, vec2 at, vec2 half_) { vec2 d = abs(q - at) - half_; return max(d.x, d.y); }
float ring(vec2 q, vec2 at, vec2 r) { return abs(length((q - at) / r) - 1.0) * min(r.x, r.y); }
// A soft stripe pattern: 0 to 1, about half and half. wave repeats every 1.0; width is one stripe in metres
float striped(float wave, float width, float pad) { return mix(0.5, smoothstep(-0.3, 0.3, sin(wave * TAU)), detail(width, pad)); }
float starry(vec2 d, float r) { // five points
  float a = abs(fract(atan(d.x, d.y) / TAU * 5.0 + 0.5) - 0.5) * 2.0;
  return length(d) - r * mix(1.0, 0.42, a);
}
vec3 festive(float n) {
  n = mod(n, 4.0);
  return n < 0.5 ? vec3(1.0, 0.3, 0.26) : n < 1.5 ? vec3(1.0, 0.8, 0.34) : n < 2.5 ? vec3(0.42, 0.66, 1.0) : vec3(0.98, 0.5, 0.86);
}`;

export default `
// ---- Halloween ----
void jackOLantern(vec2 q, float h, float seed, float pad, inout Ink ink) {
  q *= 0.36 / h; pad *= 0.36 / h;
  float squat = fract(seed * 7.3), pick = floor(fract(seed * 13.7) * 5.0);
  vec2 r = vec2(0.165 + 0.03 * squat, 0.158 - 0.016 * squat), k = (q - vec2(0.0, r.y)) / r;
  put(limb(q, vec2(0.0, r.y * 1.8), vec2(0.03, r.y * 2.0 + 0.055), max(0.017, pad * 0.7)), 0.02, vec3(0.62, 0.72, 0.4), 0.9, WOOD, 0.5, ink);
  float across = k.x / sqrt(max(1.0 - k.y * k.y * 0.92, 0.08)), round_ = asin(clamp(across, -1.0, 1.0));
  float rib = abs(sin(round_ * 3.6)); // ribs crowd together towards the sides
  float body = length(k) - 1.0 - 0.035 * (rib - 0.5) - 0.05 * smoothstep(0.4, 0.0, abs(k.x - 0.0)) * -step(0.0, k.y);
  if (body > 0.0) return;
  float groove = mix(0.75, smoothstep(0.0, 0.5, rib), detail(0.05 * (1.0 - abs(k.x)), pad));
  put(body * r.y, 0.03, mix(vec3(0.86, 0.27, 0.07), vec3(1.0, 0.44, 0.1), groove), 0.5 + 0.4 * groove, SKIN, 0.5, ink);
  // The face, in units of the pumpkin's half height
  vec2 p = k * vec2(1.12, 1.0);
  float x = abs(p.x), least = pad / r.y, cut;
  vec2 e = vec2(x - 0.42, p.y - 0.28) * 0.84;
  if (pick < 0.5) cut = max(-e.y - 0.17, abs(e.x) * 1.25 + e.y * 0.72 - 0.17); // triangles
  else if (pick < 1.5) cut = length(e / vec2(0.8, 1.0)) - 0.21; // wide-eyed
  else if (pick < 2.5) cut = max(length(e) - 0.24, 0.11 - length(e + vec2(0.0, 0.16)) + 0.06); // smiling arches
  else if (pick < 3.5) cut = max(length(e) - 0.25, e.y - 0.55 * (x - 0.4) - 0.05); // a scowl
  else cut = p.x < 0.0 ? length(e) - 0.2 : abs(e.y) + 0.1 * abs(e.x) - 0.075 + max(0.0, abs(e.x) - 0.2); // a wink
  cut = min(cut, max(-p.y - 0.09, x * 1.4 + p.y - 0.09)); // nose
  float curve = pick == 3.0 ? -0.36 - 0.2 * x * x : -0.6 + 0.62 * x * x, mouth;
  if (pick == 1.0) mouth = length((p - vec2(0.0, -0.45)) / vec2(1.25, 1.0)) - 0.2; // oh!
  else {
    float deep = (pick == 2.0 ? 0.25 : 0.2) * (1.0 - x * x * 1.6);
    float jag = pick == 0.0 || pick == 3.0 ? 0.09 * (abs(fract(p.x * 2.4 + 0.25) - 0.5) * 4.0 - 1.0) * detail(0.2 * r.x, pad) : 0.0;
    mouth = max(abs(p.y - curve - jag * 0.7) - deep, x - 0.66);
    if (pick != 0.0 && pick != 3.0 && detail(0.028, pad) > 0.4) { // square teeth
      mouth = max(mouth, -max(abs(p.x - 0.2) - 0.085, curve - p.y + 0.02));
      mouth = max(mouth, -max(abs(p.x + 0.17) - 0.085, p.y - curve + 0.02));
    }
  }
  cut = min(cut, mouth);
  float flame = 0.9 + 0.06 * sin(uTime * 2.1 + seed * 40.0) + 0.04 * sin(uTime * 3.7 + seed * 90.0);
  if (cut < max(0.0, least * 0.55 - 0.05)) shines(-1.0, mix(vec3(1.0, 0.95, 0.62), vec3(1.0, 0.86, 0.4), smoothstep(-0.5, 0.5, p.y)), flame, 0.3 * flame, ink);
  else { // the flesh round the cuts is lit from within
    float near = smoothstep(0.34, 0.0, cut) * flame;
    ink.rgb = mix(ink.rgb, vec3(1.0, 0.5, 0.12), 0.5 * near);
    ink.c.x += 0.12 * near; ink.c.z = 0.2 * near;
  }
}
void ghost(vec2 q, float seed, float pad, inout Ink ink) {
  float t = uTime * 0.8 + seed * 20.0;
  q -= vec2(0.03 * sin(t * 0.6), 0.09 + 0.05 * sin(t));
  float x = abs(q.x), low = smoothstep(0.55, 0.0, q.y);
  float wide = 0.27 + 0.13 * low * low + 0.012 * sin(q.y * 9.0 - t * 1.4) * low;
  float hem = 0.07 + 0.045 * sin(q.x * 25.0 + t * 1.2) - 0.05 * x;
  float sheet = q.y > 0.82 ? length((q - vec2(0.0, 0.82)) / vec2(0.27, 0.29)) * 0.27 - 0.27 : max(x - wide, hem - q.y);
  sheet = min(sheet, limb(vec2(x, q.y), vec2(0.2, 0.6), vec2(0.4, 0.68 + 0.04 * sin(t + sign(q.x))), 0.062)); // little arms, raised
  if (sheet > 0.0) return;
  float fold = sin(q.x * 25.0 + t * 1.2 * low + 1.5) * smoothstep(0.62, 0.1, q.y) * detail(0.12, pad);
  float edge = smoothstep(0.0, 0.09, -sheet);
  shines(-1.0, mix(vec3(0.62, 0.66, 1.0), vec3(0.94, 0.94, 1.0), edge), (0.5 + 0.2 * edge + 0.09 * fold) * mix(0.55, 1.0, smoothstep(0.02, 0.35, q.y)), 0.16, ink);
  vec2 e = vec2(x - 0.095, q.y - 0.84);
  float cheek = smoothstep(1.2, 0.3, length((e - vec2(0.055, -0.095)) / vec2(0.045, 0.03)));
  ink.rgb = mix(ink.rgb, vec3(1.0, 0.6, 0.74), 0.8 * cheek * detail(0.07, pad));
  vec2 smallest = vec2(pad * 0.75, pad * 1.1);
  if (length(e / max(vec2(0.036, 0.056), smallest)) < 1.0 || length((q - vec2(0.0, 0.725)) / max(vec2(0.034, 0.03), smallest * 0.7)) < 1.0) { ink.c = vec4(0.2, SOLID, 0.0, 0.0); ink.rgb = vec3(0.34, 0.28, 0.5); }
  if (pad < 0.02 && length((e - vec2(-0.01, 0.022)) / 0.013) < 1.0) shines(-1.0, vec3(1.0), 1.0, 0.0, ink);
}

// ---- Christmas ----
void gift(vec2 q, vec2 at, vec2 half_, float n, float pad, inout Ink ink) {
  vec2 d = q - at - vec2(0.0, half_.y);
  if (abs(d.x) > half_.x + 0.05 || d.y > half_.y + 0.1) return;
  vec3 paper = n < 0.5 ? vec3(0.95, 0.26, 0.28) : n < 1.5 ? vec3(0.36, 0.62, 0.98) : vec3(0.98, 0.92, 0.84);
  vec3 band = n < 0.5 ? GOLD : n < 1.5 ? vec3(0.96, 0.96, 1.0) : vec3(0.96, 0.28, 0.32);
  float box = boxed(d, vec2(0.0), half_), wide = max(0.016, pad * 0.6);
  put(box, 0.012, paper, 1.0 - 0.18 * step(0.0, d.x), SKIN, 0.5, ink);
  if (box < 0.0 && (abs(d.x) < wide || abs(d.y - half_.y * 0.3) < wide * 0.7)) { ink.rgb = band; ink.c.x = 1.15; }
  vec2 b = vec2(abs(d.x) - 0.034, d.y - half_.y - 0.024 - 0.25 * abs(d.x));
  put(length(b / max(vec2(0.036, 0.024), pad * 0.8)) - 1.0, 0.3, band, 1.1, SKIN, 0.5, ink);
}
void fir(vec2 q, float h, float seed, float pad, inout Ink ink) {
  float x = abs(q.x), from = 0.17, tall = h - 0.17;
  put(boxed(q, vec2(0.0, 0.12), vec2(0.055, 0.14)), 0.02, vec3(0.72, 0.5, 0.36), 0.7, WOOD, 0.5, ink);
  float drop = q.y + 0.2 * x * x + 0.025 * sin(q.x * 21.0 + floor(seed * 9.0)) * smoothstep(0.02, 0.2, x); // boughs hang at the tips
  float up = (drop - from) / tall, tier = up * 6.0, n = clamp(floor(tier), 0.0, 5.0), s = tier - n;
  float wide = 0.8 * (1.0 - n / 6.4) * (1.0 - 0.52 * clamp(s, 0.0, 1.0));
  if (up > 0.0 && up < 1.0 && x < wide) {
    float side_ = sign(q.x), out_ = x / wide, shag = noise(q * vec2(30.0, 34.0) + seed * 9.0);
    float shade = mix(1.0, 0.36, smoothstep(0.45, 1.0, s)); // in the shadow of the bough above
    ink.c = vec4((0.52 + 0.5 * mix(0.5, shag, detail(0.035, pad))) * shade, STROKE, 0.0, 0.5 + side_ * (0.12 + 0.24 * out_) + 0.12 * (shag - 0.5) + 1.0);
    ink.rgb = mix(vec3(0.3, 0.56, 0.4), vec3(0.5, 0.82, 0.5), 1.0 - s);
    float heap = 0.75 * noise(vec2(q.x * 15.0 + seed * 50.0, n * 5.0)) + 0.16 * out_ - 0.26; // snow lies in mounds along each bough
    float snow = smoothstep(0.0, 0.12, heap - s);
    if (snow > 0.3) { ink.c = vec4(0.62 + 0.4 * snow, SNOW, 0.0, 0.5); ink.rgb = SNOWY; }
  }
  // Lights and baubles, strung in rows that sag with the boughs
  float row = floor(tier * 1.5), ry = (row + 0.5) / 1.5, rn = floor(ry), gap = 0.15;
  float reach = 0.8 * (1.0 - rn / 6.4) * (1.0 - 0.52 * (ry - rn)) - 0.035;
  float cell = floor(q.x / gap + 0.5 * mod(row, 2.0)), mid = (cell + 0.5 - 0.5 * mod(row, 2.0)) * gap, id = cell * 3.0 + row * 5.0 + 60.0;
  if (row >= 0.0 && row < 9.0 && abs(mid) < reach) {
    vec2 d = vec2(q.x - mid, (tier - ry) * tall / 6.0);
    float big = mod(cell + row * 2.0 + 60.0, 3.0) < 0.5 ? 1.0 : 0.0, size = max(mix(0.026, 0.05, big), pad * 0.85);
    float dist = length(d) - size;
    if (big > 0.5) {
      vec3 tone = mod(id, 2.0) < 0.5 ? vec3(1.0, 0.26, 0.3) : GOLD;
      put(dist, 0.03, tone, 1.15, SKIN, 0.5, ink);
      if (dist < 0.0) { glint(d, vec2(-0.017, 0.018), 0.02, pad, ink); ink.c.z = 0.12; }
    } else {
      float twinkle = 0.84 + 0.16 * sin(uTime * 1.2 + id * 2.4);
      if (dist < 0.0) shines(-1.0, festive(id), twinkle, 0.3, ink);
      else if (ink.c.y > 0.5) { float halo = exp(-dist * 26.0) * twinkle; ink.rgb = mix(ink.rgb, festive(id), 0.6 * halo); ink.c.x += 0.4 * halo; ink.c.z = 0.2 * halo; }
    }
  }
  vec2 top = q - vec2(0.0, h + 0.035);
  float star = starry(top, max(0.125, pad * 2.0));
  shines(star, mix(vec3(1.0, 0.98, 0.84), vec3(1.0, 0.8, 0.32), smoothstep(-0.05, 0.0, star)), 0.95, 0.3, ink);
  if (q.y < 0.4) {
    float swap = floor(fract(seed * 5.1) * 3.0);
    gift(q, vec2(-0.36, -0.01), vec2(0.13, 0.1), swap, pad, ink);
    gift(q, vec2(0.4, -0.01), vec2(0.105, 0.125), mod(swap + 1.0, 3.0), pad, ink);
    gift(q, vec2(0.12, -0.03), vec2(0.12, 0.065), mod(swap + 2.0, 3.0), pad, ink);
  }
}
void snowball(vec2 q, vec2 at, float r, inout Ink ink) {
  vec2 d = (q - at) / r;
  float k = length(d);
  if (k > 1.0) return;
  float lit = clamp(0.62 + 0.4 * dot(d, vec2(-0.45, 0.75)), 0.0, 1.0) * mix(1.0, 0.62, smoothstep(0.72, 1.0, k));
  ink.c = vec4(0.42 + 0.75 * lit, SNOW, 0.06, 0.5);
  ink.rgb = mix(vec3(0.66, 0.72, 0.98), vec3(1.0, 0.99, 0.97), lit);
}
void snowman(vec2 q, float seed, float pad, inout Ink ink) {
  vec3 wool = fract(seed * 3.7) < 0.5 ? vec3(1.0, 0.28, 0.28) : vec3(0.32, 0.74, 0.5), bark = vec3(0.74, 0.52, 0.38);
  float s = q.x < 0.0 ? -1.0 : 1.0, twig = max(0.012, pad * 0.6);
  vec2 a = vec2(abs(q.x), q.y - (s > 0.0 ? 0.03 * sin(uTime * 0.9) * smoothstep(0.2, 0.5, q.x) : 0.0)); // he waves
  vec2 hand = s > 0.0 ? vec2(0.5, 0.92) : vec2(0.5, 0.8);
  float arm = min(limb(a, vec2(0.17, 0.66), hand, twig), min(limb(a, mix(vec2(0.17, 0.66), hand, 0.72), hand + vec2(-0.1, 0.05), twig * 0.8), limb(a, mix(vec2(0.17, 0.66), hand, 0.8), hand + vec2(0.05, -0.05), twig * 0.8)));
  put(arm, 0.006, bark, 1.0, WOOD, 0.5 - s * 0.2, ink);
  snowball(q, vec2(0.0, 0.25), 0.29, ink);
  snowball(q, vec2(0.0, 0.64), 0.215, ink);
  snowball(q, vec2(0.0, 0.96), 0.165, ink);
  for (int i = 0; i < 3; i++) put(length(q - vec2(0.0, 0.42 + 0.13 * float(i))) - max(0.02, pad * 0.6), 0.02, COAL, 0.6, SOLID, 0.0, ink);
  // Scarf, with one end hanging
  float along = q.x * 11.0 + q.y * 3.0;
  float end = boxed(vec2(q.x + 0.12 * (q.y - 0.8), q.y), vec2(0.085, 0.67), vec2(0.042, 0.13));
  put(end, 0.012, mix(wool, vec3(1.0, 0.95, 0.88), striped(q.y * 9.0, 0.055, pad)), 1.0, VEIN, 0.5, ink);
  put(oval(vec2(q.x, q.y + 0.25 * (0.17 - abs(q.x)) * 0.5), vec2(0.0, 0.812), vec2(0.18, 0.05)), 0.02, mix(wool, vec3(1.0, 0.95, 0.88), striped(along * 0.5, 0.09, pad)), 1.0, VEIN, 0.5, ink);
  // Coal eyes and smile, carrot nose
  float dot_ = max(0.02, pad * 0.72);
  put(length(vec2(abs(q.x) - 0.058, q.y - 1.0)) - dot_, 0.03, COAL, 0.45, SOLID, 0.0, ink);
  if (pad < 0.024) for (int i = 0; i < 5; i++) { float f = float(i) - 2.0; put(length(q - vec2(f * 0.034, 0.888 + 0.009 * f * f)) - max(0.0105, pad * 0.6), 0.02, COAL, 0.45, SOLID, 0.0, ink); }
  float nose = clamp(q.x / 0.17, 0.0, 1.0);
  put(length(vec2(q.x - nose * 0.17, q.y - 0.957 + 0.018 * nose)) - max(0.027 * (1.0 - 0.85 * nose), pad * 0.55), 0.01, vec3(1.0, 0.56, 0.18), 1.1, SKIN, 0.0, ink);
  // Hat, a little askew
  vec2 t = q - vec2(0.0, 1.085); t.x -= 0.0; t = vec2(t.x + 0.14 * t.y, t.y - 0.14 * t.x);
  put(boxed(t, vec2(0.0, 0.125), vec2(0.115 + 0.1 * (t.y - 0.1), 0.115)), 0.025, vec3(0.5, 0.42, 0.62), 0.75, SKIN, 0.5, ink);
  put(boxed(t, vec2(0.0, 0.05), vec2(0.113, max(0.026, pad * 0.6))), 0.01, wool, 1.05, SKIN, 0.5, ink);
  put(oval(t, vec2(0.0, 0.008), vec2(0.195, max(0.022, pad * 0.7))), 0.012, vec3(0.5, 0.42, 0.62), 0.85, SKIN, 0.5, ink);
  if (length((t - vec2(0.085, 0.06)) / vec2(0.032, 0.02)) < 1.0) { ink.rgb = vec3(0.5, 0.86, 0.46); ink.c.x = 1.1; } // a holly leaf
}
void candyCane(vec2 q, float seed, float pad, inout Ink ink) {
  if (fract(seed * 9.1) < 0.5) q.x = -q.x;
  vec2 c = q - vec2(0.012, 0.5);
  const float R = 0.088;
  float across, along, thick = max(0.034, pad * 0.85);
  if (c.y > 0.0) { across = length(c) - R; along = 0.5 + R * (3.14159 - atan(c.y, c.x)); }
  else if (c.x < 0.0) { across = -c.x - R; along = q.y; }
  else { across = c.x - R; along = 0.5 + R * 3.14159 - c.y; if (c.y < -0.055) return; }
  float d = abs(across) - thick;
  if (q.y < 0.0) return;
  float red = striped((along - across * 0.9) / 0.1, 0.05, pad), shade = 1.0 - 0.5 * smoothstep(0.3, 1.0, abs(across) / thick);
  if (d < 0.0) {
    ink.c = vec4(mix(1.15, 1.0, red) * shade, SKIN, 0.12, 0.5);
    ink.rgb = mix(vec3(1.0, 0.97, 0.94), vec3(1.0, 0.2, 0.22), red);
  }
  // A small green bow
  vec2 b = q - vec2(-0.076, 0.3);
  put(length(vec2(abs(b.x) - 0.045, b.y - 0.35 * abs(b.x) + 0.01) / vec2(0.045, 0.026)) - 1.0, 0.5, vec3(0.36, 0.82, 0.46), 1.0, SKIN, 0.5, ink);
  put(length(b) - 0.018, 0.02, vec3(0.5, 0.95, 0.56), 1.1, SKIN, 0.5, ink);
}
void wreath(vec2 q, float pad, inout Ink ink) {
  vec2 d = q - vec2(0.0, 0.32);
  float r = length(d), a = atan(d.y, d.x), band = abs(r - 0.21), frill = 0.082 + 0.009 * sin(a * 19.0) * detail(0.04, pad);
  if (band < frill) {
    float tuft = noise(d * 34.0 + 5.0), lit = 0.5 - 0.5 * (r - 0.21) / 0.08 * d.y / max(r, 0.01);
    ink.c = vec4((0.62 + 0.5 * mix(0.5, tuft, detail(0.03, pad)) + 0.3 * smoothstep(-0.02, 0.05, (r - 0.21) * sign(d.y) + 0.02)) * mix(0.6, 1.0, smoothstep(0.0, 0.03, frill - band)), STROKE, 0.08, a / 3.14159 + 0.5 + 0.35 * sign(r - 0.21 + 0.03 * (tuft - 0.5)) + 1.0);
    ink.rgb = mix(vec3(0.34, 0.66, 0.4), vec3(0.56, 0.88, 0.5), tuft);
    float s = a / TAU * 11.0, cell = floor(s), way = (cell + 0.5) / 11.0 * TAU, off = 0.21 + 0.035 * sin(cell * 2.6);
    float berry = length(d - off * vec2(cos(way), sin(way))) - max(0.022, pad * 0.7);
    if (mod(cell + 22.0, 2.0) < 0.5) { put(berry, 0.015, XMAS_RED, 1.2, BERRY, 0.5, ink); if (berry < 0.0) ink.c.z = 0.12; }
    else shines(berry + 0.004, vec3(1.0, 0.86, 0.5), 0.85 + 0.12 * sin(uTime * 1.1 + cell * 2.0), 0.3, ink);
  }
  vec2 b = vec2(abs(d.x), d.y + 0.215);
  put(limb(b, vec2(0.012, -0.01), vec2(0.075, -0.135), 0.022), 0.015, vec3(0.9, 0.2, 0.22), 1.0, SKIN, 0.4, ink);
  put(length(vec2(b.x - 0.078, b.y - 0.3 * b.x) / vec2(0.074, 0.048 + 0.12 * (b.x - 0.07))) * 0.05 - 0.05, 0.02, XMAS_RED, 1.15, SKIN, 0.5, ink);
  put(length(b) - 0.03, 0.02, vec3(1.0, 0.42, 0.38), 1.2, SKIN, 0.5, ink);
}

// ---- Easter ----
// k: across and up, -1 to 1 within the egg; size: its half height in metres
void paintedEgg(vec2 k, float size, float seed, vec3 tone, float pad, inout Ink ink) {
  float d = length(vec2(k.x * (1.0 + 0.16 * k.y), k.y));
  if (d > 1.0) return;
  float pick = floor(fract(seed * 17.3) * 5.0), mark;
  vec3 other = pick < 1.5 ? vec3(1.0, 0.98, 0.92) : pick < 3.5 ? mix(tone.brg, vec3(1.0), 0.25) : vec3(1.0, 0.95, 0.74);
  float bend = k.y + 0.16 * k.x * k.x; // round the egg
  if (pick < 0.5) mark = striped(bend * 1.5, 0.33 * size, pad);
  else if (pick < 1.5) { float zig = abs(fract(k.x * 1.9) - 0.5) * 0.62; mark = smoothstep(0.17, 0.11, abs(abs(bend - 0.05) - 0.36 + zig - 0.16)) * detail(0.3 * size, pad); }
  else if (pick < 2.5) { vec2 g = vec2(k.x * 1.7 + 0.5 * mod(floor(bend * 1.7), 2.0), bend * 1.7); mark = smoothstep(0.34, 0.26, length(fract(g) - 0.5)) * detail(0.36 * size, pad); }
  else if (pick < 3.5) mark = smoothstep(0.3, 0.24, abs(bend - 0.04)) * detail(0.5 * size, pad);
  else { mark = smoothstep(0.1, 0.05, abs(abs(bend) - 0.42)) * detail(0.16 * size, pad); mark = max(mark, smoothstep(0.17, 0.11, length(vec2(fract(k.x * 1.7) - 0.5, bend))) * detail(0.3 * size, pad)); }
  ink.c = vec4(1.05 * (1.0 - 0.4 * smoothstep(0.62, 1.0, d)), SKIN, 0.22, 0.5);
  tone = max(tone * 1.35 - 0.35, 0.0); // deeper, so that it stays a colour under the lamps
  ink.rgb = mix(tone, other, mark);
  glint(k, vec2(-0.34, 0.42), 0.32, pad / size, ink);
}
void egg(vec2 q, float h, float seed, float pad, vec3 tone, inout Ink ink) {
  float tilt = (fract(seed * 5.7) - 0.5) * 1.3, c = cos(tilt), s = sin(tilt), r = max(h * 0.5, pad * 1.3);
  vec2 d = q - vec2(0.0, r * 0.92);
  paintedEgg(vec2(c * d.x + s * d.y, c * d.y - s * d.x) / vec2(r * 0.76, r), r, seed, tone, pad, ink);
}
void basket(vec2 q, float seed, float pad, inout Ink ink) {
  float wicker = max(0.017, pad * 0.75), x = abs(q.x);
  vec2 k = vec2(q.x / 0.2, (q.y - 0.2) / 0.33);
  if (q.y > 0.2) {
    float twist = striped(atan(k.y, k.x) * 3.6 + q.x * 6.0, 0.04, pad);
    put(abs(length(k) - 1.0) * 0.22 - wicker, 0.012, mix(vec3(0.82, 0.58, 0.34), vec3(1.0, 0.8, 0.52), twist), 0.8 + 0.25 * twist, WOOD, 0.5, ink);
  }
  if (q.y > 0.15 && q.y < 0.3 && x < 0.235) { // grass and eggs
    float blade = 0.26 + 0.035 * sin(q.x * 90.0) * detail(0.035, pad) - 0.5 * x * x;
    if (q.y < blade) { ink.c = vec4(0.95, STROKE, 0.05, 0.5 + 0.2 * sin(q.x * 47.0)); ink.rgb = vec3(0.56, 0.9, 0.46); }
  }
  for (int i = 0; i < 4; i++) {
    float f = float(i) - 1.5, n = fract(seed * 3.3 + f * 0.37 + 2.0);
    vec3 tone = i == 0 ? vec3(1.0, 0.6, 0.76) : i == 1 ? vec3(1.0, 0.88, 0.48) : i == 2 ? vec3(0.54, 0.84, 0.98) : vec3(0.74, 0.64, 1.0);
    paintedEgg((q - vec2(f * 0.098, 0.265 + 0.022 * cos(f * 2.0))) / vec2(0.055, 0.07), 0.07, n, tone, pad, ink);
  }
  float side_ = 0.165 + 0.3 * q.y;
  if (q.y > 0.0 && q.y < 0.225 && x < side_) {
    float round_ = asin(clamp(q.x / side_, -1.0, 1.0)), row = q.y / 0.042, weave = sin(round_ * 11.0) * sin(row * 3.14159);
    weave *= detail(0.045, pad);
    ink.c = vec4((0.72 + 0.32 * weave) * (1.0 - 0.45 * smoothstep(0.65, 1.0, x / side_)), WOOD, 0.05, 0.0);
    ink.rgb = mix(vec3(0.84, 0.58, 0.34), vec3(1.0, 0.8, 0.5), 0.5 + 0.5 * weave);
  }
  put(limb(q, vec2(-0.225, 0.215), vec2(0.225, 0.215), max(0.02, pad * 0.6)), 0.012, vec3(1.0, 0.8, 0.52), 1.05, WOOD, 0.0, ink);
  vec2 b = vec2(x, q.y - 0.17); // ribbon
  put(limb(b, vec2(0.01, 0.0), vec2(0.045, -0.09), 0.013), 0.01, vec3(1.0, 0.56, 0.74), 1.0, SKIN, 0.4, ink);
  put(length(vec2(b.x - 0.05, b.y - 0.25 * b.x) / vec2(0.048, 0.032)) * 0.03 - 0.03, 0.015, vec3(1.0, 0.62, 0.78), 1.15, SKIN, 0.5, ink);
}
void rabbit(vec2 q, float seed, float pad, inout Ink ink) {
  float pick = fract(seed * 11.3), t = uTime * 0.7 + seed * 30.0;
  vec3 coat = pick < 0.4 ? vec3(0.84, 0.62, 0.44) : pick < 0.7 ? vec3(0.72, 0.7, 0.76) : vec3(1.0, 0.95, 0.9), pale = vec3(1.0, 0.94, 0.88), pink = vec3(1.0, 0.64, 0.7);
  float x = abs(q.x), s = q.x < 0.0 ? -1.0 : 1.0, twitch = pow(max(0.0, sin(t)), 12.0) * 0.02;
  q.y /= 1.0 + 0.008 * sin(uTime * 1.9 + seed * 9.0); // breathing
  // Ears: long, set close, one of them tipping over a little
  vec2 root = vec2(0.036, 0.375), tip = s > 0.0 ? vec2(0.1 + twitch, 0.545) : vec2(0.058, 0.585);
  vec2 along = tip - root, e = vec2(x, q.y) - root;
  float f = clamp(dot(e, along) / dot(along, along), 0.0, 1.0), off = length(e - along * f), fat = 0.024 + 0.014 * sin(f * 3.14159);
  put(off - max(fat, pad * 0.8), 0.018, coat, 0.95, FUR, 0.5 - s * 0.08, ink);
  if (off < fat * 0.55 && f > 0.08) { ink.rgb = mix(ink.rgb, pink, detail(0.04, pad)); ink.c.x = 0.95; }
  float ruff = noise(q * 38.0) * detail(0.03, pad) * 0.16;
  put(oval(q, vec2(0.0, 0.135), vec2(0.142, 0.15)), 0.035, coat, 0.82 + ruff, FUR, 0.5 - q.x * 1.6, ink);
  put(oval(vec2(x, q.y), vec2(0.105, 0.075), vec2(0.066, 0.078)), 0.026, coat, 0.92 + ruff, FUR, 0.4, ink); // haunches
  float belly = smoothstep(1.15, 0.55, length((q - vec2(0.0, 0.15)) / vec2(0.075, 0.1)));
  ink.rgb = mix(ink.rgb, pale, 0.85 * belly); ink.c.x += 0.12 * belly * step(0.5, ink.c.y);
  put(oval(vec2(x, q.y), vec2(0.098, 0.018), vec2(0.062, 0.026)), 0.012, pale, 1.0, FUR, 0.0, ink); // feet
  put(oval(vec2(x, q.y), vec2(0.03, 0.12), vec2(0.026, 0.04)), 0.014, mix(coat, pale, 0.5), 1.0, FUR, 0.5, ink); // paws, held up
  float head = min(oval(q, vec2(0.0, 0.32), vec2(0.098, 0.088)), oval(vec2(x, q.y), vec2(0.045, 0.29), vec2(0.054, 0.045)));
  put(head, 0.03, coat, 0.95 + ruff, FUR, 0.5 - q.x * 1.6, ink);
  if (head > 0.0) return;
  float muzzle = smoothstep(1.2, 0.7, length(vec2(x - 0.018, q.y - 0.285) / vec2(0.034, 0.03)));
  ink.rgb = mix(ink.rgb, pale, 0.9 * muzzle); ink.c.x += 0.1 * muzzle;
  float cheek = smoothstep(1.0, 0.2, length(vec2(x - 0.07, q.y - 0.292) / vec2(0.026, 0.018)));
  ink.rgb = mix(ink.rgb, pink, 0.6 * cheek * detail(0.04, pad));
  vec2 eye_ = vec2(x - 0.05, q.y - 0.335);
  if (length(eye_ / max(vec2(0.0165, 0.022), vec2(pad * 0.7, pad))) < 1.0) { ink.c = vec4(0.3, SOLID, 0.0, 0.0); ink.rgb = vec3(0.36, 0.22, 0.24); }
  if (pad < 0.008 && length(eye_ - vec2(-0.004, 0.009)) < 0.0065) shines(-1.0, vec3(1.0), 0.9, 0.0, ink);
  if (length((q - vec2(0.0, 0.303)) / max(vec2(0.017, 0.011), pad * 0.7)) < 1.0) { ink.c = vec4(1.0, SKIN, 0.05, 0.5); ink.rgb = vec3(1.0, 0.5, 0.58); }
}

// ---- Fourth of July ----
void flag(vec2 q, float h, float seed, float pad, inout Ink ink) {
  float pole = -0.27, wide = 0.56, tall = 0.31, t = uTime * 0.9 + seed * 20.0, u = (q.x - pole) / wide;
  put(limb(q, vec2(pole, 0.0), vec2(pole, h + 0.02), max(0.011, pad * 0.55)), 0.01, vec3(0.92, 0.72, 0.5), 0.9, WOOD, 0.5, ink);
  float v = (q.y - (h - tall) - u * (0.02 * sin(u * 7.0 - t) - 0.03 * u)) / tall;
  if (u > 0.0 && u < 1.0 && v > 0.0 && v < 1.0) {
    float fold = cos(u * 7.0 - t) * u, fine = detail(tall / 13.0, pad);
    // Thirteen stripes up close, seven when they would be too thin to see
    float red = mix(striped(v * 3.5 - 0.0, tall / 7.0, pad), smoothstep(-0.35, 0.35, sin(v * 13.0 * 3.14159)), fine);
    ink.c = vec4(1.0 + 0.2 * fold, SKIN, 0.1, 0.5);
    ink.rgb = mix(FLAG_WHITE, FLAG_RED, red);
    if (u < 0.4 && v > 6.0 / 13.0) {
      ink.rgb = FLAG_BLUE; ink.c.x = 0.85 + 0.2 * fold;
      vec2 g = vec2(u / 0.4 * 5.0, (v - 6.0 / 13.0) * 13.0 / 7.0 * 4.0);
      g.x += 0.25 * (mod(floor(g.y), 2.0) * 2.0 - 1.0);
      if (g.x > 0.0 && g.x < 5.0) { float star = smoothstep(0.34, 0.2, length((fract(g) - 0.5) * vec2(1.05, 1.0))) * detail(0.026, pad); ink.rgb = mix(ink.rgb, vec3(1.0), star); ink.c.x += 0.35 * star; }
    }
  }
  put(length(q - vec2(pole, h + 0.03)) - max(0.022, pad * 0.7), 0.012, GOLD, 1.2, SKIN, 0.5, ink);
}
void pinwheel(vec2 q, float h, float seed, float pad, inout Ink ink) {
  vec2 d = q - vec2(0.0, h - 0.1);
  put(limb(q, vec2(0.0, 0.0), vec2(0.0, h - 0.1), max(0.011, pad * 0.55)), 0.01, FLAG_WHITE, 0.85, WOOD, 0.5, ink);
  float r = length(d) / 0.21;
  if (r < 1.0) {
    float s = (atan(d.y, d.x) + uTime * 0.28 + seed * 6.0) / TAU * 6.0 + r * 0.55, f = fract(s), n = mod(floor(s), 3.0);
    float edge = 1.0 - 0.42 * f; // each sail curls back to the hub
    if (r < edge) {
      vec3 tone = n < 0.5 ? FLAG_RED : n < 1.5 ? FLAG_WHITE : FLAG_BLUE;
      float fold = smoothstep(0.0, 0.75, f);
      ink.c = vec4(mix(1.2, 0.62, fold) * mix(0.7, 1.0, smoothstep(0.0, 0.1, edge - r)), SKIN, 0.1, 0.5);
      ink.rgb = mix(tone, tone * vec3(0.72, 0.7, 0.86), fold);
    }
  }
  put(length(d) - max(0.026, pad * 0.7), 0.012, GOLD, 1.25, SKIN, 0.5, ink);
}

// ---- New Year ----
void balloons(vec2 q, float h, float seed, float pad, vec3 tone, inout Ink ink) {
  int many = 3 + int(fract(seed * 7.9) * 2.99);
  for (int i = 0; i < 5; i++) {
    if (i >= many) break;
    float f = float(i), t = uTime * 0.4 + seed * 20.0 + f * 1.7;
    vec2 at = i == 0 ? vec2(-0.2, h - 0.38) : i == 1 ? vec2(0.22, h - 0.3) : i == 2 ? vec2(0.0, h - 0.02) : i == 3 ? vec2(0.36, h - 0.72) : vec2(-0.35, h - 0.8);
    at += vec2(0.014 * sin(t), 0.012 * sin(t * 1.3));
    vec2 k = (q - at) / vec2(0.175, 0.21), knot = at - vec2(0.0, 0.225);
    k.x *= 1.0 - 0.16 * min(k.y, 0.0); // narrower towards the knot
    float d = length(k);
    if (d < 1.0) {
      float g = mod(f + floor(seed * 7.0), 3.0);
      vec3 rgb = g < 0.5 ? tone : g < 1.5 ? mix(tone, vec3(1.0, 0.42, 0.56), 0.55) : mix(tone, vec3(0.62, 0.66, 1.0), 0.6);
      float shade = mix(1.0, 0.45, smoothstep(0.55, 1.0, d)) + 0.18 * smoothstep(0.5, 0.95, d) * smoothstep(0.2, -0.8, k.y - k.x);
      ink.c = vec4(1.1 * shade, SKIN, 0.12, 0.5);
      ink.rgb = mix(rgb * vec3(0.8, 0.62, 0.74), rgb, smoothstep(1.0, 0.5, d));
      glint(k, vec2(-0.36, 0.42), 0.32, pad / 0.2, ink);
    } else if (ink.c.y < 0.5) {
      put(length(vec2((q.x - knot.x) * 1.0, q.y - knot.y)) - 0.022, 0.02, tone, 0.9, SKIN, 0.5, ink);
      float v = (q.y - 0.1) / (knot.y - 0.1); // ribbon down to the weight
      if (v > 0.0 && v < 1.0 && abs(q.x - knot.x * v * v - 0.014 * sin(v * 9.0 + t * 0.4) * (1.0 - v)) < pad * 0.6) { ink.c = vec4(0.62, STROKE, 0.05, 0.5 - knot.x * v * 0.3 + 1.0); ink.rgb = vec3(1.0, 0.9, 0.76); }
    }
  }
  put(starry(q - vec2(0.0, 0.085), max(0.1, pad * 1.6)), 0.03, GOLD, 1.1, SKIN, 0.5, ink);
}
void sparkler(vec2 q, float h, float seed, float pad, inout Ink ink) {
  float t = uTime + seed * 30.0;
  vec2 lit = vec2(0.02, h - 0.12), d = q - lit;
  put(limb(q, vec2(0.0), lit, max(0.009, pad * 0.5)), 0.006, vec3(0.82, 0.76, 0.8), 0.8, STROKE, 0.5, ink);
  float r = length(d);
  if (r > 0.265) return;
  float s = (atan(d.y, d.x) / TAU + 0.5) * 17.0, n = floor(s), own_ = fract(sin(n * 12.99 + 3.0) * 437.58);
  float reach = 0.15 + 0.1 * (0.5 + 0.5 * sin(t * (1.1 + own_) + own_ * 40.0)); // rays grow and shrink
  float wide = max(0.0075, pad * 0.5), off = abs(fract(s) - 0.5) / 17.0 * TAU * r;
  vec3 hot = vec3(1.0, 0.96, 0.8), warm = vec3(1.0, 0.7, 0.3);
  float k = r / reach;
  if (k < 1.0 && off < wide) shines(-1.0, mix(hot, warm, k), 0.95 - 0.7 * k, 0.24 * (1.0 - k), ink);
  // Sparks drifting outwards, fading in and out
  float go = fract(t * 0.32 + own_ * 7.0), fade = smoothstep(0.0, 0.25, go) * smoothstep(1.0, 0.6, go);
  if (length(vec2(off, r - 0.09 - 0.17 * go)) < max(0.011, pad * 0.6) && fade > 0.05) shines(-1.0, mix(hot, warm, go), 0.9 * fade, 0.2 * fade, ink);
  shines(r - max(0.036, pad * 0.9), hot, 0.95, 0.3, ink);
}
// The middle line of a numeral in a box about 0.5 wide and 0.84 tall
float numeral(vec2 p, int n) {
  if (n == 0) return ring(p, vec2(0.0), vec2(0.23, 0.41));
  if (n == 1) return min(limb(p, vec2(0.03, -0.41), vec2(0.03, 0.41), 0.0), min(limb(p, vec2(0.03, 0.41), vec2(-0.14, 0.27), 0.0), limb(p, vec2(-0.14, -0.41), vec2(0.2, -0.41), 0.0)));
  if (n == 2) return min(p.y > 0.2 || p.x > 0.0 && p.y > 0.08 ? ring(p, vec2(0.0, 0.2), vec2(0.23, 0.21)) : 9.0, min(limb(p, vec2(0.19, 0.08), vec2(-0.23, -0.41), 0.0), limb(p, vec2(-0.23, -0.41), vec2(0.24, -0.41), 0.0)));
  if (n == 3) return min(p.x > -0.03 || p.y > 0.26 ? ring(p, vec2(-0.02, 0.21), vec2(0.21, 0.2)) : 9.0, p.x > -0.03 || p.y < -0.25 ? ring(p, vec2(-0.02, -0.19), vec2(0.24, 0.22)) : 9.0);
  if (n == 4) return min(limb(p, vec2(0.1, -0.41), vec2(0.1, 0.41), 0.0), min(limb(p, vec2(0.1, 0.41), vec2(-0.25, -0.15), 0.0), limb(p, vec2(-0.25, -0.15), vec2(0.25, -0.15), 0.0)));
  if (n == 5) return min(p.x > -0.12 || p.y < -0.24 ? ring(p, vec2(-0.01, -0.15), vec2(0.24, 0.26)) : 9.0, min(limb(p, vec2(-0.18, 0.41), vec2(0.2, 0.41), 0.0), limb(p, vec2(-0.18, 0.41), vec2(-0.2, 0.05), 0.0)));
  if (n == 7) return min(limb(p, vec2(-0.23, 0.41), vec2(0.23, 0.41), 0.0), limb(p, vec2(0.23, 0.41), vec2(-0.07, -0.41), 0.0));
  if (n == 8) return min(ring(p, vec2(0.0, 0.21), vec2(0.19, 0.2)), ring(p, vec2(0.0, -0.19), vec2(0.23, 0.22)));
  if (n == 9) p = -p;
  return min(ring(p, vec2(0.0, -0.17), vec2(0.23, 0.24)), min(limb(p, vec2(0.13, 0.41), vec2(-0.1, 0.2), 0.0), limb(p, vec2(-0.1, 0.2), vec2(-0.225, -0.12), 0.0)));
}
void yearSign(vec2 q, float h, float seed, float pad, inout Ink ink) {
  vec2 half_ = vec2(h * 1.42, h * 0.62), d = q - vec2(0.0, h * 0.56), a = abs(d);
  vec2 corner = max(a - half_ + 0.1, 0.0);
  float board = length(corner) - 0.1;
  if (board > 0.0) return;
  float line = max(0.022, pad * 0.6);
  ink.c = vec4(0.26, SOLID, 0.0, 0.0); ink.rgb = vec3(0.34, 0.28, 0.62); // midnight blue
  if (board > -line * 1.2) { ink.c = vec4(0.8, WOOD, 0.1, 0.0); ink.rgb = vec3(1.0, 0.74, 0.36); }
  float wide = h * 0.64, s = d.x / wide + 2.0, slot = clamp(floor(s), 0.0, 3.0);
  int digit = int(floor(mod(floor(seed + 0.5) / pow(10.0, 3.0 - slot) + 0.001, 10.0)));
  vec2 p = vec2((s - slot - 0.5) * wide, d.y) / (h * 0.96);
  float tube = numeral(p, digit) * h * 0.96, thick = max(0.058, pad * 0.75);
  if (tube < thick) {
    vec2 g = fract(d / 0.058) - 0.5; // bulbs
    float bulb = mix(0.6, smoothstep(0.62, 0.2, length(g)), detail(0.036, pad));
    shines(-1.0, mix(vec3(1.0, 0.7, 0.3), vec3(1.0, 0.95, 0.76), bulb), 0.72 + 0.28 * bulb, 0.3, ink);
  } else if (tube < thick + 0.07 && board < -line * 1.2) { float halo = smoothstep(0.07, 0.0, tube - thick); ink.rgb = mix(ink.rgb, vec3(0.9, 0.6, 0.4), 0.5 * halo); ink.c.z = 0.1 * halo; }
}

// HAPPY BIRTHDAY in bulbs, seven rows of dots to a letter
const int HAPPY[35] = int[35](17, 17, 17, 31, 17, 17, 17, 14, 17, 17, 31, 17, 17, 17, 15, 17, 17, 15, 1, 1, 1, 15, 17, 17, 15, 1, 1, 1, 17, 17, 10, 4, 4, 4, 4);
const int BIRTHDAY[56] = int[56](15, 17, 17, 15, 17, 17, 15, 31, 4, 4, 4, 4, 4, 31, 15, 17, 17, 15, 5, 9, 17, 31, 4, 4, 4, 4, 4, 4, 17, 17, 17, 31, 17, 17, 17, 15, 17, 17, 17, 17, 17, 15, 14, 17, 17, 31, 17, 17, 17, 17, 17, 10, 4, 4, 4, 4);
void banner(vec2 q, float h, float pad, inout Ink ink) {
  float d = boxed(q, vec2(0.0, h * 0.5), vec2(1.72, h * 0.5));
  if (d > 0.0) return;
  ink.c = vec4(d > -max(0.03, pad) ? 0.8 : 0.16, WOOD, 0.0, 0.0);
  ink.rgb = d > -max(0.03, pad) ? vec3(1.0, 0.8, 0.44) : vec3(0.42, 0.28, 0.5);
  bool upper = q.y > h * 0.5;
  float letters = upper ? 5.0 : 8.0, dotted = 0.066;
  vec2 at = vec2(q.x / dotted + letters * 3.0 - 0.5, (upper ? h - 0.08 - q.y : h * 0.5 - 0.02 - q.y) / dotted);
  int n = int(floor(at.x / 6.0)), col = int(floor(at.x)) - n * 6, line = int(floor(at.y));
  if (at.x < 0.0 || n >= int(letters) || col > 4 || at.y < 0.0 || line > 6) return;
  if ((((upper ? HAPPY[n * 7 + line] : BIRTHDAY[n * 7 + line]) >> col) & 1) == 0) return;
  if (length(fract(at) - 0.5) > max(0.5, pad / dotted * 1.2)) return;
  ink.c = vec4(0.92 + 0.08 * sin(uTime * 1.4 + float(n) * 0.9), LIGHT, 0.2, 0.0);
  ink.rgb = festive(float(n) + (upper ? 0.0 : 2.0));
}
// A birthday cake on a little table: two tiers, dripping icing and candles
void cake(vec2 q, float pad, inout Ink ink) {
  put(min(boxed(vec2(abs(q.x), q.y), vec2(0.26, 0.14), vec2(0.022, 0.14)), 9.0), 0.02, vec3(0.8, 0.56, 0.42), 0.6, WOOD, 0.0, ink);
  float hem = 0.21 + 0.025 * cos(q.x * 42.0);
  put(max(abs(q.x) - 0.37, max(hem - q.y, q.y - 0.31)), 0.02, vec3(1.0, 0.95, 0.98), 0.8, SKIN, 0.0, ink); // cloth
  for (int tier = 0; tier < 2; tier++) {
    float t = float(tier), base = 0.31 + 0.2 * t, half_ = 0.27 - 0.1 * t, top_ = base + 0.2, x = q.x / half_;
    float d = max(abs(q.x) - half_, max(base - q.y, q.y - top_));
    put(d, 0.03, tier == 0 ? vec3(1.0, 0.66, 0.78) : vec3(0.72, 0.84, 1.0), 0.8 - 0.25 * x * x, SKIN, 0.0, ink);
    float drip = top_ - 0.045 - 0.03 * (0.5 + 0.5 * cos(x * 13.0 + t * 2.0)) - 0.012 * cos(x * 29.0);
    if (d < 0.0 && q.y > drip) { ink.c = vec4(0.98 - 0.2 * x * x, SKIN, 0.0, 0.0); ink.rgb = vec3(1.0, 0.98, 0.94); }
    vec2 bead = vec2((fract(x * 3.5) - 0.5) / 3.5 * half_, q.y - base - 0.035);
    if (d < 0.0 && length(bead) < max(0.017, pad * 0.7)) { ink.c = vec4(1.0, SKIN, 0.0, 0.0); ink.rgb = festive(floor(x * 3.5) + 4.0 + t); }
  }
  for (int i = 0; i < 5; i++) {
    float f = float(i), x = (f - 2.0) * 0.064, sway = 0.004 * sin(uTime * 2.1 + f * 1.7);
    put(boxed(q, vec2(x, 0.765), vec2(max(0.009, pad * 0.6), 0.055)), 0.004, mix(vec3(1.0), festive(f), striped(q.y * 34.0, 0.015, pad)), 0.95, SKIN, 0.0, ink);
    vec2 fl = (q - vec2(x + sway, 0.853)) / vec2(max(0.013, pad * 0.7), 0.032 + 0.003 * sin(uTime * 3.0 + f * 2.3));
    shines(length(vec2(fl.x * (1.0 + 0.6 * max(fl.y, 0.0)), fl.y)) - 1.0, mix(vec3(1.0, 0.95, 0.7), vec3(1.0, 0.62, 0.22), smoothstep(0.2, 1.0, length(fl))), 1.0, 0.3, ink);
  }
}
void decor(vec2 q, int kind, float h, float seed, float pad, vec3 tone, inout Ink ink) {
  if (kind == 100) jackOLantern(q, h, seed, pad, ink);
  else if (kind == 101) ghost(q, seed, pad, ink);
  else if (kind == 102) fir(q, h, seed, pad, ink);
  else if (kind == 103) snowman(q, seed, pad, ink);
  else if (kind == 104) candyCane(q, seed, pad, ink);
  else if (kind == 105) wreath(q, pad, ink);
  else if (kind == 106) egg(q, h, seed, pad, tone, ink);
  else if (kind == 107) basket(q, seed, pad, ink);
  else if (kind == 108) rabbit(q, seed, pad, ink);
  else if (kind == 109) flag(q, h, seed, pad, ink);
  else if (kind == 110) pinwheel(q, h, seed, pad, ink);
  else if (kind == 111) balloons(q, h, seed, pad, tone, ink);
  else if (kind == 112) sparkler(q, h, seed, pad, ink);
  else if (kind == 113) yearSign(q, h, seed, pad, ink);
  else if (kind == 114) cake(q, pad, ink);
  else if (kind == 115) banner(q, h, pad, ink);
}`;

export const hats = `
// ---- Percy's hats ----
void sew(float d, float soft, vec3 rgb, float lum, float skin, inout Cat cat) {
  if (d < 0.0) cat = Cat(lum * mix(0.55, 1.0, smoothstep(0.0, soft, -d)), skin, 0.5, rgb, true);
}
// q: from the middle of his head, x towards the way he faces, in head units. front: false when seen from behind
void hat(vec2 q, int day, bool front, float pad, inout Cat cat) {
  if (day == 0 || q.y < 0.03 || q.y > 0.38 || abs(q.x) > 0.24) return;
  float x = abs(q.x);
  if (day == 1) { // a witch's hat with a bent tip
    vec3 cloth = vec3(0.56, 0.38, 0.8);
    float s = clamp((q.y - 0.08) / 0.2, 0.0, 1.0), bend = 0.085 * smoothstep(0.55, 1.0, s) + 0.012 * s;
    float cone = max(abs(q.x - bend) - 0.08 * (1.0 - 0.86 * s) , max(0.08 - q.y, q.y - 0.28));
    cone = min(cone, limb(q, vec2(0.085, 0.272), vec2(0.13, 0.248), 0.0135));
    sew(cone, 0.022, cloth, 0.72 + 0.14 * sin(q.y * 70.0 + q.x * 30.0) * detail(0.045, pad), SKIN, cat);
    if (cone < 0.0 && q.y > 0.098 && q.y < 0.098 + max(0.034, pad * 1.6)) { cat.rgb = vec3(1.0, 0.54, 0.16); cat.lum = 1.0; }
    float buckle = max(abs(q.x - 0.002), abs(q.y - 0.115)) - 0.021;
    if (front && buckle < 0.0 && pad < 0.016) { bool hole = buckle < -0.01 && pad < 0.008; cat.rgb = hole ? vec3(0.5, 0.3, 0.5) : vec3(1.0, 0.9, 0.5); cat.lum = hole ? 0.4 : 1.2; }
    sew(oval(q, vec2(0.0, 0.082 - 0.5 * q.x * q.x), vec2(0.168, max(0.018, pad * 0.9))), 0.01, cloth, 0.9, SKIN, cat);
  } else if (day == 2) { // Father Christmas's
    float swing = 0.006 * sin(uTime * 1.1), best = 9.0;
    vec2 a = vec2(-0.01, 0.12), b = vec2(0.01, 0.31), c = vec2(0.16 + swing, 0.15);
    for (int i = 0; i < 8; i++) {
      float k = float(i) / 7.0;
      best = min(best, length(q - mix(mix(a, b, k), mix(b, c, k), k)) - mix(0.086, 0.022, sqrt(k)));
    }
    if (q.y > 0.08) sew(best, 0.03, vec3(1.0, 0.24, 0.24), 0.95, SKIN, cat);
    sew(limb(vec2(x, q.y), vec2(0.0, 0.092), vec2(0.088, 0.078), max(0.0235, pad)), 0.012, vec3(1.0, 0.97, 0.94), 1.1, SKIN, cat);
    sew(length(q - vec2(0.166 + swing, 0.13)) - max(0.032, pad * 1.1), 0.014, vec3(1.0, 0.97, 0.94), 1.15, SKIN, cat);
  } else if (day == 3) { // rabbit ears on a headband
    vec2 root = vec2(0.03, 0.1), tip = q.x > 0.0 ? vec2(0.075, 0.3) : vec2(0.05, 0.325), way = tip - root, e = vec2(x, q.y) - root;
    float k = clamp(dot(e, way) / dot(way, way), 0.0, 1.0), off = length(e - way * k), fat = 0.018 + 0.02 * sin(k * 2.7);
    sew(off - max(fat, pad), 0.012, vec3(1.0, 0.95, 0.92), 1.05, FUR, cat);
    if (front && off < fat * 0.56 && k > 0.1) { cat.rgb = mix(cat.rgb, vec3(1.0, 0.56, 0.7), detail(0.036, pad)); cat.lum = 1.0; }
    sew(max(abs(length(q / vec2(0.116, 0.1)) - 1.0) * 0.1 - max(0.0125, pad * 0.7), 0.062 - q.y), 0.008, vec3(1.0, 0.6, 0.76), 1.05, SKIN, cat);
  } else if (day == 4) { // Uncle Sam's topper
    float half_ = 0.076 + 0.09 * max(0.0, q.y - 0.1), crown = max(x - half_, max(0.08 - q.y, q.y - 0.275 - 0.012 * (1.0 - x * x / 0.0064)));
    float red = striped(q.x / 0.052 + 0.25, 0.026, pad);
    sew(crown, 0.012, mix(FLAG_WHITE, FLAG_RED, red), 1.0, SKIN, cat);
    if (crown < 0.0 && q.y < 0.158) {
      cat.rgb = FLAG_BLUE; cat.lum = 0.85;
      vec2 g = vec2(fract(q.x / 0.05 + 0.5) - 0.5, (q.y - 0.13) / 0.05);
      float star = smoothstep(0.02, -0.12, starry(g, 0.42)) * detail(0.03, pad);
      cat.rgb = mix(cat.rgb, vec3(1.0), star); cat.lum += 0.4 * star;
    }
    sew(oval(q, vec2(0.0, 0.088 + 0.5 * q.x * q.x), vec2(0.142, max(0.0175, pad * 0.9))), 0.01, FLAG_BLUE, 1.0, SKIN, cat);
  } else { // a party hat
    vec2 p = vec2(q.x + 0.12 * (q.y - 0.08), q.y);
    float s = (q.y - 0.078) / 0.215, cone = max(abs(p.x) - 0.083 * (1.0 - s), max(0.078 - q.y + 1.4 * p.x * p.x - 0.008, q.y - 0.3));
    float gold = striped((q.y + p.x * 0.55) / 0.075, 0.037, pad);
    sew(cone, 0.014, mix(vec3(0.42, 0.5, 1.0), vec3(1.0, 0.5, 0.86), gold), 1.0, SKIN, cat);
    sew(length(q - vec2(-0.026, 0.295)) - max(0.029, pad * 1.1), 0.014, vec3(1.0, 0.9, 0.5), 1.15, SKIN, cat);
  }
}`;
