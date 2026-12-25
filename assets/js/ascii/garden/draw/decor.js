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
float heart(vec2 p) { // about 1.2 wide and 1.1 tall, its point at the origin
  p.x = abs(p.x);
  if (p.x + p.y > 1.0) return length(p - vec2(0.25, 0.75)) - 0.3536;
  vec2 a = p - vec2(0.0, 1.0), b = p - 0.5 * max(p.x + p.y, 0.0);
  return sqrt(min(dot(a, a), dot(b, b))) * sign(p.x - p.y);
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
  float dark = 1.0 - uDirectSun.w;
  put(body * r.y, 0.03, mix(vec3(0.86, 0.27, 0.07), vec3(1.0, 0.44, 0.1), groove), (0.5 + 0.4 * groove) * mix(1.0, 0.72, dark), SKIN, 0.5, ink);
  if (dark > 0.5) { ink.c.y = LIGHT; ink.c.x *= 0.9; ink.rgb = mix(ink.rgb, vec3(0.96, 0.36, 0.08), 0.5); } // lit from inside, so it stays orange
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
  if (cut < max(0.0, least * 0.55 - 0.05)) shines(-1.0, mix(vec3(1.0, 0.93, 0.5), vec3(1.0, 0.76, 0.2), smoothstep(-0.5, 0.5, p.y)), flame * 1.05, 0.3 * flame, ink);
  else { // the flesh round the cuts is lit from within
    float near = smoothstep(0.34, 0.0, cut) * flame;
    ink.rgb = mix(ink.rgb, vec3(1.0, 0.6, 0.14), 0.7 * near);
    ink.c.x += (0.12 + 0.2 * dark) * near; ink.c.z = 0.15 * near;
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
  float swag = (q.y + 0.1 * cos(q.x * 9.0 + 1.0) - q.x * 0.16 - from) / tall * 4.2 - 0.25, rope = fract(swag) - 0.5; // a gold garland, wound round and round
  if (up > 0.03 && up < 0.94 && x < wide - 0.02 && abs(rope) * tall / 4.2 < max(0.016, pad * 0.6)) { ink.c = vec4(0.95 + 0.25 * sin(q.x * 120.0) * detail(0.026, pad), SKIN, 0.1, 0.0); ink.rgb = GOLD; }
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
void bone(vec2 q, vec2 a, vec2 b, float pad, inout Ink ink) {
  vec2 side = normalize(vec2(a.y - b.y, b.x - a.x)) * 0.014; float thick = max(0.011, pad * 0.55), d = limb(q, a, b, thick);
  d = min(d, min(min(length(q - a - side), length(q - a + side)), min(length(q - b - side), length(q - b + side))) - thick * 1.35);
  put(d, 0.008, vec3(0.98, 0.94, 0.82), 0.95, SKIN, 0.0, ink);
}
void beast(vec2 q, float seed, float pad, vec2 until, inout Ink ink) { // until: when it stops being cross, and when it stops being a killer
  float cross_ = smoothstep(0.0, 1.2, until.x - uNow), wild = smoothstep(0.0, 1.2, until.y - uNow);
  if (wild > 0.5) { // what is left of the last ones
    bone(q, vec2(-0.4, 0.03), vec2(-0.24, 0.07), pad, ink); bone(q, vec2(0.25, 0.025), vec2(0.42, 0.04), pad, ink); bone(q, vec2(0.3, 0.11), vec2(0.38, 0.0), pad, ink);
    vec2 s = q - vec2(-0.33, 0.13); put(min(length(s) - 0.062, boxed(s, vec2(0.0, -0.06), vec2(0.034, 0.028))), 0.02, vec3(1.0, 0.96, 0.86), 1.0, SKIN, 0.0, ink);
    if (length(vec2(abs(s.x) - 0.025, s.y + 0.004)) < max(0.016, pad * 0.7)) { ink.c = vec4(0.2, SOLID, 0.0, 0.0); ink.rgb = vec3(0.24, 0.16, 0.22); }
  }
  float leap = wild * sin(3.14159 * min(fract(uTime * 0.85 + seed) * 1.7, 1.0)); // straight for the throat
  q.y -= 0.17 * leap; q = vec2(q.x, q.y - 0.3) / (1.0 + 0.32 * leap) + vec2(0.0, 0.3); pad /= 1.0 + 0.32 * leap;
  q.x += 0.006 * cross_ * sin(uTime * 55.0);
  q /= 1.4; pad /= 1.4;
  float pick = fract(seed * 11.3), t = uTime * 0.7 + seed * 30.0;
  vec3 coat = pick < 0.4 ? vec3(0.84, 0.62, 0.44) : pick < 0.7 ? vec3(0.72, 0.7, 0.76) : vec3(1.0, 0.95, 0.9), pale = vec3(1.0, 0.94, 0.88), pink = vec3(1.0, 0.64, 0.7);
  coat = mix(coat, vec3(1.0, 0.98, 0.97), wild);
  float x = abs(q.x), s = q.x < 0.0 ? -1.0 : 1.0, twitch = pow(max(0.0, sin(t)), 12.0) * 0.02;
  q.y /= 1.0 + 0.008 * sin(uTime * 1.9 + seed * 9.0); // breathing
  // Ears: long, set close, one of them tipping over a little
  vec2 root = vec2(0.04, 0.38), tip = s > 0.0 ? vec2(0.125 + twitch, 0.53) : vec2(0.06, 0.6);
  vec2 along = tip - root, e = vec2(x, q.y) - root;
  float f = clamp(dot(e, along) / dot(along, along), 0.0, 1.0), off = length(e - along * f), fat = 0.024 + 0.014 * sin(f * 3.14159);
  put(off - max(fat, pad * 0.8), 0.018, coat, 0.95, FUR, 0.5 - s * 0.08, ink);
  if (off < fat * 0.55 && f > 0.08) { ink.rgb = mix(ink.rgb, pink, detail(0.04, pad)); ink.c.x = 0.95; }
  float ruff = noise(q * 38.0) * detail(0.03, pad) * 0.16;
  put(length(q - vec2(-0.15, 0.09)) - 0.05, 0.02, pale, 1.05, FUR, 0.5, ink); // the tail
  put(oval(q, vec2(0.0, 0.14), vec2(0.128, 0.165)), 0.035, coat, 0.82 + ruff, FUR, 0.5 - q.x * 1.6, ink);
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
  if (length(eye_ / max(vec2(0.02, 0.028), vec2(pad * 0.75, pad * 1.1))) < 1.0) { ink.c = vec4(0.3, SOLID, 0.0, 0.0); ink.rgb = vec3(0.36, 0.22, 0.24); }
  if (pad < 0.008 && length(eye_ - vec2(-0.004, 0.009)) < 0.0065) shines(-1.0, vec3(1.0), 0.9, 0.0, ink);
  if (cross_ > 0.02) { // glowing red eyes, under a scowl
    float ember = length(eye_ / max(vec2(0.026, 0.03), vec2(pad * 0.9, pad * 1.2)));
    if (ember < 1.0) { ink.c = vec4(mix(0.3, 1.05, cross_), LIGHT, 0.7 * cross_, 0.0); ink.rgb = mix(vec3(0.36, 0.22, 0.24), mix(vec3(1.0, 0.5, 0.3), vec3(1.0, 0.04, 0.06), smoothstep(0.2, 0.7, ember)), cross_); }
    else if (ember < 2.2) ink.rgb = mix(ink.rgb, vec3(1.0, 0.16, 0.14), 0.55 * cross_ * smoothstep(2.2, 1.0, ember));
    put(limb(vec2(x, q.y), vec2(0.016, 0.352), vec2(0.085, 0.392), max(0.0085, pad * 0.55 * cross_)), 0.004, vec3(0.34, 0.2, 0.24), 0.4, SOLID, 0.0, ink);
  }
  if (length((q - vec2(0.0, 0.303)) / max(vec2(0.017, 0.011), pad * 0.7)) < 1.0) { ink.c = vec4(1.0, SKIN, 0.05, 0.5); ink.rgb = vec3(1.0, 0.5, 0.58); }
  if (wild > 0.5) { // nasty, big, pointy teeth
    vec2 m = q - vec2(0.0, 0.262); float gape = 0.03 + 0.016 * leap;
    float splash = length((q - vec2(0.0, 0.245)) / vec2(0.1, 0.085)) + 0.9 * (noise(q * 48.0 + seed * 9.0) - 0.5);
    if (splash < 0.85) { ink.c = vec4(0.72, SKIN, 0.05, 0.5); ink.rgb = mix(vec3(0.92, 0.08, 0.1), vec3(0.62, 0.02, 0.08), smoothstep(0.3, 0.8, splash)); }
    if (length(m / vec2(0.05, gape)) < 1.0) { ink.c = vec4(0.22, SOLID, 0.0, 0.0); ink.rgb = vec3(0.4, 0.05, 0.1); }
    float down = (0.288 - q.y) / 0.056, up = (q.y - 0.232) / 0.03;
    if (down > 0.0 && down < 1.0 && abs(x - 0.021) < max(0.0145 * (1.0 - down * 0.85), pad * 0.4) || up > 0.0 && up < 1.0 && abs(x - 0.034) < max(0.009 * (1.0 - up), pad * 0.3)) { ink.c = vec4(1.15, SKIN, 0.1, 0.0); ink.rgb = vec3(1.0, 0.99, 0.94); }
  }
}

// An orb of gold with a jewelled band and a cross on top. angle: how far it has tumbled
void grenade(vec2 q, vec2 at, float size, float angle, float pad, inout Ink ink) {
  vec2 d = (q - at) / size; d = vec2(d.x * cos(angle) + d.y * sin(angle), d.y * cos(angle) - d.x * sin(angle));
  if (dot(d, d) > 5.5) return;
  float thin = pad / size, l = length(d), bar_ = max(0.13, thin * 0.6);
  float cross_ = min(boxed(d, vec2(0.0, 1.5), vec2(bar_, 0.52)), boxed(d, vec2(0.0, 1.62), vec2(0.38, bar_)));
  if (cross_ < 0.0) { ink.c = vec4(1.12, SKIN, 0.15, 0.0); ink.rgb = vec3(1.0, 0.92, 0.56); }
  if (boxed(d, vec2(0.0, 0.98), vec2(0.26, 0.1)) < 0.0) { ink.c = vec4(0.8, SKIN, 0.1, 0.0); ink.rgb = vec3(0.9, 0.62, 0.22); }
  if (l > 1.0) return;
  float lit = 0.5 + 0.5 * dot(d, vec2(-0.6, 0.7));
  ink.c = vec4((0.62 + 0.45 * lit) * mix(1.0, 0.55, smoothstep(0.75, 1.0, l)), SKIN, 0.14, 0.0); ink.rgb = mix(vec3(0.92, 0.56, 0.14), vec3(1.0, 0.88, 0.42), lit);
  if (abs(d.y + 0.05 + 0.16 * (1.0 - d.x * d.x)) < 0.2 || d.y > 0.0 && abs(d.x) < 0.13) { // its bands, set with stones
    ink.rgb = vec3(1.0, 0.95, 0.68); ink.c.x *= 1.1;
    vec2 g = vec2((fract(d.x * 1.9 + 0.5) - 0.5) / 1.9, d.y + 0.05 + 0.16 * (1.0 - d.x * d.x));
    if (length(g) < max(0.13, thin * 0.6)) { ink.rgb = mod(floor(d.x * 1.9 + 0.5) + 4.0, 2.0) < 0.5 ? vec3(1.0, 0.16, 0.26) : vec3(0.26, 0.5, 1.0); ink.c.x = 1.0; }
  }
  glint(d, vec2(-0.42, 0.45), 0.28, thin, ink);
}
void blast(vec2 q, float t, float seed, float pad, inout Ink ink) { // t: seconds since it went off
  vec2 d = q - vec2(0.0, 0.32); float l = length(d), a = atan(d.y, d.x + 1e-5);
  for (int i = 0; i < 5; i++) { // smoke, rolling up and thinning out
    float f = float(i), n = fract(seed * 3.1 + f * 0.618), age = t - 0.25 - 0.08 * f; if (age < 0.0 || age > 2.4) continue;
    vec2 at = vec2((n - 0.5) * 0.5 + 0.05 * sin(age * 2.0 + f), 0.26 + 0.36 * age * (0.6 + 0.6 * n)); float r = 0.12 + 0.09 * age, k = length(q - at) / r + 0.7 * (noise(q * 13.0 + f * 4.0 - age) - 0.5);
    if (k < 1.0 && noise(q * 21.0 + f * 9.0) > age * 0.36) { ink.c = vec4(0.34 + 0.3 * (1.0 - k), STROKE, 0.0, noise(q * 9.0 + age) * 2.0); ink.rgb = mix(vec3(0.5, 0.44, 0.5), vec3(0.86, 0.8, 0.84), 1.0 - k); }
  }
  float r = 0.5 * sqrt(min(t / 0.28, 1.0)) * (0.72 + 0.5 * noise(vec2(a * 2.6 + 9.0, t * 5.0 + seed))), left = 1.0 - smoothstep(0.35, 0.95, t);
  if (l < r && noise(q * 17.0 + t * 3.0) < 1.25 * left) { float k = l / r + (1.0 - left) * 0.6; shines(-1.0, k < 0.45 ? mix(vec3(1.0, 1.0, 0.92), vec3(1.0, 0.88, 0.34), k / 0.45) : mix(vec3(1.0, 0.78, 0.22), vec3(0.96, 0.2, 0.08), min((k - 0.45) / 0.55, 1.0)), 1.05 - 0.35 * k, 0.6 * left, ink); }
  float ray = abs(fract(a / TAU * 16.0) - 0.5) / 16.0 * TAU * l; // holy light
  if (t < 0.55 && l > r * 0.8 && l < 0.2 + 1.3 * t && ray < max(0.009, pad * 0.5)) shines(-1.0, vec3(1.0, 0.95, 0.66), 1.0 - t, 0.6, ink);
  for (int i = 0; i < 12; i++) { // fur and gold, everywhere
    float f = float(i), n = fract(seed * 5.7 + f * 0.618), way = f * 0.55 + n; vec2 at = vec2(0.0, 0.3) + vec2(cos(way) * (0.5 + 0.5 * n), 0.7 + 0.9 * n) * t * 0.75 - vec2(0.0, 1.15 * t * t);
    if (t < 1.3 && at.y > 0.01 && length(q - at) < max(0.02, pad * 0.8)) { ink.c = vec4(1.0, i % 3 == 0 ? SKIN : FUR, 0.1, 0.5); ink.rgb = i % 3 == 0 ? GOLD : vec3(1.0, 0.98, 0.97); }
  }
}
void rabbit(vec2 q, float seed, float pad, vec3 tone, inout Ink ink) { // tone: when the grenade was thrown, then see beast()
  float since = tone.x > 0.5 ? uNow - tone.x : 99.0;
  if (since > 0.75 && since < 8.0) { // a scorched hole
    float fade = smoothstep(8.0, 6.5, since), k = length((q - vec2(0.0, 0.012)) / vec2(0.3, 0.05)) + 0.5 * (noise(q * 40.0) - 0.5);
    if (k < fade) { ink.c = vec4(0.14 + 0.3 * smoothstep(0.55, 0.95, k), SOIL, 0.0, 0.0); ink.rgb = mix(vec3(0.3, 0.22, 0.26), vec3(0.6, 0.42, 0.36), smoothstep(0.5, 0.9, k)); }
  }
  if (since < 0.75 || since > 6.5) {
    beast(q, seed, pad, tone.yz, ink);
    if (tone.z - uNow > 0.6 && since > 6.5) grenade(q, vec2(0.36, 0.085), 0.08, 0.12, pad, ink); // it was there all along
  } else if (since > 4.8 && q.y > 0.012) beast(q + vec2(0.0, 0.9 * (1.0 - smoothstep(4.8, 6.3, since))), seed, pad, vec2(0.0), ink); // up he comes, quite himself again
  if (since < 0.75) { float p = since / 0.75; grenade(q, vec2(0.36 * (1.0 - p), 0.085 + 0.2 * p + 0.62 * sin(p * 3.14159)), 0.08 * (1.0 + 0.5 * sin(p * 3.14159)), p * 9.0, pad, ink); }
  else if (since < 3.8) {
    blast(q, since - 0.75, seed, pad, ink);
    float t = since - 1.5; vec2 at = vec2(0.14 * sin(t * 2.6), 0.95 - 0.42 * t); // one last tuft, floating down
    if (t > 0.0 && at.y > 0.03 && length((q - at) / vec2(1.0, 0.7)) < max(0.035, pad)) { ink.c = vec4(1.0, FUR, 0.05, 0.5); ink.rgb = vec3(1.0, 0.97, 0.98); }
  }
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
    ink.c = vec4(0.94 + 0.34 * fold, SKIN, 0.1, 0.5);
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
      vec3 rgb = uHoliday > 5.5 ? festive(f + floor(seed * 7.0)) : g < 0.5 ? vec3(1.0, 0.78, 0.26) : g < 1.5 ? vec3(0.9, 0.9, 1.0) : vec3(1.0, 0.56, 0.5); // gold, silver and rose, or party colours
      float shade = mix(1.0, 0.5, smoothstep(0.62, 1.0, d)) + 0.24 * smoothstep(0.5, 0.95, d) * smoothstep(0.2, -0.8, k.y - k.x);
      ink.c = vec4(1.1 * shade, SKIN, 0.12, 0.5);
      ink.rgb = mix(rgb * vec3(0.8, 0.62, 0.74), rgb, smoothstep(1.0, 0.5, d));
      glint(k, vec2(-0.38, 0.44), 0.36, pad / 0.2, ink);
    } else if (ink.c.y < 0.5) {
      put(length(vec2((q.x - knot.x) * 1.0, q.y - knot.y)) - 0.022, 0.02, tone, 0.9, SKIN, 0.5, ink);
      float v = (q.y - 0.1) / (knot.y - 0.1); // ribbon down to the weight
      if (v > 0.0 && v < 1.0 && abs(q.x - knot.x * v * v - 0.014 * sin(v * 9.0 + t * 0.4) * (1.0 - v)) < max(0.006, pad * 0.75)) { ink.c = vec4(0.95, STROKE, 0.1, 0.5 - knot.x * v * 0.3 + 1.0); ink.rgb = vec3(1.0, 0.95, 0.86); }
    }
  }
  put(starry(q - vec2(0.0, 0.085), max(0.1, pad * 1.6)), 0.03, GOLD, 1.1, SKIN, 0.5, ink);
}
void sparkler(vec2 q, float h, float seed, float pad, inout Ink ink) {
  float t = uTime + seed * 30.0;
  vec2 lit = vec2(0.02, h - 0.12), d = q - lit;
  put(limb(q, vec2(0.0), lit, max(0.009, pad * 0.5)), 0.006, vec3(0.82, 0.76, 0.8), 0.8, STROKE, 0.5, ink);
  float r = length(d);
  if (r > 0.4) return;
  vec3 hot = vec3(1.0, 0.98, 0.86), warm = vec3(1.0, 0.68, 0.24);
  for (int i = 0; i < 2; i++) { // two bursts of needles, each forking into stars
    float f = float(i), many = 15.0 + 8.0 * f, s = (atan(d.y, d.x) / TAU + 0.5) * many + f * 0.37 + 0.15 * sin(t * 0.7 + f), n = floor(s), own_ = fract(sin(n * 12.99 + f * 31.0 + 3.0) * 437.58);
    float beat = fract(t * (0.5 + 0.3 * own_) + own_ * 9.0), reach = (0.17 + 0.2 * own_) * smoothstep(0.0, 0.35, beat), fade = smoothstep(1.0, 0.55, beat);
    float off = abs(fract(s) - 0.5) / many * TAU * r, k = r / max(reach, 0.01);
    if (k < 1.0 && k > beat * 0.6 && off < max(0.006, pad * 0.5)) shines(-1.0, mix(hot, warm, k), (1.0 - 0.45 * k) * fade, 0.5 * fade, ink);
    vec2 tip = vec2(off, r - reach); // a little star where it ends
    if (min(abs(tip.x), abs(tip.y)) < max(0.004, pad * 0.4) && abs(tip.x) + abs(tip.y) < max(0.026, pad * 1.5) && fade > 0.15) shines(-1.0, mix(hot, vec3(1.0, 0.84, 0.4), own_), fade, 0.5 * fade, ink);
  }
  shines(r - max(0.042, pad * 1.1), hot, 1.1, 0.9, ink);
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
  float wave = 0.05 * abs(sin(q.x * 4.13)), edge = max(abs(q.x) - 2.28, max(-q.y + 0.045 - wave, q.y - h)); // scalloped below
  if (edge > 0.0) return;
  bool rim = edge > -max(0.035, pad);
  ink.c = vec4(rim ? 0.8 : 0.2, LIGHT, 0.0, 0.0);
  ink.rgb = rim ? vec3(1.0, 0.8, 0.4) : vec3(0.36, 0.22, 0.52);
  bool upper = q.y > h * 0.5;
  float letters = upper ? 5.0 : 8.0, dotted = 0.093;
  vec2 at = vec2(q.x / dotted + letters * 3.0 - 0.5, (upper ? h - 0.08 - q.y : h * 0.5 - 0.005 - q.y) / dotted);
  int n = int(floor(at.x / 6.0)), col = int(floor(at.x)) - n * 6;
  if (at.x < 0.0 || n >= int(letters) || col > 4) return;
  float reach = clamp(pad / dotted - 0.3, 0.0, 0.5); // from further off a stroke must not fall between two rows of characters
  bool lit = false;
  for (int i = -1; i < 2; i++) { int line = int(floor(at.y + float(i) * reach)); if (line >= 0 && line < 7 && (((upper ? HAPPY[n * 7 + line] : BIRTHDAY[n * 7 + line]) >> col) & 1) == 1) lit = true; }
  if (!lit || length(max(abs(fract(at) - 0.5) - 0.34, 0.0)) > max(0.16, pad / dotted)) return;
  ink.c = vec4(0.92 + 0.08 * sin(uTime * 1.4 + float(n) * 0.9), LIGHT, 0.35, 0.0);
  ink.rgb = mix(festive(float(n) + (upper ? 0.0 : 2.0)), vec3(1.0, 0.97, 0.9), 0.35 * smoothstep(0.4, 0.0, length(fract(at) - 0.5)));
}
// A birthday cake on a little table: two tiers, dripping icing and candles
void cake(vec2 q, float pad, inout Ink ink) {
  put(min(boxed(vec2(abs(q.x), q.y), vec2(0.26, 0.14), vec2(0.022, 0.14)), 9.0), 0.02, vec3(0.8, 0.56, 0.42), 0.6, WOOD, 0.0, ink);
  float hem = 0.19 + 0.025 * cos(q.x * 42.0), check = mod(floor(q.x / 0.045) + floor(q.y / 0.045), 2.0);
  put(max(abs(q.x) - 0.39, max(hem - q.y, q.y - 0.31)), 0.02, mix(vec3(0.5, 0.36, 0.92), vec3(0.86, 0.78, 1.0), mix(0.5, check, detail(0.045, pad))), 0.85, SKIN, 0.0, ink); // a checked cloth
  put(oval(q, vec2(0.0, 0.312), vec2(0.33, max(0.02, pad * 0.8))), 0.01, vec3(1.0, 0.94, 0.8), 1.1, SKIN, 0.0, ink); // the plate
  for (int tier = 0; tier < 2; tier++) {
    float t = float(tier), base = 0.31 + 0.2 * t, half_ = 0.27 - 0.1 * t, top_ = base + 0.2, x = q.x / half_;
    float d = max(abs(q.x) - half_, max(base - q.y, q.y - top_));
    put(d, 0.03, tier == 0 ? vec3(0.66, 0.38, 0.28) : vec3(1.0, 0.46, 0.66), 0.86 - 0.3 * x * x, SKIN, 0.0, ink);
    float drip = top_ - 0.05 - 0.034 * (0.5 + 0.5 * cos(x * 13.0 + t * 2.0)) - 0.012 * cos(x * 29.0);
    if (d < 0.0 && q.y > drip) { ink.c = vec4(0.98 - 0.2 * x * x, SKIN, 0.0, 0.0); ink.rgb = tier == 0 ? vec3(1.0, 0.62, 0.78) : vec3(1.0, 0.97, 0.9); }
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
// ---- Valentine's Day ----
void valentine(vec2 q, float h, float seed, float pad, vec3 tone, inout Ink ink) { // a heart on a stick, tied with a bow
  float lean = (fract(seed * 6.1) - 0.5) * 0.3; q.x -= lean * q.y * 0.4;
  float r = 0.24 + 0.04 * fract(seed * 3.7), beat = 1.0 + 0.03 * pow(max(sin(uTime * 1.5 + seed * 20.0), 0.0), 6.0);
  vec2 at = vec2(0.0, h - r * 1.08), k = (q - at) / (r * beat); k = vec2(k.x * cos(lean) + k.y * sin(lean), k.y * cos(lean) - k.x * sin(lean));
  put(limb(q, vec2(0.0), at + vec2(0.0, 0.05), max(0.011, pad * 0.6)), 0.008, vec3(0.94, 0.78, 0.64), 0.9, WOOD, 0.5, ink);
  float d = heart(k);
  if (d < 0.09) { ink.c = vec4(1.02 - 0.2 * step(0.055, d), SKIN, 0.08, 0.5); ink.rgb = vec3(1.0, 0.94, 0.95); } // a lace edge
  if (d < 0.0) {
    float deep = smoothstep(0.0, -0.3, d), inner = abs(d + 0.13), wide = max(0.018, pad / r * 0.4);
    ink.c = vec4(0.62 + 0.4 * deep + 0.12 * k.y, SKIN, 0.12, 0.5); ink.rgb = mix(tone * vec3(0.8, 0.5, 0.62), tone, deep);
    if (inner < wide && fract(atan(k.y - 0.55, k.x) * 5.0) > 0.4 && detail(0.03, pad) > 0.3) { ink.rgb = vec3(1.0, 0.9, 0.92); ink.c.x = 1.1; } // stitched
    glint(k, vec2(-0.28, 0.82), 0.17, pad / r, ink);
  }
  vec2 b = vec2(abs(q.x), q.y - at.y + 0.02);
  put(length(vec2(b.x - 0.05, b.y - 0.3 * b.x) / vec2(0.05, 0.034)) * 0.03 - 0.03, 0.015, vec3(1.0, 0.9, 0.92), 1.1, SKIN, 0.5, ink);
  put(length(b) - max(0.018, pad * 0.6), 0.01, tone, 1.1, SKIN, 0.5, ink);
}
void rose(vec2 q, vec2 at, float r, float n, float pad, inout Ink ink) {
  vec2 d = (q - at) / r;
  float l = length(d), a = atan(d.y, d.x + 1e-5) / TAU;
  if (l > 1.1) return;
  float edge = 0.96 + 0.09 * cos(a * TAU * 5.0 + n * 4.0);
  if (l > edge) return;
  float turns = l * 3.1 - a - n, petal = fract(turns), fine = detail(r * 0.3, pad); // petals wound round and round
  vec3 red = n < 0.34 ? vec3(1.0, 0.2, 0.28) : n < 0.67 ? vec3(1.0, 0.5, 0.64) : vec3(0.86, 0.1, 0.24);
  ink.c = vec4(mix(0.8, 0.42 + 0.62 * petal, fine) * (1.0 - 0.3 * smoothstep(0.7, 1.0, l / edge)) + 0.08 * d.y, SKIN, 0.06, 0.5);
  ink.rgb = mix(red * vec3(0.62, 0.4, 0.5), mix(red, vec3(1.0, 0.84, 0.86), 0.25 * petal), mix(0.8, petal, fine));
}
void roses(vec2 q, float seed, float pad, inout Ink ink) { // a small bush in full flower
  vec2 e = (q - vec2(0.0, 0.3)) / vec2(0.3, 0.27);
  for (int i = 0; i < 5; i++) { float f = float(i) - 2.0; put(limb(q, vec2(f * 0.02, 0.0), vec2(f * 0.1, 0.34), max(0.008, pad * 0.5)), 0.006, vec3(0.5, 0.62, 0.36), 0.7, STROKE, 0.5 - f * 0.06, ink); }
  float shag = noise(q * 26.0 + seed * 40.0);
  if (length(e) < 0.82 + 0.4 * shag) {
    vec2 g = q / 0.062 + seed * 7.0, id = floor(g), f = fract(g) - 0.5; float s = hash(id), a = s * TAU;
    vec2 k = vec2(f.x * cos(a) + f.y * sin(a), f.y * cos(a) - f.x * sin(a));
    float leaf_ = length(k * vec2(1.0, 1.9)) / 0.56;
    ink.c = vec4(mix(0.3, 0.52 + 0.3 * s - 0.25 * smoothstep(0.08, 0.0, abs(k.y)), step(leaf_, 1.0)) * (0.75 + 0.35 * e.y), STROKE, 0.0, a / 3.14159); ink.rgb = mix(vec3(0.26, 0.5, 0.32), vec3(0.46, 0.78, 0.42), s);
  }
  for (int i = 0; i < 8; i++) {
    float f = float(i), n = fract(seed * 5.3 + f * 0.618), a = f * 2.4 + seed * 9.0, o = sqrt((f + 0.3) / 8.0);
    rose(q, vec2(cos(a) * o * 0.26, 0.33 + sin(a) * o * 0.21), 0.066 + 0.018 * fract(n * 7.0), n, pad, ink);
  }
}

// ---- St Patrick's Day ----
void cloverLeaf(vec2 q, vec2 at, float r, float turn_, float many, vec3 rgb, float near, float pad, inout Ink ink) {
  vec2 d = (q - at) / r;
  if (dot(d, d) > 1.3) return;
  float a = atan(d.x, d.y + 1e-5) + turn_, step_ = TAU / many, b = mod(a + step_ * 0.5, step_) - step_ * 0.5, l = length(d);
  float k = heart(vec2(sin(b), cos(b)) * l * 1.05);
  if (k > 0.0) return;
  float rib = smoothstep(0.05, 0.0, abs(sin(b)) * l - 0.008) * detail(r * 0.12, pad), mark = smoothstep(0.08, 0.02, abs(l - 0.58 + 0.12 * cos(b * 2.0))) * detail(r * 0.2, pad);
  ink.c = vec4((0.52 + 0.28 * near + 0.18 * l + 0.2 * mark) * mix(0.2, 1.0, smoothstep(0.0, max(0.13, pad / r * 1.1), -k)) + 0.16 * rib, LEAFY, 0.0, 0.5 - (a - turn_) / 3.14159 + 2.0);
  ink.rgb = mix(rgb, vec3(0.8, 1.0, 0.72), 0.45 * mark + 0.3 * rib);
}
void shamrocks(vec2 q, float seed, float pad, inout Ink ink) {
  for (int i = 0; i < 4; i++) {
    float f = float(i), n = fract(seed * 7.7 + f * 0.618), near = f / 3.0;
    vec2 at = i == 0 ? vec2(0.02, 0.4) : i == 1 ? vec2(-0.21, 0.27) : i == 2 ? vec2(0.22, 0.25) : vec2(-0.01, 0.145);
    put(limb(q, vec2(at.x * 0.3, 0.0), at, max(0.007, pad * 0.5)), 0.005, vec3(0.6, 0.84, 0.5), 0.7, STROKE, 0.5 - at.x, ink);
    cloverLeaf(q, at, 0.14 + 0.015 * n, (n - 0.5) * 0.7, i == 3 && fract(seed * 3.1) > 0.6 ? 4.0 : 3.0, mix(vec3(0.16, 0.6, 0.32), vec3(0.42, 0.94, 0.44), near), near, pad, ink); // now and then a lucky one
  }
}
void potOfGold(vec2 q, float seed, float pad, inout Ink ink) {
  float x = abs(q.x);
  put(limb(vec2(x, q.y), vec2(0.15, 0.0), vec2(0.13, 0.08), 0.022), 0.015, vec3(0.42, 0.4, 0.52), 0.7, SOLID, 0.5, ink);
  for (int i = 0; i < 22; i++) { // coins, heaped and spilling
    float f = float(i), n = fract(seed * 3.3 + f * 0.618), row = floor(f / 6.0), a = mod(f, 6.0) - 2.5 + 0.5 * mod(row, 2.0);
    vec2 at = i > 18 ? vec2((n - 0.5) * 0.2 + (i == 20 ? -0.3 : 0.29), 0.02) : vec2(a * 0.068 * (1.0 - 0.16 * row), 0.37 + 0.045 * row + 0.01 * n);
    if (i < 19 && row > 2.5 && abs(a) > 1.6) continue;
    vec2 d = (q - at) / vec2(0.05, 0.034 + 0.016 * n); float l = length(d);
    if (l < 1.0) { ink.c = vec4(0.72 + 0.4 * smoothstep(0.35, -0.5, dot(d, vec2(0.5, -0.8))) - 0.3 * smoothstep(0.75, 1.0, l), SKIN, 0.14, 0.0); ink.rgb = mix(vec3(1.0, 0.66, 0.18), vec3(1.0, 0.9, 0.46), smoothstep(0.7, 0.4, l)); }
  }
  vec2 k = (q - vec2(0.0, 0.2)) / vec2(0.235, 0.19);
  float d = length(k);
  if (d < 1.0 && q.y < 0.36) {
    float lit = smoothstep(0.7, -0.6, k.x + 0.4 * k.y);
    ink.c = vec4(0.34 + 0.4 * lit - 0.2 * smoothstep(0.75, 1.0, d), SKIN, 0.0, 0.5); ink.rgb = mix(vec3(0.3, 0.28, 0.42), vec3(0.56, 0.56, 0.74), lit);
    glint(k, vec2(-0.5, 0.3), 0.2, pad / 0.2, ink);
    float leaf_ = 9.0; vec2 c = vec2(k.x * 1.22, k.y + 0.12) / 0.5; // a shamrock on its side
    for (int i = 0; i < 3; i++) { float a = float(i) * TAU / 3.0; leaf_ = min(leaf_, heart(vec2(c.x * cos(a) - c.y * sin(a), c.x * sin(a) + c.y * cos(a)) * 1.1)); }
    if (leaf_ < 0.0) { ink.rgb = vec3(0.4, 0.9, 0.46); ink.c.x = 0.95; }
  }
  put(limb(q, vec2(-0.2, 0.355), vec2(0.2, 0.355), max(0.024, pad * 0.7)), 0.016, vec3(0.52, 0.5, 0.68), 0.9, SKIN, 0.0, ink);
  float wink = pow(max(sin(uTime * 1.3 + seed * 30.0), 0.0), 8.0); vec2 g = abs(q - vec2(0.06, 0.5));
  if (wink > 0.05 && min(g.x, g.y) < max(0.005, pad * 0.45) && g.x + g.y < 0.07 * wink) shines(-1.0, vec3(1.0, 0.98, 0.8), 1.1, 0.5, ink);
}
void rainbow(vec2 q, float h, float pad, inout Ink ink) { // over the greenhouse door, a cloud at each end
  float l = length(q * vec2(1.0, 1.55)), band = (1.72 - l) / 0.56;
  if (band > 0.0 && band < 1.0 && q.y > 0.0) {
    float s = band * 6.0; vec3 rgb = 0.6 + 0.4 * cos(TAU * (band * 0.84 + vec3(0.0, 0.67, 0.36)));
    ink.c = vec4(0.72 + 0.14 * sin(s * TAU) * detail(0.09, pad), LIGHT, 0.12, 0.0); ink.rgb = rgb;
  }
  for (int i = 0; i < 10; i++) {
    float f = float(i), s = i < 5 ? -1.0 : 1.0, m = mod(f, 5.0);
    vec2 d = q - vec2(s * 1.44 + (m - 2.0) * 0.15, 0.13 + 0.09 * (1.0 - abs(m - 2.0) * 0.6)); float r = 0.15 - 0.02 * abs(m - 2.0), k = length(d) / r;
    if (k < 1.0) { ink.c = vec4(0.74 + 0.3 * d.y / r, SNOW, 0.05, 0.5); ink.rgb = mix(vec3(0.72, 0.78, 1.0), vec3(1.0), 0.5 + 0.5 * d.y / r); }
  }
}

// ---- Earth Day ----
void globe(vec2 q, float seed, float pad, inout Ink ink) {
  const float R = 0.27; vec2 k = (q - vec2(0.0, 0.31)) / R; float l = length(k);
  put(oval(q, vec2(0.0, 0.03), vec2(0.17, 0.035)), 0.015, vec3(0.78, 0.56, 0.4), 0.85, WOOD, 0.0, ink);
  float arm = abs(length(q - vec2(0.0, 0.31)) - 0.305); // the stand's arm, round one side
  if (q.x > -0.12 && q.y < 0.56 && q.x + 0.35 * (0.31 - q.y) > 0.0) put(arm - max(0.013, pad * 0.55), 0.01, GOLD, 1.0, SKIN, 0.0, ink);
  if (l > 1.0) return;
  k = vec2(k.x * 0.92 + k.y * 0.39, k.y * 0.92 - k.x * 0.39); // tipped over, like the real one
  float z = sqrt(max(1.0 - l * l, 0.0)), lat = asin(clamp(k.y, -1.0, 1.0)) * 57.3, lon = mod(atan(k.x, z) * 57.3 + uTime * 5.0 + seed * 90.0, 360.0) - 180.0, land = 0.0;
  // middle longitude and latitude, half width and height: the Americas, Greenland, Africa, Europe, Asia, India, Australia
  const vec4 LANDS[14] = vec4[14](vec4(-108.0, 58.0, 38.0, 13.0), vec4(-98.0, 40.0, 24.0, 13.0), vec4(-101.0, 22.0, 9.0, 10.0), vec4(-61.0, -8.0, 19.0, 17.0), vec4(-66.0, -34.0, 8.0, 20.0), vec4(-41.0, 73.0, 17.0, 10.0), vec4(8.0, 16.0, 25.0, 18.0), vec4(24.0, -14.0, 14.0, 21.0),
    vec4(20.0, 51.0, 27.0, 13.0), vec4(92.0, 60.0, 56.0, 14.0), vec4(96.0, 38.0, 33.0, 15.0), vec4(78.0, 20.0, 9.0, 13.0), vec4(134.0, -25.0, 20.0, 12.0), vec4(112.0, 4.0, 16.0, 8.0));
  float rough = 0.3 * (noise(vec2(lon, lat) * 0.16) - 0.5);
  for (int i = 0; i < 14; i++) { vec4 at = LANDS[i]; float away = abs(lon - at.x); away = min(away, 360.0 - away); land = max(land, 1.0 - length(vec2(away, lat - at.y) / at.zw) + rough); }
  land = smoothstep(0.0, 0.06, land);
  float ice = smoothstep(68.0, 74.0, abs(lat) + 6.0 * rough), cloud = smoothstep(0.68, 0.8, noise(vec2(lon * 0.05 - uTime * 0.05, lat * 0.14))), lit = 0.5 + 0.5 * dot(vec2(k.x, k.y), vec2(-0.55, 0.6));
  vec3 rgb = mix(mix(vec3(0.16, 0.42, 0.95), vec3(0.3, 0.64, 1.0), lit), mix(vec3(0.34, 0.86, 0.34), vec3(0.98, 0.84, 0.44), smoothstep(12.0, 24.0, abs(lat)) * smoothstep(38.0, 26.0, abs(lat)) * 0.7), land);
  ink.rgb = mix(rgb, vec3(0.96, 0.98, 1.0), max(ice, 0.75 * cloud)); ink.c = vec4((0.62 + 0.42 * lit + 0.1 * land) * mix(1.0, 0.5, smoothstep(0.8, 1.0, l)), SKIN, 0.1, 0.0);
  glint(k, vec2(-0.4, 0.45), 0.2, pad / R, ink);
}
void sapling(vec2 q, float h, float seed, float pad, inout Ink ink) { // just planted: a ring of soil, a stake, and new leaves
  put(oval(q, vec2(0.0, 0.015), vec2(0.21, 0.05)), 0.02, vec3(0.6, 0.42, 0.34), 0.6 + 0.4 * noise(q * 60.0), SOIL, 0.0, ink);
  put(limb(q, vec2(0.075, 0.0), vec2(0.075, h * 0.62), max(0.012, pad * 0.6)), 0.01, vec3(0.94, 0.78, 0.56), 0.9, WOOD, 0.5, ink);
  float bend = 0.02 * sin(q.y * 7.0 + seed * 9.0);
  put(limb(vec2(q.x - bend, q.y), vec2(0.0), vec2(0.0, h * 0.86), max(0.013, pad * 0.6)), 0.01, vec3(0.72, 0.52, 0.4), 0.85, WOOD, 0.5, ink);
  put(limb(q, vec2(-0.02, h * 0.45), vec2(0.09, h * 0.47), max(0.012, pad * 0.5)), 0.008, vec3(0.44, 0.72, 1.0), 1.1, SKIN, 0.0, ink); // a soft tie
  for (int i = 0; i < 13; i++) {
    float f = float(i), n = fract(seed * 3.9 + f * 0.618), s = mod(f, 2.0) < 0.5 ? -1.0 : 1.0, y = h * (0.34 + 0.054 * f), len = 0.135 * (1.1 - 0.03 * f), rise = 0.1 + 0.7 * n + (i == 12 ? 2.0 : 0.0);
    vec2 from = vec2(0.02 * sin(y * 7.0 + seed * 9.0), y), way = normalize(vec2(s, rise)), d = q - from - way * (0.03 + 0.075 * fract(n * 7.0) * (1.0 - f / 13.0));
    float a = dot(d, way) / len, v = (d.y * way.x - d.x * way.y) / len, w = 0.36 * sqrt(max(a * (1.0 - a) * 4.0, 0.0)) * (1.1 - 0.4 * a);
    if (a < 0.0 || a > 1.0 || abs(v) > max(w, pad * 0.4 / len)) continue;
    float rib = smoothstep(0.05, 0.0, abs(v)) * detail(len * 0.14, pad);
    ink.c = vec4(0.62 + 0.16 * n + 0.16 * sign(v * s) + 0.2 * rib - 0.6 * smoothstep(0.45, 1.0, abs(v) / max(w, 0.01)), LEAFY, 0.0, atan(way.y, way.x) / 3.14159 + 1.0); ink.rgb = mix(vec3(0.36, 0.78, 0.36), vec3(0.72, 0.98, 0.46), n);
  }
}

// ---- Thanksgiving ----
void turkey(vec2 q, float seed, float pad, inout Ink ink) {
  vec2 d = q - vec2(0.0, 0.27); float l = length(d), a = atan(d.x, d.y + 1e-5), t = uTime * 0.6 + seed * 20.0, strut = 0.012 * sin(t);
  if (abs(a) < 1.78 && l < 0.47) { // the fan, banded like the real one
    float s = (a / 1.78 * 0.5 + 0.5) * 17.0, across = abs(fract(s) - 0.5) * 2.0, tip = 0.435 + strut - 0.035 * across * across;
    if (l < tip) {
      float b = l / tip; vec3 rgb = b > 0.93 ? vec3(1.0, 0.86, 0.62) : b > 0.8 ? vec3(0.42, 0.26, 0.26) : b > 0.72 ? vec3(0.94, 0.54, 0.24) : mix(vec3(0.56, 0.32, 0.24), vec3(0.8, 0.46, 0.28), 0.5 + 0.5 * sin(l * 95.0));
      ink.c = vec4((0.86 - 0.34 * smoothstep(0.7, 1.0, across) * detail(0.05, pad)) * (0.7 + 0.35 * b), SKIN, 0.0, 0.5 - a / 3.14159 + 1.0); ink.rgb = rgb;
    }
  }
  for (int i = 0; i < 2; i++) { float s = i == 0 ? -1.0 : 1.0; put(limb(q, vec2(s * 0.055, 0.0), vec2(s * 0.05, 0.12), max(0.012, pad * 0.6)), 0.008, vec3(1.0, 0.66, 0.34), 0.9, SKIN, 0.5, ink); put(limb(vec2(q.x * s, q.y), vec2(0.03, 0.008), vec2(0.1, 0.008), max(0.011, pad * 0.6)), 0.008, vec3(1.0, 0.66, 0.34), 0.95, SKIN, 0.0, ink); }
  float scale = 0.5 + 0.5 * sin(q.y * 85.0 + 2.6 * cos(q.x * 60.0)), body = oval(q, vec2(0.0, 0.235), vec2(0.185, 0.17));
  put(body, 0.05, mix(vec3(0.3, 0.2, 0.26), vec3(0.62, 0.38, 0.32), scale * detail(0.03, pad)), 0.5 + 0.2 * scale, FUR, 0.5, ink);
  for (int i = 0; i < 2; i++) { // wings, trailing at his sides
    float s = i == 0 ? -1.0 : 1.0; vec2 w = vec2(q.x * s, q.y); float wing = oval(vec2(w.x + 0.25 * (w.y - 0.22), w.y), vec2(0.17, 0.21), vec2(0.062, 0.13));
    put(wing, 0.02, mix(vec3(0.78, 0.56, 0.42), vec3(0.34, 0.24, 0.28), step(0.5, fract(w.y * 17.0 + w.x * 9.0))), 0.7, FUR, 0.4, ink);
  }
  vec2 n = q - vec2(0.012 * sin(t * 1.7), 0.0);
  put(limb(n, vec2(0.0, 0.28), vec2(0.0, 0.43), 0.036), 0.02, vec3(0.66, 0.74, 0.94), 0.9, SKIN, 0.5, ink);
  put(length(n - vec2(0.0, 0.46)) - 0.062, 0.025, vec3(0.72, 0.8, 1.0), 0.98, SKIN, 0.5, ink);
  put(limb(n, vec2(0.012, 0.425), vec2(0.024, 0.335 + 0.008 * sin(t * 2.0)), max(0.022, pad * 0.8)), 0.012, vec3(1.0, 0.2, 0.22), 1.1, SKIN, 0.5, ink); // his wattle
  vec2 beak = n - vec2(0.0, 0.443); put(max(abs(beak.x) - 0.021 + 0.5 * max(-beak.y, 0.0), abs(beak.y + 0.008) - 0.024), 0.008, vec3(1.0, 0.78, 0.34), 1.15, SKIN, 0.5, ink);
  if (length(vec2(abs(n.x) - 0.026, n.y - 0.474) / max(vec2(0.013, 0.017), vec2(pad * 0.6, pad * 0.9))) < 1.0) { ink.c = vec4(0.22, SOLID, 0.0, 0.0); ink.rgb = vec3(0.2, 0.14, 0.2); }
}
void cornucopia(vec2 q, float seed, float pad, inout Ink ink) {
  q /= 1.18; pad /= 1.18;
  float best = 9.0, along = 0.0, fat = 0.1;
  vec2 a = vec2(0.06, 0.17), b = vec2(-0.26, 0.12), c = vec2(-0.33, 0.44);
  for (int i = 0; i < 14; i++) { float k = float(i) / 13.0, r = mix(0.185, 0.03, pow(k, 0.95)); vec2 m = mix(mix(a, b, k), mix(b, c, k), k); float d = length(q - m) - r; if (d < best) { best = d; along = k; fat = r; } }
  if (best < 0.0) { // a horn of wicker, wound to its tip
    float coil = fract(along * 11.0 + 2.2 * (q.y - q.x) ), weave = sin(atan(q.y - 0.2, q.x + 0.2) * 40.0 + floor(along * 11.0) * 3.14159);
    ink.c = vec4((0.52 + 0.36 * sin(coil * 3.14159) + 0.1 * weave * detail(0.03, pad)) * mix(0.55, 1.0, smoothstep(0.0, 0.035, -best)), WOOD, 0.03, 0.0); ink.rgb = mix(vec3(0.72, 0.46, 0.28), vec3(1.0, 0.8, 0.48), sin(coil * 3.14159));
  }
  put(abs(oval(q, vec2(0.1, 0.18), vec2(0.075, 0.175))) - max(0.02, pad * 0.6), 0.015, vec3(1.0, 0.78, 0.48), 1.0, WOOD, 0.3, ink);
  // What spills out of it
  for (int i = 0; i < 7; i++) { float f = float(i); vec2 d = q - vec2(0.13 + 0.028 * f, 0.29 - 0.018 * f + 0.02 * sin(f * 2.0)); put(limb(q, vec2(0.1, 0.2), vec2(0.18 + 0.03 * f, 0.36 - 0.02 * f), max(0.006, pad * 0.45)), 0.004, vec3(1.0, 0.82, 0.42), 0.95, STROKE, 0.35, ink); if (length(d) < 0.0) ink.c.x = 1.0; } // wheat
  vec2 p = (q - vec2(0.2, 0.115)) / vec2(0.135, 0.108); float l = length(p); // a pumpkin
  put(limb(q, vec2(0.2, 0.2), vec2(0.215, 0.25), max(0.014, pad * 0.6)), 0.01, vec3(0.6, 0.72, 0.4), 0.9, WOOD, 0.5, ink);
  if (l < 1.0) { float rib = abs(sin(asin(clamp(p.x / sqrt(max(1.0 - p.y * p.y * 0.9, 0.1)), -1.0, 1.0)) * 3.0)); ink.c = vec4(0.56 + 0.42 * mix(0.7, rib, detail(0.05, pad)) - 0.3 * smoothstep(0.7, 1.0, l), SKIN, 0.0, 0.5); ink.rgb = mix(vec3(0.88, 0.32, 0.1), vec3(1.0, 0.54, 0.16), rib); }
  for (int i = 0; i < 13; i++) { // grapes
    float f = float(i), row = floor((sqrt(8.0 * f + 1.0) - 1.0) * 0.5), m = f - row * (row + 1.0) * 0.5; vec2 at = vec2(0.375 + (m - row * 0.5) * 0.047, 0.035 + row * 0.038);
    float k = length(q - at) / 0.029; if (k < 1.0) { ink.c = vec4(1.0 - 0.5 * k * k, BERRY, 0.04, 0.5); ink.rgb = vec3(0.66, 0.4, 0.92); glint(q, at + vec2(-0.008, 0.01), 0.012, pad, ink); }
  }
  for (int i = 0; i < 2; i++) { vec2 at = i == 0 ? vec2(0.055, 0.05) : vec2(0.31, 0.215), e = (q - at) / vec2(0.058, 0.054); float k = length(e) + 0.12 * exp(-30.0 * e.x * e.x) * step(0.0, e.y); // apples
    if (k < 1.0) { ink.c = vec4(1.0 - 0.45 * k * k, SKIN, 0.06, 0.5); ink.rgb = i == 0 ? vec3(1.0, 0.24, 0.24) : vec3(0.72, 0.92, 0.36); glint(e, vec2(-0.35, 0.35), 0.3, pad / 0.056, ink); } }
}

// ---- Lunar New Year ----
void lantern(vec2 q, float h, float seed, float pad, inout Ink ink) { // a red lantern on a hook, swaying a little
  float side = fract(seed * 5.3) < 0.5 ? -1.0 : 1.0; q.x *= side;
  vec2 top = vec2(0.02, h - 0.02), hang = vec2(0.0, h - 0.16);
  float pole = min(limb(q, vec2(-0.26, 0.0), vec2(-0.26, h - 0.14), 0.0), q.y > h - 0.14 ? abs(length(q - vec2(-0.13, h - 0.14)) - 0.13) : 9.0);
  put(pole - max(0.013, pad * 0.6), 0.01, vec3(0.6, 0.44, 0.48), 0.8, WOOD, 0.5, ink);
  float sway = 0.05 * sin(uTime * 0.7 + seed * 20.0); vec2 d = q - hang; d = vec2(d.x - sway * d.y, d.y);
  put(limb(d, vec2(0.0), vec2(0.0, -0.1), max(0.006, pad * 0.5)), 0.004, GOLD, 0.95, STROKE, 0.5, ink);
  vec2 k = (d + vec2(0.0, 0.33)) / vec2(0.235, 0.19);
  float l = length(k), dark = 1.0 - uDirectSun.w;
  for (int i = 0; i < 9; i++) { float f = float(i) - 4.0, y = -0.56 - 0.19 * (0.9 + 0.1 * cos(f)); put(limb(d, vec2(f * 0.009, -0.55), vec2(f * 0.013 + 0.012 * sin(uTime * 1.1 + seed * 9.0 + 0.4 * f), y), max(0.005, pad * 0.45)), 0.004, vec3(1.0, 0.8, 0.3), 0.75 + 0.3 * mod(f + 8.0, 2.0), STROKE, 0.5, ink); } // the tassel
  if (l < 1.0) {
    float lon = asin(clamp(k.x / sqrt(max(1.0 - k.y * k.y, 0.05)), -1.0, 1.0)), rib = abs(cos(lon * 5.0)), core = exp(-1.6 * dot(k, k));
    ink.c = vec4((0.62 + 0.24 * mix(0.6, rib, detail(0.05, pad)) + (0.12 + 0.22 * dark) * core) * mix(1.0, 0.62, smoothstep(0.75, 1.0, l)), LIGHT, 0.12 + 0.5 * dark * core, 0.0);
    ink.rgb = mix(vec3(0.94, 0.13, 0.12), vec3(1.0, 0.5, 0.2), (0.25 + 0.5 * dark) * core);
    vec2 c = abs(vec2(k.x * 1.2, k.y)); float knot = min(abs(c.x + c.y - 0.42), min(max(abs(c.x - 0.14), c.y - 0.28), max(abs(c.y - 0.14), c.x - 0.28))); // a lucky knot in gold
    if (knot < max(0.035, pad / 0.2 * 0.4) && c.x + c.y < 0.5) { ink.rgb = vec3(1.0, 0.86, 0.36); ink.c.x = 1.05; }
  }
  for (int i = 0; i < 2; i++) put(boxed(d, vec2(0.0, i == 0 ? -0.135 : -0.525), vec2(0.088, max(0.021, pad * 0.7))), 0.01, vec3(1.0, 0.8, 0.32), 1.0, SKIN, 0.0, ink);
}
void lucky(vec2 q, float h, float pad, inout Ink ink) { // a string of small lanterns and gold coins across the door
  float line_ = h - 0.05 - 0.26 * (1.0 - q.x * q.x / 2.6);
  if (abs(q.x) > 1.6) return;
  if (abs(q.y - line_) < max(0.008, pad * 0.55)) { ink.c = vec4(0.9, STROKE, 0.0, 0.0); ink.rgb = GOLD; }
  float s = q.x / 0.32 + 5.0, n = floor(s), x = (fract(s) - 0.5) * 0.32, mid = (n + 0.5 - 5.0) * 0.32, y = q.y - (h - 0.05 - 0.26 * (1.0 - mid * mid / 2.6));
  if (n < 0.0 || n > 9.0) return;
  x -= 0.03 * sin(uTime * 0.8 + n) * y;
  if (mod(n, 2.0) < 0.5) {
    vec2 k = vec2(x, y + 0.17) / vec2(0.125, 0.105); float l = length(k);
    put(limb(vec2(x, y), vec2(0.0, -0.27), vec2(0.0, -0.4), max(0.014, pad * 0.6)), 0.006, vec3(1.0, 0.8, 0.3), 0.95, STROKE, 0.5, ink);
    if (l < 1.0) { ink.c = vec4(0.78 + 0.2 * abs(cos(k.x * 5.0)) - 0.25 * smoothstep(0.7, 1.0, l), LIGHT, 0.3, 0.0); ink.rgb = mix(vec3(1.0, 0.36, 0.16), vec3(0.95, 0.12, 0.12), l); }
    put(boxed(vec2(x, abs(y + 0.17)), vec2(0.0, 0.105), vec2(0.05, max(0.014, pad * 0.6))), 0.006, GOLD, 1.05, SKIN, 0.0, ink);
  } else {
    put(limb(vec2(x, y), vec2(0.0), vec2(0.0, -0.1), max(0.005, pad * 0.45)), 0.004, GOLD, 0.8, STROKE, 0.5, ink);
    vec2 c = vec2(x, y + 0.17); float l = length(c); if (l < 0.072 && boxed(c, vec2(0.0), vec2(0.022)) > 0.0) { ink.c = vec4(1.0 - 0.3 * smoothstep(0.05, 0.072, l), SKIN, 0.1, 0.0); ink.rgb = vec3(1.0, 0.8, 0.3); } // an old coin, square in the middle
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
  else if (kind == 108) rabbit(q, seed, pad, tone, ink);
  else if (kind == 109) flag(q, h, seed, pad, ink);
  else if (kind == 110) pinwheel(q, h, seed, pad, ink);
  else if (kind == 111) balloons(q, h, seed, pad, tone, ink);
  else if (kind == 112) sparkler(q, h, seed, pad, ink);
  else if (kind == 113) yearSign(q, h, seed, pad, ink);
  else if (kind == 114) cake(q, pad, ink);
  else if (kind == 115) banner(q, h, pad, ink);
  else if (kind == 116) valentine(q, h, seed, pad, tone, ink);
  else if (kind == 117) roses(q, seed, pad, ink);
  else if (kind == 118) shamrocks(q, seed, pad, ink);
  else if (kind == 119) potOfGold(q, seed, pad, ink);
  else if (kind == 120) rainbow(q, h, pad, ink);
  else if (kind == 121) sapling(q, h, seed, pad, ink);
  else if (kind == 122) globe(q, seed, pad, ink);
  else if (kind == 123) cornucopia(q, seed, pad, ink);
  else if (kind == 124) turkey(q, seed, pad, ink);
  else if (kind == 125) lantern(q, h, seed, pad, ink);
  else if (kind == 126) lucky(q, h, pad, ink);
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
    for (int i = 0; i < 8 + uLoopZero; i++) {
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
  } else if (day == 7) { // two hearts on springs
    float bob = 0.012 * sin(uTime * 2.3 + sign(q.x)); vec2 at = vec2(0.082 + 0.3 * bob, 0.235 + bob);
    sew(limb(vec2(x, q.y), vec2(0.05, 0.085), at, max(0.007, pad * 0.6)), 0.004, vec3(1.0, 0.8, 0.86), 0.9, SKIN, cat);
    sew(heart((vec2(x, q.y) - at) / 0.075) * 0.075, 0.014, vec3(1.0, 0.26, 0.42), 1.1, SKIN, cat);
    sew(max(abs(length(q / vec2(0.116, 0.1)) - 1.0) * 0.1 - max(0.0125, pad * 0.7), 0.062 - q.y), 0.008, vec3(1.0, 0.4, 0.56), 1.05, SKIN, cat);
  } else if (day == 8) { // a green topper
    float half_ = 0.076 + 0.06 * max(0.0, q.y - 0.1), crown = max(x - half_, max(0.08 - q.y, q.y - 0.25));
    sew(crown, 0.014, vec3(0.24, 0.72, 0.36), 0.95, SKIN, cat);
    if (crown < 0.0 && q.y < 0.142) { cat.rgb = vec3(0.12, 0.34, 0.22); cat.lum = 0.6; }
    float buckle = max(x, abs(q.y - 0.12)) - 0.026; if (front && buckle < 0.0) { bool hole = buckle < -0.012 && pad < 0.01; cat.rgb = hole ? vec3(0.12, 0.34, 0.22) : vec3(1.0, 0.84, 0.36); cat.lum = hole ? 0.6 : 1.2; }
    sew(oval(q, vec2(0.0, 0.086 + 0.4 * q.x * q.x), vec2(0.142, max(0.0175, pad * 0.9))), 0.01, vec3(0.3, 0.8, 0.42), 1.0, SKIN, cat);
  } else if (day == 9 || day == 10) { // a crown of daisies, or of autumn leaves
    for (int i = 0; i < 7 + uLoopZero; i++) {
      float f = float(i) - 3.0, a = f * 0.4; vec2 d = q - vec2(sin(a) * 0.118, 0.062 + cos(a) * 0.05); float l = length(d), w = atan(d.y, d.x + 1e-5);
      if (day == 9) { sew(l - max(0.034 * (0.8 + 0.2 * cos(w * 7.0)), pad), 0.01, vec3(1.0, 0.98, 0.96), 1.1, SKIN, cat); sew(l - max(0.0125, pad * 0.6), 0.004, vec3(1.0, 0.8, 0.26), 1.1, SKIN, cat); }
      else sew(l - max(0.04 * (0.62 + 0.38 * abs(cos((w - 1.571 + a) * 2.5))), pad), 0.01, mod(f + 6.0, 3.0) < 0.5 ? vec3(1.0, 0.4, 0.16) : mod(f + 6.0, 3.0) < 1.5 ? vec3(1.0, 0.72, 0.24) : vec3(0.84, 0.24, 0.2), 1.0, SKIN, cat);
    }
  } else if (day == 11) { // a round red cap, gold at the brim, with a knot on top
    float cap = max(length((q - vec2(0.0, 0.082)) / vec2(0.105, 0.115)) - 1.0, (0.078 - q.y) * 9.0) * 0.1;
    sew(cap, 0.02, vec3(0.94, 0.16, 0.16), 0.95, SKIN, cat);
    if (cap < 0.0 && front && length(q - vec2(0.0, 0.15)) < max(0.02, pad)) { cat.rgb = vec3(1.0, 0.82, 0.34); cat.lum = 1.15; }
    sew(limb(vec2(x, q.y), vec2(0.0, 0.092), vec2(0.1, 0.08), max(0.016, pad * 0.8)), 0.01, vec3(1.0, 0.8, 0.32), 1.05, SKIN, cat);
    sew(length(q - vec2(0.0, 0.205)) - max(0.018, pad), 0.01, vec3(1.0, 0.8, 0.32), 1.15, SKIN, cat);
  } else { // a party hat
    vec2 p = vec2(q.x + 0.12 * (q.y - 0.08), q.y);
    float s = (q.y - 0.078) / 0.215, cone = max(abs(p.x) - 0.083 * (1.0 - s), max(0.078 - q.y + 1.4 * p.x * p.x - 0.008, q.y - 0.3));
    float gold = striped((q.y + p.x * 0.55) / 0.075, 0.037, pad);
    sew(cone, 0.014, mix(vec3(0.42, 0.5, 1.0), vec3(1.0, 0.5, 0.86), gold), 1.0, SKIN, cat);
    sew(length(q - vec2(-0.026, 0.295)) - max(0.029, pad * 1.1), 0.014, vec3(1.0, 0.9, 0.5), 1.15, SKIN, cat);
  }
}`;
