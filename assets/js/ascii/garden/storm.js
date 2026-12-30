// What the weather does to the scene: cloud cover, lightning, puddles and fog. Falling things are in falling.js.
import { SUN_STRENGTH } from "./sun.js";

export const AIR = /* glsl */ `
uniform float uAfterRain;
uniform vec4 uAir; // cloud cover, how wet the ground is, fog, lightning
uniform vec4 uGale; // rain, wind, which way the bolt is, and which shape it has
uniform vec3 uExtras; // on Ultra: reflections, light in the air, swaying shadows. See EXTRAS in quality.js
uniform vec2 uCarried; // how far the wind has carried the clouds
vec3 dayNight(vec3 day, vec3 night, vec3 between) { return uSky.y * day + uSky.w * night + (uSky.x + uSky.z) * between; }`;

export const STORM = /* glsl */ `
// A bolt, written in the brightest characters. It wanders as it comes down, and forks once
bool boltAt(float az, float el, inout vec4 c) {
  if (uAir.w < 0.06 || el < 0.0 || el > 0.62) return false;
  float seed = uGale.w, one = cellHeight() / FOCAL, x = uGale.z + 0.13 * (noise(vec2(el * 9.0, seed)) - 0.5) + 0.05 * (noise(vec2(el * 34.0, seed + 5.0)) - 0.5);
  float off = abs(mod(az - x + 3.14159, 6.28318) - 3.14159), fork = 0.2 + 0.16 * hash(vec2(seed, 3.0)), side = hash(vec2(seed, 7.0)) < 0.5 ? -1.0 : 1.0;
  float limb = el < fork && el > fork - 0.15 ? abs(az - x - side * (fork - el) * 0.8 - 0.03 * (noise(vec2(el * 40.0, seed + 9.0)) - 0.5)) : 9.0;
  if (off > one * 0.62 && limb > one * 0.4) return false;
  c = vec4(uAir.w * (off < one * 0.62 ? 1.0 : 0.72), LIGHT, 0.0, 0.0);
  paint(vec3(0.92, 0.94, 1.0), 1.0);
  return true;
}
// Clouds as a ceiling, so they run together towards the horizon. The trees stand in front of them
void overcast(vec3 rd, inout vec4 c) {
  if (uAir.x < 0.01 || c.y == FLOW || rd.y < 0.0) return;
  float az = atan(rd.x, rd.z), el = asin(clamp(rd.y, -1.0, 1.0));
  vec2 at = rd.xz / (rd.y + 0.16) * 1.5 - uCarried * 0.02;
  float n = 0.5 * noise(at) + 0.3 * noise(at * 2.7 + 7.0) + 0.2 * noise(at * 6.5 - 3.0), gap = mix(0.74, -0.15, uAir.x);
  float deck = smoothstep(gap, gap + 0.18, n), relief = smoothstep(0.28, 0.7, n), gloom = 1.0 - 0.42 * uGale.x - 0.14 * uAir.x;
  if (deck < 0.02) return;
  vec3 tone = mix(dayNight(vec3(0.5, 0.56, 0.7), vec3(0.3, 0.3, 0.54), uGlowShade * 0.8), dayNight(vec3(0.9, 0.92, 0.97), vec3(0.56, 0.56, 0.8), uGlowLit * 0.85), relief);
  float level = mix(dot(uSky, vec4(0.34, 0.42, 0.34, 0.16)), dot(uSky, vec4(0.68, 0.86, 0.68, 0.46)), relief) * gloom;
  float near_ = exp(-3.0 * pow(mod(az - uGale.z + 3.14159, 6.28318) - 3.14159, 2.0));
  level += uAir.w * (0.12 + 0.5 * near_ * (0.4 + relief)); tone = mix(tone, vec3(0.8, 0.84, 1.0), min(uAir.w * (0.3 + 0.6 * near_), 0.9));
  if (deck > 0.5) c = vec4(mix(c.x, level, deck), WATER, 0.0, 0.0); else c.x = mix(c.x, level, deck);
  dye = vec4(mix(dye.rgb, tone, deck), mix(dye.a, 0.95, deck));
  if (uAir.w > 0.0) boltAt(az, el, c);
}
vec4 reflected(vec3 q, vec3 rd, vec2 shake, vec3 up_, vec4 m); // below, once the things it can show are known
// Rain darkens the bricks and lies in the dips between them, where the lamps are upside down
bool puddleSurface(vec3 q, vec3 rd, float pad, inout vec4 c,
                   out float dip, out float from, out float z, out float side, out float ring, out float glow) {
  float wet = uAir.y;
  dip = 0.68 * noise(q.xz * vec2(2.3, 1.7) + 3.0) + 0.32 * noise(q.xz * 5.3);
  from = mix(0.95, 0.56, wet) - 0.07 * uAfterRain;
  float pool = smoothstep(from, from + 0.05, dip);
  c.x *= 1.0 - 0.3 * wet; dye.rgb *= mix(vec3(1.0), vec3(0.84, 0.86, 1.02), wet);
  if (pool < 0.5) return false;
  vec2 over = q.xz + rd.xz * 2.2 / max(-rd.y, 0.05); // where the reflected view passes the lamps
  z = (floor(over.y / LAMP_GAP) + 0.5) * LAMP_GAP;
  side = over.x < 0.0 ? -1.0 : 1.0;
  ring = 0.0;
  vec2 d = over - lampAt(z, side).xz;
  glow = z > LAMPS_FROM && z < LAMPS_TO ? exp(-d.x * d.x * 9.0 - d.y * d.y * 7.0) : 0.0;
  if (uGale.x > 0.02) for (int i = 0; i < 2; i++) {
    vec2 k = q.xz / 0.34 + 0.47 * float(i), g = floor(k); float t = uTime * 1.5 + hash(g + float(i) * 9.0) * 7.0, s = hash(g + floor(t) * 3.7);
    if (s > 0.25 + 0.75 * uGale.x) continue;
    float out_ = abs(length((fract(k) - 0.5 - 0.3 * (s - 0.5)) * 0.34) - 0.13 * fract(t));
    ring = max(ring, smoothstep(max(pad * 0.75, 0.012), 0.0, out_) * (1.0 - fract(t)));
  }
  float ripple = 0.1 * (noise(q.xz * vec2(9.0, 22.0) + uTime * (0.5 + 2.0 * uGale.y)) - 0.5);
  c = vec4(dot(uSky, vec4(0.32, 0.42, 0.32, 0.17)) + ripple + 0.75 * glow * (0.35 + 0.65 * uSky.w) + 0.4 * ring, WATER, 0.0, 0.0);
  paint(mix(dayNight(vec3(0.6, 0.7, 0.88), vec3(0.3, 0.36, 0.68), uGlowShade), bulbColor(z, side), min(glow * 1.2, 0.9)), 0.95);
  return true;
}
// A cell can see the sky directly or in a puddle. Choose its ray before drawing
// the sky so the shader compiler only has to inline the trees and clouds once.
void skyOrPuddle(bool skyRay, vec3 q, vec3 rd, float pad, inout vec4 c) {
  float dip, from, z, side, ring, glow;
  if (!skyRay && !puddleSurface(q, rd, pad, c, dip, from, z, side, ring, glow)) return;
  if (skyRay || uExtras.x > 0.5) {
    vec3 water = dye.rgb, ray = rd;
    vec2 shake = vec2(0);
    if (!skyRay) {
      // Ripples shake the reflected view, which shows best at a low angle.
      shake = vec2(noise(q.xz * vec2(7.0, 15.0) + uTime * 0.9), noise(q.xz * vec2(11.0, 19.0) - uTime * 0.7)) - 0.5;
      shake = shake * (0.014 + 0.05 * uGale.y + 0.03 * uGale.x) + 0.05 * ring * shake;
      ray = normalize(vec3(rd.x, -rd.y, rd.z) + vec3(shake.x, abs(shake.y), shake.y));
    }
    vec4 seen = beyond(ray);
    overcast(ray, seen);
    if (skyRay) { c = seen; return; }
    seen = reflected(q, rd, shake, ray, seen);
    float clear_ = mix(0.5, 0.94, pow(1.0 - clamp(-rd.y, 0.0, 1.0), 2.0)), lum = c.x;
    c.x = mix(0.55 * lum, seen.x + 0.75 * glow * (0.35 + 0.65 * uSky.w) + 0.3 * ring, clear_);
    c.z = seen.z * clear_;
    dye.rgb = mix(water, mix(dye.rgb, bulbColor(z, side), min(glow, 0.8)), clear_);
  }
  if (uAfterRain > 0.0) {
    float rim = 1.0 - smoothstep(from + 0.03, from + 0.065, dip);
    float sun = smoothstep(0.20, 0.68, uDirectSun.w);
    c.x += uAfterRain * (1.0 - uSky.w) * (0.04 + rim * (0.17 + 0.2 * sun));
    dye.rgb = mix(dye.rgb, vec3(0.62, 0.83, 0.99), 0.38 * uAfterRain);
    dye.rgb = mix(dye.rgb, vec3(1.0, 0.9, 0.68), 0.68 * uAfterRain * rim * sun);
  }
}
// Fog lies low and thickens with distance: density falls off with height, summed along the line of sight.
// Where nothing is left to see, it is written in its own drifting characters
void misty(vec3 rd, float far, inout vec4 c) {
  float f = uAir.z; bool sheltered_ = indoors(eye);
  if (f < 0.01 || sheltered_ && far < 1e3 && indoors(eye + rd * far)) return;
  const float FALL = 0.6;
  float reach = min(far, 48.0), a = 0.015 * f + 0.15 * f * f, slope = rd.y * FALL;
  float low = abs(slope) < 1e-3 ? reach : (1.0 - exp(-reach * slope)) / slope;
  float az = atan(rd.x, rd.z), wisp = noise(vec2(az * 7.0 - uCarried.x * 0.12, rd.y * 13.0 + 0.05 * uTime)) * 0.6 + 0.4 * noise(vec2(az * 17.0 - uCarried.x * 0.3, rd.y * 34.0));
  float amount = (1.0 - exp(-a * (1.5 * exp(-eye.y * FALL) * low + 0.3 * reach) * (0.55 + 0.9 * wisp))) * (sheltered_ ? 0.6 : 1.0);
  if (c.y == LIGHT) amount *= 0.55; // lamps still shine through
  vec3 tone = dayNight(vec3(0.88, 0.91, 0.96), vec3(0.42, 0.44, 0.66), mix(uGlowLit, uGlowShade, 0.5));
  float level = dot(uSky, vec4(0.5, 0.74, 0.5, 0.25)) * (0.78 + 0.44 * wisp) + 0.3 * uAir.w;
  c.x = mix(c.x, level, amount);
  dye = vec4(mix(dye.rgb, tone, amount), mix(dye.a, 0.95, amount));
  if (amount > 0.6 && c.y != LIGHT || c.y < 0.5) c.yzw = vec3(WATER, 0.0, 0.0);
}`;

// What a puddle at q shows: the sky and trees, then the cottage and the beds, then the plants and Percy, which the
// card pass has drawn upside down. Leaves its color in dye.
export const REFLECTIONS = /* glsl */ `
uniform vec2 uMirrorCell; // pixels
uniform highp sampler2D uMirrorInk, uMirrorDye, uMirrorDepth;
vec4 reflected(vec3 q, vec3 rd, vec2 shake, vec3 up_, vec4 m) {
  vec3 from = eye, n;
  float best = 1e4, seen = length(q - from);
  bool lit = true;
  eye = q + vec3(0.0, 0.002, 0.0);
  for (int i = 0; i < BEDS; i++) {
    vec2 to = BED[i] - q.xz;
    if (dot(to, to) > 30.0 || !box(up_, vec3(BED[i].x, BED_HALF.y, BED[i].y), BED_HALF, best, n)) continue;
    m = vec4(0.34 + 0.2 * noise(vec2(dot(eye + up_ * best, vec3(3.0, 40.0, 3.0)), float(i))), WOOD, 0.0, 0.0);
    paint(vec3(0.8, 0.58, 0.48), 0.9); lit = false;
  }
  if (cottage(up_, 0.004, best)) { m = cottageInk; lit = true; }
  eye = from;
  vec3 f = normalize(uTarget - eye);
  ivec2 size = textureSize(uMirrorDepth, 0), at = clamp(ivec2((gl_FragCoord.xy * uCell + shake * 1400.0 / max(seen, 1.0)) / uMirrorCell), ivec2(0), size - 1);
  float depth_ = texelFetch(uMirrorDepth, at, 0).r, away_ = depth_ >= 1.0 ? 1e6 : 0.3 / (1.0 - depth_) / dot(rd, f);
  if (away_ > seen + 0.03 && away_ - seen < best) {
    vec4 ink = texelFetch(uMirrorInk, at, 0);
    best = away_ - seen; m = vec4(ink.r * 2.0, floor(ink.g * 32.0 + 0.5), ink.b, 0.0); paint(texelFetch(uMirrorDye, at, 0).rgb, 0.95); lit = false;
  }
  if (!lit) relight(q + up_ * best, up_, 1.0, (0.95 + 0.75 * uSky.y) * (1.0 - 0.3 * uAir.x), m.y != WOOD, false, 0.0, m);
  if (m.y < 0.5) { m.x = 0.05; paint(vec3(0.3, 0.32, 0.5), 0.9); }
  return m;
}`;

// Light hanging in the air, on Ultra. Every lamp lights the mist around it: the sum along the line of sight has an
// exact answer, so there is nothing to march. By day the sun slants through in beams.
export const AIRLIGHT = /* glsl */ `
void airlight(vec3 rd, float far, inout vec4 c) {
  float mist = 0.018 + 0.75 * uAir.z + 0.16 * uGale.x, reach = min(far, 40.0), dark = 1.0 - 0.9 * cottageDay();
  vec3 glow = vec3(0);
  if (dark > 0.05) for (int i = 0; i < 26; i++) {
    float z = (floor(eye.z / LAMP_GAP) + (rd.z < 0.0 ? -1.0 : 1.0) * (float(i / 2) - 1.0) + 0.5) * LAMP_GAP, side = i % 2 == 0 ? -1.0 : 1.0;
    if (z < LAMPS_FROM || z > LAMPS_TO || growLamp(z)) continue;
    vec3 v = lampAt(z, side) - eye;
    float along = dot(v, rd), off = sqrt(max(dot(v, v) - along * along, 0.0009));
    glow += bulbColor(z, side) * (atan((reach - along) / off) + atan(along / off)) / (off + 0.06) * exp(-1.7 * off - 0.07 * length(v) * (1.0 + 2.0 * uAir.z)) * smoothstep(12.6, 9.0, length(v)); // halos, not a haze. The last ones fade in as you walk
  }
  glow *= vec3(1.0, 0.84, 0.6) * 0.095 * mist * dark;
  if (uDirectSun.w > 0.0 && uSunAt.y > -1.0 && uAir.w <= 0.0) { // beams fan out from the sun in the sky. Lightning borrows the sun's place, so not then
    vec3 sun = normalize(vec3(sin(uSunAt.x), uSunAt.y, cos(uSunAt.x))), a = normalize(cross(vec3(0, 1, 0), sun)), b = cross(sun, a);
    float low = 1.0 - smoothstep(0.35, 0.95, uDirectSun.y), facing = dot(rd, sun), wide = acos(clamp(facing, -1.0, 1.0));
    vec2 round_ = normalize(vec2(dot(rd, a), dot(rd, b)) + 1e-5); // which way from the sun
    float shaft = 0.6 * noise(round_ * 5.5 + vec2(0.03 * uTime, 9.0)) + 0.4 * noise(round_ * 13.0 - vec2(0.05 * uTime, 4.0));
    float strong = uDirectSun.w / 0.72 * (0.015 + 1.5 * uAir.z + 0.4 * low) * (1.0 - exp(-0.11 * reach));
    glow += mix(vec3(1.0, 0.96, 0.84), vec3(1.0, 0.76, 0.46), low) * strong * (1.9 * smoothstep(0.46, 0.68, shaft) * smoothstep(0.05, 0.22, wide) * exp(-1.5 * wide) + 0.3 * exp(-2.6 * wide));
  }
  float light = max(glow.r, max(glow.g, glow.b));
  if (light < 0.012) return;
  float share = 0.8 * light / (light + 0.5 + 0.8 * c.x);
  c.x += 0.55 * light / (1.0 + 1.4 * light) * (1.0 - 0.75 * min(c.x, 1.0)); // never blinding, and least on what is bright already
  dye = vec4(mix(dye.rgb, glow / light, share), max(dye.a, min(1.6 * share, 0.95)));
  if (c.y < 0.5) c.yzw = vec3(WATER, 0.0, 0.0);
}`;

// Clouds take the sun's and the moon's shadows away. For a moment, a strike throws its own. Every strike lights
// the garden from the same side, so the shadows are drawn once a storm: doing it each time stutters on phones
const STRIKE = [0.62, 0.8, 0.42];
export function stormLight(air, sun, moon) {
  const dim = ([x, y, z, light]) => [x, y, z, air.cover > 0.97 ? 0 : light * (1 - 0.94 * air.cover)];
  if (air.flash > 0) return { uDirectSun: [...STRIKE, SUN_STRENGTH * Math.min(1, air.flash * 1.1)], uMoonBeam: [0, 1, 0, 0] };
  return { uDirectSun: dim(sun), uMoonBeam: dim(moon) };
}
let bolt, turned = 0; // a bolt strikes in front of whoever is looking, then stays put
export function airUniforms(air, { eye, target }) {
  if (air.bolt !== bolt) { bolt = air.bolt; turned = Math.atan2(target[0] - eye[0], target[2] - eye[2]) + bolt[0] * 0.7; }
  return { uAfterRain: [air.afterRain], uAir: [air.cover, air.wet, air.fog, air.flash], uGale: [air.rain, air.wind, turned, bolt[1]], uCarried: air.drift, uBlown: [air.blown] };
}
