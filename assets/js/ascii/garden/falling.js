// What drifts through the garden: snow in winter, blossom in spring, leaves in autumn. In summer,
// dandelion seeds by day and fireflies after dark.
import { FALLING_FRAGMENT, FALLING_VERTEX } from "../falling.js";
import { NOISE } from "../shaders.js";
import { LAMPS } from "./light.js";

const SNOW = 0, LEAF = 1, PETAL = 2, SEED = 3, FIREFLY = 4;
const COUNT = { [SNOW]: 5200, [LEAF]: 620, [PETAL]: 900, [SEED]: 110, [FIREFLY]: 900 };

const VERTEX = `#version 300 es
precision highp float;
precision highp int;
${NOISE}
${LAMPS}
${FALLING_VERTEX}
uniform float uTime, uKind;
uniform vec4 uSky;
uniform vec2 uDrift, uWind; // how far the air has carried things, and how fast it moves now
out vec2 vQ;
flat out vec4 vTone; // color, and how solid
flat out vec4 vShape; // kind, species or arms, light on this side, size in pixels
flat out float vAway;
vec4 four(float n) { // four random numbers for each
  vec4 p = fract(n * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  p += dot(p, p.wzxy + 33.33);
  return fract((p.xxyz + p.yzzw) * p.zywx);
}
float roofAt(float x) { return 4.0 - 1.65 * abs(x) / GLASS_HALF; }
bool sheltered(vec3 q) { return indoors(q) && q.y < roofAt(q.x); }
// A square of air, mostly in front of the viewer. It comes along with them, though nothing in it does.
// Returns where in the world, and how near the edge
vec3 around(vec2 seed, vec2 moved, float wide) {
  vec2 middle = uEye.xz + normalize(ahead.xz) * wide * 0.4, at = (fract(seed + (moved - middle) / wide) - 0.5) * wide;
  return vec3(middle.x + at.x, max(abs(at.x), abs(at.y)) / wide * 2.0, middle.y + at.y);
}
vec3 lampGlow(vec3 q) { // the nearest pair of string lights
  float z = (floor(q.z / LAMP_GAP) + 0.5) * LAMP_GAP;
  if (z < LAMPS_FROM || z > LAMPS_TO) return vec3(0);
  float side = q.x < 0.0 ? -1.0 : 1.0; vec3 d = q - lampAt(z, side);
  return bulbColor(z, side) / (1.0 + 2.6 * dot(d, d));
}
void main() {
  look();
  gl_Position = vec4(2.0, 2.0, 0.0, 1.0); // off screen unless we get to the end
  int kind = int(uKind + 0.5);
  float n = float(gl_InstanceID);
  vec4 a = four(n + 1.0), b = four(n + 4001.0);
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vec3 at, u, v, tone; // where it is, and which way it lies
  float solid = 1.0, size, facing = 1.0, sort = 0.0;
  bool flat_ = true; // turned to the viewer
  float night = uSky.w;
  if (kind == ${SNOW}) {
    bool far = n > ${(COUNT[SNOW] * 0.42).toFixed(1)}; // the rest fill the distance, falling in a larger square
    float wide = far ? 30.0 : 9.0, high = far ? 12.0 : 5.5, big = a.w * a.w * a.w;
    float fall = 0.75 + 0.5 * big + 0.25 * b.x, sway = 0.05 + 0.12 * b.y;
    vec3 c = around(a.xy, uDrift * (0.8 + 0.4 * b.z), wide);
    float down = fract(a.z - uTime * fall / high), t = uTime * (1.6 + 1.6 * b.w) + a.x * 60.0;
    at = vec3(c.x + sway * sin(t), down * high, c.z + sway * cos(t * 0.8));
    size = 0.011 + 0.021 * big + (far ? 0.008 : 0.0);
    solid = smoothstep(1.0, 0.8, c.y) * smoothstep(1.0, 0.85, down) * smoothstep(0.0, 0.03, down);
    float turn = t * 0.35 * (b.y - 0.5); u = aside * cos(turn) + above * sin(turn); v = above * cos(turn) - aside * sin(turn);
    tone = vec3(0.95, 0.96, 1.0); sort = b.z;
  } else if (kind == ${LEAF} || kind == ${PETAL}) {
    bool leaf = kind == ${LEAF};
    float wide = 15.0, high = leaf ? 6.0 : 5.0, fall = leaf ? 0.75 + 0.4 * a.w : 0.6 + 0.35 * a.w, rest = leaf ? 9.0 : 6.0; // seconds on the ground
    float total = high / fall + rest, life = uTime / total + a.z, turnNo = floor(life), age = fract(life) * total;
    b = four(n + 4001.0 + mod(turnNo, 97.0) * 311.0); // another one each time
    float air = min(age, high / fall), landed = smoothstep(high / fall - 0.5, high / fall, age);
    bool tumbles = leaf ? b.x > 0.62 : b.x > 0.4;
    float rate = tumbles ? 4.5 + 5.0 * b.y : 3.6 + 2.2 * b.y, swing = rate * air + b.z * 6.28;
    float yaw = b.w * 6.28318 + 0.4 * air * (b.z - 0.5), tilt = tumbles ? swing : 0.95 * sin(swing);
    vec2 way = vec2(cos(yaw), sin(yaw));
    // It rides the wind until it lands, then stays where it is
    vec2 blown = uDrift - uWind * max(age - high / fall, 0.0);
    vec3 c = around(vec2(a.x, a.y), blown * (0.8 + 0.4 * a.w), wide);
    at = vec3(c.x, high - fall * air, c.z);
    at.xz += way * (tumbles ? 0.35 * air * (b.y - 0.3) : (leaf ? 0.2 : 0.11) * cos(swing)) * (1.0 - 0.6 * landed);
    at.y += (tumbles ? 0.0 : 0.05 * abs(sin(swing))) * (1.0 - landed) + 0.012;
    size = leaf ? 0.07 + 0.045 * b.y : 0.03 + 0.012 * b.y;
    float flatAt = tumbles ? floor(tilt / 3.14159 + 0.5) * 3.14159 : 0.0;
    tilt = mix(tilt, flatAt + 0.7 * (b.z - 0.5), landed);
    u = vec3(-way.y, 0.0, way.x);
    v = vec3(way.x * cos(tilt), sin(tilt), way.y * cos(tilt));
    flat_ = false;
    facing = dot(cross(u, v), normalize(uEye - at));
    solid = smoothstep(1.0, 0.85, c.y) * smoothstep(0.0, 0.8, age) * smoothstep(total, total - 1.5, age);
    sort = floor(b.x * 7.9) / 8.0;
    tone = leaf ? a.w < 0.25 ? vec3(0.86, 0.24, 0.13) : a.w < 0.5 ? vec3(0.98, 0.5, 0.14) : a.w < 0.78 ? vec3(1.0, 0.75, 0.24) : vec3(0.72, 0.45, 0.24)
      : mix(vec3(1.0, 0.7, 0.82), vec3(1.0, 0.9, 0.94), a.w);
    tone *= 0.88 + 0.24 * b.y;
  } else if (kind == ${SEED}) {
    float high = 3.4, t = uTime * 0.5 + a.x * 50.0; vec3 c = around(a.xy, uDrift * 1.2, 15.0);
    at = vec3(c.x + 0.3 * sin(t), 0.25 + high * (0.5 + 0.5 * sin(uTime * 0.05 * (0.6 + a.w) + a.z * 40.0)) + 0.1 * sin(t * 1.7), c.z + 0.3 * cos(t * 0.7));
    size = 0.034 + 0.012 * a.w; solid = 0.85 * smoothstep(1.0, 0.8, c.y);
    float lean = 0.3 * sin(t * 1.3); u = aside * cos(lean) + above * sin(lean); v = above * cos(lean) - aside * sin(lean);
    tone = vec3(1.0, 0.98, 0.92);
  } else { // Photinus pyralis: a slow flash every five to seven seconds, rising at the end like a J
    float every = 5.2 + 1.8 * a.w, beat = uTime / every + a.z, no = floor(beat), t = fract(beat) * every;
    vec4 e = four(n * 7.0 + mod(no, 89.0) * 131.0 + 9001.0); // somewhere new each time, while it is dark
    vec3 c = around(e.xy, vec2(0), 24.0);
    float lit = smoothstep(0.0, 0.18, t) * smoothstep(0.95, 0.4, t), s = clamp(t / 0.95, 0.0, 1.0), yaw = e.w * 6.28318;
    if (lit < 0.01) return;
    at = vec3(c.x + cos(yaw) * 0.3 * s, 0.45 + 1.0 * e.z - 0.12 * sin(s * 3.14159) + 0.3 * s * s, c.z + sin(yaw) * 0.3 * s);
    size = 0.2; solid = lit * smoothstep(1.0, 0.8, c.y); u = aside; v = above;
    tone = vec3(0.86, 1.0, 0.34);
  }
  // Glass keeps it out: neither inside, nor on its way in through the wall when the wind slants it
  if (solid < 0.01 || sheltered(at)) return;
  if (kind < ${SEED}) { float up = max(2.3 - at.y, 0.0); if (sheltered(at - vec3(uWind.x, 0.0, uWind.y).xyz * up + vec3(0.0, up, 0.0))) return; }
  vec3 off = at - uEye; float deep = dot(off, ahead);
  if (deep < 0.35) return;
  solid *= smoothstep(0.35, 0.8, deep);
  // Too small to see is drawn a little larger and fainter, or it would flicker
  float px = pixels(size, deep), least = (kind == ${SNOW} ? 1.15 : 1.0) * uScale * 0.002 + 0.5, grown = max(px, least);
  if (kind != ${FIREFLY}) solid *= mix(1.0, px / grown, 0.6);
  size *= grown / px;
  off += (u * q.x + v * q.y) * size * 1.08;
  deep = dot(off, ahead);
  gl_Position = onScreen(off, max(deep, 0.05));
  vQ = q * 1.08;
  vAway = length(at - uEye);
  vec3 glow = kind == ${FIREFLY} ? vec3(0) : lampGlow(at);
  vec3 sky = night * (kind == ${SNOW} ? vec3(0.74, 0.8, 1.0) : vec3(0.55, 0.56, 0.78)) + uSky.y * vec3(1.0) + (uSky.x + uSky.z) * vec3(0.92, 0.7, 0.72);
  if (kind != ${FIREFLY}) tone *= sky + glow * (0.25 + 0.95 * night);
  vTone = vec4(min(tone, 1.0), solid);
  vShape = vec4(uKind, sort, facing, grown);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
${FALLING_FRAGMENT}
uniform float uShown;
in vec2 vQ;
flat in vec4 vTone, vShape;
flat in float vAway;
out vec4 outColor;
float line(float off, float half_, float soft) { return smoothstep(half_ + soft, half_ - soft, off); }
// Six arms, each with a pair of twigs. They are all alike, so fold the plane onto one
float crystal(vec2 q, float sort, float soft) {
  float turn = 1.047198, a = atan(q.y, q.x), r = length(q);
  a = abs(mod(a + turn * 0.5, turn) - turn * 0.5);
  vec2 p = r * vec2(cos(a), sin(a));
  float thick = max(0.055, soft * 0.7), ink = line(p.y, thick, soft) * step(p.x, 0.96);
  for (int i = 0; i < 2; i++) {
    float from = 0.34 + 0.3 * float(i) + 0.1 * sort, long_ = (0.36 - 0.12 * float(i)) * (0.7 + 0.6 * sort);
    vec2 d = p - vec2(from, 0.0); float along = dot(d, vec2(0.5, 0.866));
    if (along > 0.0 && along < long_) ink = max(ink, line(abs(dot(d, vec2(-0.866, 0.5))), thick * 0.85, soft));
  }
  return max(ink, sort > 0.5 ? line(abs(r - 0.24), thick, soft) : line(r, 0.13, soft));
}
// Three kinds of leaf. Returns how far inside the edge, and how close to a vein
vec2 leafAt(vec2 q, float sort) {
  float x = abs(q.x), y = q.y;
  if (sort < 0.375) { // maple: five pointed lobes from one place
    vec2 d = vec2(x, y + 0.42); float best = -1.0, vein = 1.0;
    for (int i = 0; i < 3; i++) {
      float f = float(i), a = f * (0.86 - 0.02 * f), len = i == 0 ? 1.36 : i == 1 ? 1.12 : 0.66;
      float t = dot(d, vec2(sin(a), cos(a))) / len, w = abs(dot(d, vec2(cos(a), -sin(a))));
      float wide = 0.34 * (1.0 - t) * (0.62 + 0.5 * smoothstep(0.1, 0.55, t)) * (1.0 + 0.3 * (abs(fract(t * 4.0) - 0.5) - 0.25)) + 0.02;
      if (t > -0.06 && t < 1.0) { best = max(best, wide - w); vein = min(vein, w); }
    }
    return vec2(best, vein);
  }
  float t = (y + 0.86) / 1.8; // from stem to tip
  if (t < 0.0 || t > 1.0) return vec2(-1.0);
  if (sort < 0.7) { // oak: rounded lobes, widest past the middle
    float wide = 0.62 * pow(sin(3.14159 * pow(t, 0.8)), 0.6) * (0.82 + 0.17 * sin(t * 24.0 - 1.2));
    return vec2(wide - x, min(x, abs(fract(t * 3.8 - x * 0.7 + 0.3) - 0.5) * 0.4));
  }
  float wide = 0.6 * pow(sin(3.14159 * pow(t, 0.72)), 0.9) * (1.0 + 0.09 * (abs(fract(t * 11.0) - 0.5) - 0.25)); // birch: a drop with a toothed edge
  return vec2(wide - x, min(x, abs(fract(t * 5.0 - x * 0.9) - 0.5) * 0.34));
}
void main() {
  if (hidden(vAway)) discard;
  int kind = int(vShape.x + 0.5);
  float px = vShape.w, soft = 0.75 / px, r = length(vQ), ink = 0.0, light = 1.0;
  vec3 tone = vTone.rgb;
  if (kind == ${SNOW}) {
    if (px > 5.0 * uPx) ink = crystal(vQ, vShape.y, soft);
    else ink = smoothstep(1.0, 0.25, r);
  } else if (kind == ${LEAF}) {
    vec2 leaf = leafAt(vQ, vShape.y);
    ink = smoothstep(-soft, soft, leaf.x);
    float stem = line(abs(vQ.x + 0.05 * sin(vQ.y * 5.0)), max(0.035, soft * 0.6), soft) * step(vQ.y, -0.35);
    float vein = line(leaf.y, 0.025, max(soft, 0.02)) * step(5.0 * uPx, px);
    light = (vShape.z > 0.0 ? 0.92 : 0.7) * (0.72 + 0.4 * abs(vShape.z)) * (0.84 + 0.3 * smoothstep(0.0, 0.3, leaf.x)) + 0.3 * vein;
    if (stem > ink) { ink = stem; light = 0.55; }
  } else if (kind == ${PETAL}) { // cherry: a rounded heart, deeper pink at the base
    float t = vQ.y * 0.5 + 0.5, wide = 0.82 * sqrt(max(t * (1.12 - t) * 3.1, 0.0)) * (0.55 + 0.45 * t), notch = 0.2 * smoothstep(0.3, 0.0, abs(vQ.x));
    ink = smoothstep(-soft, soft, wide - abs(vQ.x)) * smoothstep(-soft, soft, 0.96 - notch - 0.12 * vQ.x * vQ.x - vQ.y);
    tone *= mix(vec3(0.98, 0.62, 0.74), vec3(1.0), smoothstep(0.0, 0.55, t));
    light = 0.78 + 0.26 * abs(vShape.z);
  } else if (kind == ${SEED}) { // a tuft on a stalk
    vec2 d = vQ - vec2(0.0, 0.25); float a = atan(d.y, d.x), len = length(d);
    float ray = abs(fract(a * 11.0 / 6.28318) - 0.5) * 6.28318 / 11.0 * len;
    if (d.y > -0.25) ink = 0.75 * line(ray, max(0.02, soft * 0.5), soft) * smoothstep(0.72, 0.55, len);
    ink = max(ink, line(abs(vQ.x), max(0.025, soft * 0.6), soft) * step(vQ.y, 0.25) * step(-0.8, vQ.y));
    if (length((vQ - vec2(0.0, -0.8)) / vec2(0.07, 0.16)) < 1.0) { ink = 1.0; tone *= vec3(0.6, 0.45, 0.35); }
  } else {
    float core = smoothstep(0.13, 0.05, r), halo = exp(-r * r * 9.0) * smoothstep(1.0, 0.6, r);
    vec3 c = tone * (0.42 * halo * vTone.a + core) + vec3(0.5) * core;
    outColor = vec4(c, core) * vTone.a * uShown;
    return;
  }
  ink *= vTone.a * uShown;
  if (ink < 0.02) discard;
  outColor = vec4(min(tone * light, 1.0) * ink, ink);
}`;

export const shaders = [FRAGMENT, VERTEX];

// The breeze carries things along. Adding it up here keeps them from jumping when it changes
const drift = [0, 0];
export function now(state, { eye }, level, season, night) {
  const t = state.time, gust = 0.5 + 0.5 * Math.sin(t * 0.21) * Math.sin(t * 0.13 + 2), wind = [0.22 + 0.4 * gust, 0.12 * Math.sin(t * 0.09)];
  for (let i = 0; i < 2; i++) drift[i] += wind[i] * (state.step || 0);
  const share = level.name === "light" ? 0.4 : level.name === "medium" ? 0.7 : 1;
  const [spring, summer, autumn, winter] = season;
  const amounts = [[SNOW, winter], [LEAF, autumn], [PETAL, spring], [SEED, summer * (1 - night)], [FIREFLY, summer * night]];
  return amounts.filter(([, amount]) => amount > 0.03).map(([kind, amount]) => ({
    count: Math.round(COUNT[kind] * amount * share), uniforms: { uKind: [kind], uDrift: drift, uWind: wind },
  }));
}
