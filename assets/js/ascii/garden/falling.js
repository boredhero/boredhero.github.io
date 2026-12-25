// What drifts through the garden, all of it written in characters: snow in winter, blossom in spring, leaves in autumn. In summer,
// dandelion seeds by day and fireflies after dark.
import { FALLING_FRAGMENT, FALLING_VERTEX } from "../falling.js";
import { NOISE } from "../shaders.js";
import { LAMPS } from "./light.js";

const SNOW = 0, LEAF = 1, PETAL = 2, SEED = 3, FIREFLY = 4;
const COUNT = { [SNOW]: 5200, [LEAF]: 620, [PETAL]: 900, [SEED]: 110, [FIREFLY]: 900 };

// Snow by size, then a ramp from faint to full for leaves and one for petals, then odds and ends
const FLAKES = "·°+*", LEAFY = "»s∂§&8%@", PETALS = "‹»°∞§&8", STALK = "|";
export const LETTERS = FLAKES + LEAFY + PETALS + STALK;
const at = (row) => LETTERS.indexOf(row);

const VERTEX = `#version 300 es
precision highp float;
precision highp int;
${NOISE}
${LAMPS}
${FALLING_VERTEX}
uniform float uTime, uKind;
uniform vec4 uSky;
uniform vec2 uDrift, uWind; // how far the air has carried things, and how fast it moves now
uniform vec2 uCell;
flat out vec2 vMiddle; // on screen, in pixels
flat out vec4 vOnto; // from pixels to the leaf's own plane
flat out vec4 vTone; // color, and how solid
flat out vec4 vShape; // kind, species or how far it has turned, light on this side, size in pixels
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
    u = aside; v = above;
    tone = vec3(0.95, 0.96, 1.0); sort = t * 0.35 * (b.y - 0.5);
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
    size = leaf ? 0.085 + 0.05 * b.y : 0.036 + 0.014 * b.y;
    float flatAt = tumbles ? floor(tilt / 3.14159 + 0.5) * 3.14159 : 0.0;
    tilt = mix(tilt, flatAt + 0.7 * (b.z - 0.5), landed);
    u = vec3(-way.y, 0.0, way.x);
    v = vec3(way.x * cos(tilt), sin(tilt), way.y * cos(tilt));
    facing = dot(cross(u, v), normalize(uEye - at));
    solid = smoothstep(1.0, 0.85, c.y) * smoothstep(0.0, 0.8, age) * smoothstep(total, total - 1.5, age);
    sort = floor(b.x * 7.9) / 8.0;
    tone = leaf ? a.w < 0.25 ? vec3(0.86, 0.24, 0.13) : a.w < 0.5 ? vec3(0.98, 0.5, 0.14) : a.w < 0.78 ? vec3(1.0, 0.75, 0.24) : vec3(0.72, 0.45, 0.24)
      : mix(vec3(1.0, 0.55, 0.74), vec3(1.0, 0.78, 0.88), a.w);
    tone *= 0.88 + 0.24 * b.y;
  } else if (kind == ${SEED}) {
    float high = 3.4, t = uTime * 0.5 + a.x * 50.0; vec3 c = around(a.xy, uDrift * 1.2, 15.0);
    at = vec3(c.x + 0.3 * sin(t), 0.25 + high * (0.5 + 0.5 * sin(uTime * 0.05 * (0.6 + a.w) + a.z * 40.0)) + 0.1 * sin(t * 1.7), c.z + 0.3 * cos(t * 0.7));
    size = 0.034 + 0.012 * a.w; solid = 0.85 * smoothstep(1.0, 0.8, c.y);
    u = aside; v = above;
    tone = vec3(1.0, 0.98, 0.92);
  } else { // Photinus pyralis: a slow flash every five to seven seconds, rising at the end like a J
    float every = 5.2 + 1.8 * a.w, beat = uTime / every + a.z, no = floor(beat), t = fract(beat) * every;
    vec4 e = four(n * 7.0 + mod(no, 89.0) * 131.0 + 9001.0); // somewhere new each time, while it is dark
    vec3 c = around(e.xy, vec2(0), 24.0);
    float lit = smoothstep(0.0, 0.18, t) * smoothstep(0.95, 0.4, t), s = clamp(t / 0.95, 0.0, 1.0), yaw = e.w * 6.28318;
    if (lit < 0.01) return;
    at = vec3(c.x + cos(yaw) * 0.3 * s, 0.45 + 1.0 * e.z - 0.12 * sin(s * 3.14159) + 0.3 * s * s, c.z + sin(yaw) * 0.3 * s);
    size = 0.11; solid = lit * smoothstep(1.0, 0.8, c.y); u = aside; v = above;
    tone = vec3(0.86, 1.0, 0.34);
  }
  // Glass keeps it out: neither inside, nor on its way in through the wall when the wind slants it
  if (solid < 0.01 || sheltered(at)) return;
  if (kind < ${SEED}) { float up = max(2.3 - at.y, 0.0); if (sheltered(at - vec3(uWind.x, 0.0, uWind.y).xyz * up + vec3(0.0, up, 0.0))) return; }
  vec3 off = at - uEye; float deep = dot(off, ahead);
  if (deep < 0.35) return;
  solid *= smoothstep(0.35, 0.8, deep);
  // It is written in characters as large as the garden's own, except for snow close by
  float px = pixels(size, deep);
  vec2 cross_ = pixels(1.0, deep) * size * vec2(dot(u, aside), dot(u, above)), along = pixels(1.0, deep) * size * vec2(dot(v, aside), dot(v, above));
  float wide_ = length(cross_), det = cross_.x * along.y - cross_.y * along.x, thin = 0.5 * uCell.y;
  vec2 square = vec2(-cross_.y, cross_.x) / max(wide_, 1e-3); // seen edge on, it still takes a line of them
  if (abs(det) / max(wide_, 1e-3) < thin) { along += square * (det < 0.0 ? -1.0 : 1.0) * (thin - abs(det) / max(wide_, 1e-3)); det = cross_.x * along.y - cross_.y * along.x; }
  vOnto = vec4(along.y, -along.x, -cross_.y, cross_.x) / (abs(det) < 1e-3 ? 1e-3 : det);
  vec2 reach = kind == ${SNOW} ? vec2(max(px * 2.0, uCell.y * 0.8)) : kind == ${SEED} ? uCell * vec2(1.0, 1.5) : kind == ${FIREFLY} ? max(vec2(px), uCell * 1.5) : abs(cross_) + abs(along) + uCell;
  vMiddle = vec2(dot(off, aside), dot(off, above)) * uFocal * uScale / deep + uCenter;
  if (kind == ${SNOW}) solid *= mix(0.5, 1.0, smoothstep(0.1, 0.45, px / uCell.y));
  gl_Position = vec4((vMiddle + q * reach) / uCanvas * 2.0 - 1.0, 0.0, 1.0);
  vAway = length(at - uEye);
  vec3 glow = kind == ${FIREFLY} ? vec3(0) : lampGlow(at);
  vec3 sky = night * (kind == ${SNOW} ? vec3(0.74, 0.8, 1.0) : vec3(0.55, 0.56, 0.78)) + uSky.y * vec3(1.0) + (uSky.x + uSky.z) * vec3(0.92, 0.7, 0.72);
  if (kind != ${FIREFLY}) tone *= sky + glow * (0.25 + 0.95 * night);
  vTone = vec4(min(tone, 1.0), solid);
  vShape = vec4(uKind, sort, facing, px);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
${NOISE}
${FALLING_FRAGMENT}
uniform float uShown;
flat in vec2 vMiddle;
flat in vec4 vOnto, vTone, vShape;
flat in float vAway;
out vec4 outColor;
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
// How far inside a cherry petal: a rounded heart
float petalAt(vec2 q) {
  float t = q.y * 0.5 + 0.5;
  if (t < 0.0 || t > 1.0) return -1.0;
  return min(0.82 * sqrt(max(t * (1.12 - t) * 3.1, 0.0)) * (0.55 + 0.45 * t) - abs(q.x), 0.96 - 0.2 * smoothstep(0.3, 0.0, abs(q.x)) - q.y);
}
void main() {
  if (hidden(vAway)) discard;
  int kind = int(vShape.x + 0.5);
  vec2 d = gl_FragCoord.xy - vMiddle;
  vec3 tone = vTone.rgb;
  float solid = vTone.a * uShown, px = vShape.w;
  if (kind == ${SNOW}) { // one character, larger and fuller the nearer it is
    float height = max(px * 4.0, uCell.y * 1.6), a = px > 0.3 * uCell.y ? vShape.y : 0.0;
    int n = px < 0.24 * uCell.y ? 0 : px < 0.34 * uCell.y ? 1 : px < 0.46 * uCell.y ? 2 : 3;
    d = vec2(d.x * cos(a) + d.y * sin(a), d.y * cos(a) - d.x * sin(a)) / height;
    if (n == 3) d.y += 0.17; // an asterisk sits high on its line
    float ink = letter(n, d, height) * solid;
    if (ink < 0.03) discard;
    outColor = vec4(tone * ink, ink);
    return;
  }
  // The rest is laid out on a grid of its own, which moves along with it
  vec2 cell = floor(d / uCell + 0.5), mid = cell * uCell, in_ = (d - mid) / uCell.y;
  bool heart = cell == vec2(0);
  vec2 q = vec2(dot(vOnto.xy, mid), dot(vOnto.zw, mid)); // where on the leaf this character is
  float pick = hash(cell + floor(vTone.rg * 90.0)), level, fill = 0.0;
  int n;
  if (kind == ${LEAF}) {
    vec2 leaf = leafAt(q, vShape.y);
    bool stem = abs(q.x) * px < 0.5 * uCell.x && q.y < -0.4 && q.y > -1.0;
    if (leaf.x < 0.0 && !stem && !heart) discard;
    float vein = leaf.y < 0.06 ? 0.3 : 0.0;
    level = (vShape.z > 0.0 ? 0.86 : 0.66) * (0.72 + 0.34 * abs(vShape.z)) + vein + 0.2 * (pick - 0.5);
    n = ${at(LEAFY)} + int(clamp(level, 0.0, 0.99) * ${LEAFY.length}.0);
    fill = 0.3;
  } else if (kind == ${PETAL}) {
    if (petalAt(q) < 0.0 && !heart) discard;
    level = 0.62 + 0.3 * abs(vShape.z) + 0.24 * (pick - 0.5);
    n = ${at(PETALS)} + int(clamp(level, 0.0, 0.99) * ${PETALS.length}.0);
    tone *= mix(vec3(0.98, 0.66, 0.78), vec3(1.0), smoothstep(-0.9, 0.2, q.y));
    fill = 0.34;
  } else if (kind == ${SEED}) { // a tuft over its stalk
    if (cell.x != 0.0 || cell.y > 0.0 || cell.y < -1.0) discard;
    level = 0.9; n = heart ? 3 : ${at(STALK)};
    if (heart) in_.y += 0.12;
  } else { // a spark, with fainter ones around it
    float far = length(mid) / max(px, uCell.y * 1.2);
    if (far > 1.0) discard;
    level = heart ? 1.0 : 0.6 * (1.0 - far) * (0.6 + 0.4 * pick);
    n = heart ? 3 : far < 0.5 ? 2 : 0;
    if (heart) { in_.y += 0.12; tone = mix(tone, vec3(1.0, 1.0, 0.8), 0.6); }
  }
  float height = kind == ${FIREFLY} && heart ? 1.9 : 1.25, ink = letter(n, in_ / height, uCell.y * height), cover = max(ink, fill > 0.0 ? 0.8 : 0.0) * solid;
  if (kind == ${FIREFLY}) cover = ink * level * solid;
  if (cover < 0.02) discard;
  vec3 color = tone * (kind == ${FIREFLY} ? 1.0 : fill * level + ink * (0.45 + 0.6 * level));
  outColor = vec4(min(color, 1.0) * (fill > 0.0 ? solid : cover), cover);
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
