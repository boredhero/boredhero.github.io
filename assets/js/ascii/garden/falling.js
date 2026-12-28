// What falls and drifts through the garden, all of it written in characters. The weather brings rain and snow, the season blossom
// in spring and leaves in autumn. In summer, dandelion seeds by day and fireflies after dark.
import { DRIP, DRIP_VERTEX, dripInk } from "./drips.js";
import { POLLINATOR } from "./pollinators.js";
import { flight, insect, uniforms as insectUniforms } from "./draw/pollinators.js";
import { FALLING_FRAGMENT, FALLING_VERTEX } from "../falling.js";
import { NOISE } from "../shaders.js";
import { LAMPS } from "./light.js";
import { air } from "./weather.js";
import { LOOSE, PETAL_PLACEMENT, PETAL_UNIFORM, loosePetals } from "./petals.js";

const SNOW = 0, LEAF = 1, PETAL = 2, SEED = 3, FIREFLY = 4, RAIN = 5, SPLASH = 6;
const COUNT = { [SNOW]: 5200, [LEAF]: 620, [PETAL]: 900, [SEED]: 110, [FIREFLY]: 900, [RAIN]: 4600, [SPLASH]: 700 };
const BLIZZARD = 9000; // flakes, when it snows as hard as it can

// Snow by size, then a ramp from faint to full for leaves and one for petals, then odds and ends
const FLAKES = "·°+*", LEAFY = "»s∂§&8%@", PETALS = "‹»°∞§&8", STALK = "|", SPLASHES = ".°o";
export const LETTERS = FLAKES + LEAFY + PETALS + STALK + SPLASHES;
const at = (row) => LETTERS.indexOf(row);
const PAST = 21, GAP = 0.5; // how often to note where the air had carried things, and how many notes to keep
const LAP = 900; // metres. Every square of air fits into a tenth of it a whole number of times, so nothing moves when drift starts over

const VERTEX = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
const float ROOM = 1.3; // from one character of a raindrop to the next, so that each can be told apart
${NOISE}
${LAMPS}
${FALLING_VERTEX}
${insectUniforms}
uniform float uTime, uKind, uFog, uAfterRain;
uniform vec4 uSky;
uniform float uMany, uFall, uFallen, uSince; // how many there are, how fast rain falls and how far it has, and the age of the last note
uniform vec2 uDrift, uWind; // how far the air has carried things, and how fast it moves now
uniform vec2 uPast[${PAST}]; // how far it has carried them since each note
${PETAL_UNIFORM}
uniform vec2 uCell;
flat out vec2 vMiddle; // on screen, in pixels
flat out vec4 vOnto; // from pixels to the leaf's own plane
flat out vec4 vTone; // color, and how solid
flat out vec4 vShape; // local detail (turn or species), light on this side, size in pixels
flat out float vAway;
vec4 four(float n) { // four random numbers for each
  vec4 p = fract(n * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  p += dot(p, p.wzxy + 33.33);
  return fract((p.xxyz + p.yzzw) * p.zywx);
}
float roofAt(float x) { return 4.0 - 1.65 * abs(x) / GLASS_HALF; }
bool sheltered(vec3 q) { return indoors(q) && q.y < roofAt(q.x); }
// Whether something at q came through the greenhouse. slope: metres sideways for each metre it falls. Follows its path back up.
// 0 just behind the glass, 1 further on, where the wind has closed in again
float past(vec3 q, vec2 slope) {
  vec3 d = vec3(-slope.x, 1.0, -slope.y) + 1e-4;
  vec2 low = (vec2(-GLASS_HALF, GLASS_FROM) - q.xz) / d.xz, high = (vec2(GLASS_HALF, GLASS_TO) - q.xz) / d.xz;
  vec2 into = min(low, high), out_ = max(low, high);
  float from = max(into.x, into.y), to = min(out_.x, out_.y);
  for (float k = -1.65; k < 2.0; k += 3.3) { // the two slopes of the roof
    float room = 4.0 - q.y - k * q.x / GLASS_HALF, climb = 1.0 + k * d.x / GLASS_HALF;
    if (climb > 0.0) to = min(to, room / climb); else from = max(from, room / climb);
  }
  if (to <= max(from, 0.0)) return 1.0;
  return smoothstep(0.35, 1.5, max(from, 0.0) * length(slope));
}
vec2 carried(float ago) { // how far the air has carried things in the last few seconds
  if (ago < uSince) return uPast[0] * ago / uSince;
  float k = min((ago - uSince) / ${GAP.toFixed(2)}, ${(PAST - 1.01).toFixed(2)}); int i = int(k);
  return mix(uPast[i], uPast[i + 1], fract(k));
}
// Each at its own pace, in tenths, see LAP
float pace(float n) { return 0.8 + 0.1 * floor(n * 4.99); }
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
  ${flight}
  ${DRIP_VERTEX}
  vec3 at, u, v, tone; // where it is, and which way it lies
  float solid = 1.0, size, facing = 1.0, sort = 0.0, falls = 1.0; // metres a second
  vec2 detail = vec2(0);
  float night = uSky.w;
  if (kind == ${LOOSE}) {
    ${PETAL_PLACEMENT}
    size *= 1.15; // room for a contour
    detail = dir; // keep the turn with the petal when a new burst changes its instance number
  } else if (kind == ${SNOW}) {
    bool far = gl_InstanceID % 12 > 4; // these fill the distance, falling in a larger square
    float wide = far ? 30.0 : 9.0, high = far ? 12.0 : 5.5, big = a.w * a.w * a.w;
    float fall = 0.75 + 0.5 * big + 0.25 * b.x, sway = 0.05 + 0.12 * b.y;
    vec3 c = around(a.xy, uDrift * pace(b.z), wide);
    falls = fall;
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
    vec2 blown = uDrift - carried(max(age - high / fall, 0.0));
    vec3 c = around(vec2(a.x, a.y), blown * pace(a.w), wide);
    falls = fall;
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
    detail = vec2(a.x * 64.0, floor(b.x * 7.9) / 8.0); // grain and species
    tone = leaf ? a.w < 0.25 ? vec3(0.86, 0.24, 0.13) : a.w < 0.5 ? vec3(0.98, 0.5, 0.14) : a.w < 0.78 ? vec3(1.0, 0.75, 0.24) : vec3(0.72, 0.45, 0.24)
      : mix(vec3(1.0, 0.55, 0.74), vec3(1.0, 0.78, 0.88), a.w);
    tone *= 0.88 + 0.24 * b.y;
  } else if (kind == ${SEED}) {
    float high = 3.4, t = uTime * 0.5 + a.x * 50.0; vec3 c = around(a.xy, uDrift * 1.2, 15.0);
    at = vec3(c.x + 0.3 * sin(t), 0.25 + high * (0.5 + 0.5 * sin(uTime * 0.05 * (0.6 + a.w) + a.z * 40.0)) + 0.1 * sin(t * 1.7), c.z + 0.3 * cos(t * 0.7));
    size = 0.034 + 0.012 * a.w; solid = 0.85 * smoothstep(1.0, 0.8, c.y);
    u = aside; v = above;
    tone = vec3(1.0, 0.98, 0.92);
  } else if (kind == ${RAIN}) {
    bool far = gl_InstanceID % 12 > 4;
    float wide = far ? 26.0 : 9.0, high = far ? 11.0 : 5.0, way = uFallen * (0.9 + 0.2 * b.x) / high + a.z, down = fract(way);
    vec4 e = four(n * 3.0 + mod(floor(way), 97.0) * 211.0 + 5.0); // another one each time
    vec3 c = around(e.xy, uDrift, wide);
    falls = uFall * (0.9 + 0.2 * b.x);
    at = vec3(c.x, high * (1.0 - down), c.z);
    size = 0.03; solid = (0.7 + 0.3 * b.y) * smoothstep(1.0, 0.8, c.y) * smoothstep(0.0, 0.12, down);
    u = aside; v = above;
    tone = vec3(0.7, 0.8, 0.97);
  } else if (kind == ${SPLASH}) { // a dot, a ring, then a wider one
    float every = 0.24 + 0.08 * a.w, beat = uTime / every + a.z, t = fract(beat);
    vec4 e = four(n * 5.0 + mod(floor(beat), 211.0) * 97.0 + 3.0);
    vec3 c = around(e.xy, vec2(0), 10.0);
    sort = floor(t * 3.0);
    at = vec3(c.x, 0.01 + 0.035 * sin(t * 3.14159), c.z);
    size = 0.022 + 0.026 * t; solid = (1.0 - 0.5 * t) * smoothstep(1.0, 0.8, c.y);
    falls = uFall; u = aside; v = above;
    tone = vec3(0.76, 0.85, 1.0);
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
  if (kind != ${LOOSE}) solid *= clamp((uMany - n) / (0.08 * uMany), 0.0, 1.0); // as there are more of them, each fades in
  // Glass keeps it out: neither inside, nor on its way out through the wall when the wind slants it
  if (solid < 0.01 || sheltered(at)) return;
  if (kind == ${LOOSE}) kind = ${PETAL}; // already here, not drifting in through the glass
  else if (kind < ${SEED} || kind > ${FIREFLY}) solid *= past(at, uWind / falls);
  vec3 off = at - uEye; float deep = dot(off, ahead);
  if (deep < 0.35 || solid < 0.01) return;
  solid *= smoothstep(0.35, 0.8, deep);
  vMiddle = vec2(dot(off, aside), dot(off, above)) * uFocal * uScale / deep + uCenter;
  vAway = length(off);
  solid *= exp(-vAway * (0.01 + 0.1 * uFog) * uFog); // it fades into the fog
  vec3 sky = night * (kind == ${SNOW} ? vec3(0.74, 0.8, 1.0) : kind >= ${RAIN} ? vec3(0.62, 0.72, 0.95) : vec3(0.55, 0.56, 0.78)) + uSky.y * vec3(1.0) + (uSky.x + uSky.z) * vec3(0.92, 0.7, 0.72);
  if (kind != ${FIREFLY}) tone *= sky + lampGlow(at) * (0.25 + 0.95 * night);
  tone = min(tone, 1.0);
  // How it moves on screen
  vec3 flight = vec3(uWind.x, -falls, uWind.y);
  vec2 move = (vec2(dot(flight, aside), dot(flight, above)) - vec2(dot(off, aside), dot(off, above)) * dot(flight, ahead) / deep) * uFocal * uScale / deep;
  float speed = max(length(move), 1e-3);
  vec2 way = move / speed;
  if (kind == ${SNOW}) { // one character, larger and fuller the nearer it is. In a strong wind it trails fainter ones
    float px = pixels(size, deep), tall = max(px * 4.0, uCell.y * 1.6), gap = tall * 0.8, tail = clamp((speed * 0.05 - gap) / gap, 0.0, 3.0);
    solid *= mix(0.5, 1.0, smoothstep(0.1, 0.45, px / uCell.y));
    vOnto = vec4(way, gap, tail);
    vTone = vec4(tone, solid); vShape = vec4(uKind, sort, 1.0, px);
    vec2 corner = q * tall * 0.5;
    if (q.y < 0.0) corner.y -= ceil(tail) * gap;
    gl_Position = vec4((vMiddle + vec2(-way.y, way.x) * corner.x + way * corner.y) / uCanvas * 2.0 - 1.0, 0.0, 1.0);
    return;
  }
  if (kind == ${RAIN}) { // a line of characters, longer the faster it goes
    float tall = clamp(pixels(0.13, deep), 1.3 * uCell.y, 2.8 * uCell.y), many = clamp(floor(speed * 0.034 / (tall * ROOM) + 0.5), 1.0, 4.0);
    vec2 reach = vec2(tall * 0.22, tall * many * ROOM * 0.5);
    solid *= mix(0.42, 0.78, smoothstep(9.0, 2.0, deep)) * mix(0.9, 1.0, smoothstep(2.0, 7.0, uFall));
    vOnto = vec4(way, tall, many);
    vTone = vec4(tone, solid); vShape = vec4(uKind, 0.0, 1.0, tall);
    gl_Position = vec4((vMiddle + vec2(-way.y, way.x) * q.x * reach.x + way * q.y * reach.y) / uCanvas * 2.0 - 1.0, 0.0, 1.0);
    return;
  }
  if (kind == ${SPLASH}) {
    float tall = max(pixels(size, deep) * 3.0, uCell.y * (1.1 + 0.35 * sort));
    vOnto = vec4(0); vTone = vec4(tone, solid); vShape = vec4(uKind, sort, 1.0, tall);
    gl_Position = vec4((vMiddle + q * tall * vec2(0.55, 0.5)) / uCanvas * 2.0 - 1.0, 0.0, 1.0);
    return;
  }
  // It is written in characters as large as the garden's own
  float px = pixels(size, deep);
  vec2 cross_ = pixels(1.0, deep) * size * vec2(dot(u, aside), dot(u, above)), along = pixels(1.0, deep) * size * vec2(dot(v, aside), dot(v, above));
  float wide_ = length(cross_), det = cross_.x * along.y - cross_.y * along.x, thin = 0.5 * uCell.y;
  vec2 square = vec2(-cross_.y, cross_.x) / max(wide_, 1e-3); // seen edge on, it still takes a line of them
  if (abs(det) / max(wide_, 1e-3) < thin) { along += square * (det < 0.0 ? -1.0 : 1.0) * (thin - abs(det) / max(wide_, 1e-3)); det = cross_.x * along.y - cross_.y * along.x; }
  vOnto = vec4(along.y, -along.x, -cross_.y, cross_.x) / (abs(det) < 1e-3 ? 1e-3 : det);
  vec2 reach = kind == ${SEED} ? uCell * vec2(1.0, 1.5) : kind == ${FIREFLY} ? max(vec2(px), uCell * 1.5) : abs(cross_) + abs(along) + uCell;
  gl_Position = vec4((vMiddle + q * reach) / uCanvas * 2.0 - 1.0, 0.0, 1.0);
  vTone = vec4(tone, solid);
  vShape = vec4(detail, facing, px);
}`;

const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
const float ROOM = 1.3; // from one character of a raindrop to the next, so that each can be told apart
${NOISE}
${FALLING_FRAGMENT}
uniform float uShown, uKind; // use the batch kind here, before loose petals share spring lighting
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
// Width grows from the base, then splits into two lobes at the tip.
// Return distance inside the edge, distance from the central vein and half-width.
vec3 shedAt(vec2 q, vec2 turn) {
  float t = q.y * 0.5 + 0.5, x = q.x - 0.2 * turn.y * (q.y * q.y - 0.3);
  float wave = dot(turn, vec2(sin(t * 11.0), cos(t * 11.0)));
  float wide = mix(0.26, 0.78 + 0.2 * turn.x * turn.y, smoothstep(0.0, 0.65, t))
             * sqrt(min((1.0 - t) * 7.0, 1.0)) * (1.0 + 0.07 * wave);
  float tip = 1.0 - (0.2 + 0.16 * turn.x) * (1.0 - smoothstep(0.0, 0.3, abs(x - 0.16 * turn.y)));
  return vec3(min(wide - abs(x), tip - q.y), x, max(wide, 0.05));
}
// Undo the projection of the leaf plane, then turn a stroke along the vein.
vec2 alongVein(vec2 d, vec2 run) {
  vec2 up = run.x * vec2(vOnto.w, -vOnto.z) + run.y * vec2(-vOnto.y, vOnto.x);
  up /= max(length(up), 1e-5);
  return vec2(d.x * up.y - d.y * up.x, dot(d, up));
}
void main() {
  if (hidden(vAway)) discard;
  int kind = int(uKind + 0.5);
  vec2 d = gl_FragCoord.xy - vMiddle;
  ${insect(at)}
  vec3 tone = vTone.rgb;
  float solid = vTone.a * uShown, px = vShape.w;
  ${dripInk(at)}
  if (kind == ${RAIN}) { // one after another, fainter towards the tail
    float along = dot(d, vOnto.xy) / (px * ROOM) + 0.5 * vOnto.w;
    float ink = letter(${at(STALK)}, vec2(dot(d, vec2(-vOnto.y, vOnto.x)) / px, (0.5 - fract(along)) * ROOM), px) * solid * mix(0.45, 1.0, (floor(along) + 1.0) / vOnto.w);
    if (ink < 0.02) discard;
    outColor = vec4(tone * ink, ink);
    return;
  }
  if (kind == ${SPLASH}) {
    int n = int(vShape.y + 0.5);
    float ink = letter(n == 0 ? ${at(SPLASHES)} : n == 1 ? 1 : ${at("o")}, vec2(d.x / 1.3, d.y - (n == 0 ? 0.25 * px : 0.0)) / px, px) * solid;
    if (ink < 0.02) discard;
    outColor = vec4(tone * ink, ink);
    return;
  }
  if (kind == ${SNOW}) {
    float back = clamp(floor(0.5 - dot(d, vOnto.xy) / vOnto.z), 0.0, ceil(vOnto.w)); // which character of the trail
    d += vOnto.xy * vOnto.z * back;
    float height = max(px * 4.0, uCell.y * 1.6), a = px > 0.3 * uCell.y ? vShape.y : 0.0;
    int n = px < 0.24 * uCell.y ? 0 : px < 0.34 * uCell.y ? 1 : px < 0.46 * uCell.y ? 2 : 3;
    d = vec2(d.x * cos(a) + d.y * sin(a), d.y * cos(a) - d.x * sin(a)) / height;
    if (back > 0.0) n = n - int(back) == 2 ? 2 : 0;
    if (n == 3) d.y += 0.17; // an asterisk sits high on its line
    float ink = letter(n, d, height) * solid * min(vOnto.w - back + 1.0, 1.0) * (1.0 - 0.2 * back);
    if (ink < 0.03) discard;
    outColor = vec4(tone * ink, ink);
    return;
  }
  // The rest is laid out on a grid of its own, which moves along with it
  vec2 cell = floor(d / uCell + 0.5), mid = cell * uCell, in_ = (d - mid) / uCell.y;
  bool heart = cell == vec2(0);
  vec2 q = vec2(dot(vOnto.xy, mid), dot(vOnto.zw, mid)); // where on the leaf this character is
  if (kind == ${LOOSE}) {
    float cover = 0.94 * solid;
    if (cover < 0.02 || abs(q.y) > 1.0) discard;
    float side = vShape.z, col = uCell.x / max(px, 1.0);
    vec3 petal = shedAt(q, vShape.xy);
    if (petal.x < -0.2 * col && !heart) discard;
    float s = petal.y / petal.z, lit = max(tone.r, max(tone.g, tone.b)), top = smoothstep(-0.2, 0.2, side);
    float sheen = 1.0 - smoothstep(0.0, 0.6, abs(q.y - 0.8 * side + 0.35 * petal.y));
    float shade = clamp(0.34 + 0.14 * top + 0.2 * abs(side) + 0.3 * petal.y * vShape.y + 0.3 * sheen, 0.0, 1.0);
    bool rim = petal.x < 0.8 * col;
    bool vein = !rim && px > 1.2 * uCell.y && abs(fract(s / 0.6 + 0.5) - 0.5) * 0.6 * petal.z < 0.3 * col;
    // Saturated at the base, pale at the tip and underneath. Bound the gleam by local light.
    vec3 deep = tone * tone / max(lit, 1e-3);
    tone = mix(mix(deep, tone, smoothstep(-1.0, -0.1, q.y)), vec3(lit), 0.36 * smoothstep(-0.1, 1.0, q.y) + 0.18 * (1.0 - top));
    vec3 back = tone * (0.42 + 0.4 * shade) * (rim ? 0.82 : 1.0), mark = mix(tone, vec3(lit), 0.22 + 0.5 * sheen) * (0.7 + 0.45 * shade);
    int n = ${at(PETALS) + 2} + int(shade * ${PETALS.length - 2}.0 * 0.99);
    if (vein) { // a stroke along the petal, spreading towards the tip
      n = ${at(STALK)}; in_ = alongVein(in_, vec2(0.35 * s, 1.0));
      mark = deep * (0.3 + 0.2 * shade);
    } else if (rim && abs(mid.x) > 0.6 * abs(mid.y) && !heart) { // the sides, bracketed: the same character, mirrored on the right
      n = ${at(PETALS)};
      if (mid.x > 0.0) in_.x = -in_.x;
    }
    float ink = letter(n, in_ / 1.25, uCell.y * 1.25);
    outColor = vec4(min(mix(back, mark, ink), lit) * cover, cover);
    return;
  }
  // Keep the grain attached to a leaf as it passes under a lamp.
  float pick = hash(cell + (kind == ${LEAF} ? vec2(vShape.x) : floor(vTone.rg * 90.0))), level, fill = 0.0;
  int n;
  if (kind == ${LEAF}) {
    vec2 leaf = leafAt(q, vShape.y);
    bool rib = abs(q.x) * px < 0.5 * uCell.x, stem = rib && q.y < -0.4 && q.y > -1.0;
    if (leaf.x < 0.0 && !stem && !heart) discard;
    // One stroke for the rib. Only larger leaves have room for side veins.
    bool maple = vShape.y < 0.375, drawn = px > uCell.y, bare = drawn && stem && leaf.x < 0.0;
    // Stagger the side strokes so the veins appear a few cells at a time.
    float threshold = (2.2 + 0.35 * (pick - 0.5)) * uCell.y;
    bool vein = drawn && leaf.x >= 0.0 && (rib || (px > threshold && leaf.y * px < (maple ? 0.45 : 0.3) * uCell.x));
    float sheen = 1.0 - smoothstep(0.0, 0.5, abs(q.y - 0.8 * vShape.z + 0.3 * q.x));
    level = mix(0.66, 0.86, smoothstep(-0.2, 0.2, vShape.z)) * (0.72 + 0.34 * abs(vShape.z));
    level += (vein || leaf.y < 0.06 ? 0.3 : 0.0) + 0.2 * (pick - 0.5);
    level += 0.14 * sheen - 0.18 * (1.0 - smoothstep(0.0, 0.14, leaf.x));
    n = ${at(LEAFY)} + int(clamp(level, 0.0, 0.99) * ${LEAFY.length}.0);
    tone *= mix(vec3(0.86, 0.66, 0.6), vec3(1.0), smoothstep(0.0, 0.2, leaf.x)); // the edge turns first
    if (vein || bare) { // strokes along the veins: up the middle, out into a maple's lobes, or slanting to either side
      n = ${at(STALK)};
      vec2 run = rib ? vec2(0.0, 1.0) : maple ? q + vec2(0.0, 0.42) : vec2(sign(q.x), 0.33);
      in_ = alongVein(in_, run);
      if (vein) tone = mix(tone, max(tone.r, max(tone.g, tone.b)) * vec3(1.0, 0.88, 0.55), 0.4);
    }
    fill = bare ? 0.0 : 0.3; // nothing behind the stem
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

// Where the air had carried things, every GAP seconds, latest first. A leaf that has landed stays where the air left it
let notes = null, since = 0, fallen = 0;
function follow(step, fall) {
  const { breeze, drift } = air;
  notes ??= Array.from({ length: PAST }, (_, k) => drift.map((v, i) => v - breeze[i] * GAP * k));
  since += step;
  if (since > GAP * PAST) notes = null, since = 0; // away for a while
  while (since >= GAP) {
    since -= GAP;
    notes.unshift(drift.map((v, i) => v - breeze[i] * since));
    notes.pop();
  }
  fallen += fall * step;
}
const clamp = (v) => Math.max(0, Math.min(1, v));
const rises = (from, to, v) => { const t = clamp((v - from) / (to - from)); return t * t * (3 - 2 * t); };
export function now(state, view, level, season, night) {
  const { rain, snow, wind, breeze, drift } = air, fall = 2 + 6 * rises(0.05, 0.75, rain);
  follow(state.step || 0, fall);
  const share = level.name === "light" ? 0.4 : level.name === "medium" ? 0.7 : 1;
  const [spring, summer, autumn] = season, dry = 1 - clamp(rain * 2.5);
  const amounts = [
    [SNOW, snow < 0.4 ? (snow / 0.4) ** 1.5 : 1 + ((snow - 0.4) / 0.6) * (BLIZZARD / COUNT[SNOW] - 1)],
    [LEAF, autumn * (1 + rises(0.2, 0.9, wind))], [PETAL, spring * (1 - 0.7 * clamp(rain * 1.5))],
    [SEED, summer * (1 - night) * dry], [FIREFLY, summer * night * dry * (1 - rises(0.4, 0.65, wind))],
    [SPLASH, rain ** 0.7], [RAIN, rain ** 0.55],
  ];
  const uniforms = { uDrift: drift.map((v) => v % LAP), uWind: breeze, uFall: [fall], uFallen: [fallen], uFog: [air.fog], uSince: [Math.max(since, 1e-3)] };
  const arrays = { uPast: notes.flatMap((note) => note.map((v, i) => drift[i] - v)) };
  const batches = amounts.filter(([, amount]) => amount > 0.01).map(([kind, amount]) => {
    const many = COUNT[kind] * amount * share;
    return { count: Math.ceil(many), uniforms: { ...uniforms, uKind: [kind], uMany: [many] }, arrays: kind === LEAF || kind === PETAL ? arrays : undefined };
  });
  if (state.drips?.length) batches.push({
    count: state.drips.length / 4, uniforms: { uKind: [DRIP], uAfterRain: [air.afterRain] }, arrays: { uLoose: state.drips },
  });
  if (state.flights?.length) batches.push({
    count: state.flights.length / 6, uniforms: { uKind: [POLLINATOR] }, arrays: { uFlights: state.flights },
  });
  const petals = loosePetals(state);
  if (petals) batches.push({ ...petals, uniforms: { uKind: [LOOSE], uFog: uniforms.uFog } });
  return batches;
}
