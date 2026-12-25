// Ray-traced light for the garden. Leaves become a coarse 3D map of how much light they stop.
// Rays from every point to the lamps nearby dim as they pass through it, then bounce once.
// The lamps never move, so this is traced once, into 3D textures the scene reads for each
// character. Only the lantern under the pointer is traced live.
import { BED, BEDS, FENCE, GLASS, PLANTS } from "./plan.js";

export const GRID = [112, 332, 16]; // across, along, up: cells of about 15 to 20 cm
const MIN = [-8.5, -14.6, 0], SIZE = [17, 66.4, 2.72];
const STEP = SIZE.map((s, i) => s / GRID[i]);
const THICKEST = 8; // light lost per metre, at the top of the map's range
const AIRY = new Set(["corn", "raspberry", "redraspberry", "goldraspberry", "blackberry", "dill"]);
const f = (v) => v.toFixed(3);
const list = (v) => v.map(f).join(", ");

// sizes: how grown each plant is, 0 to about 1.4
export function leaves(sizes) {
  const [width, depth, height] = GRID, layer = width * depth;
  const map = new Float32Array(layer * height);
  const [xs, zs, ys] = GRID.map((n, i) => Array.from({ length: n }, (_, j) => MIN[i] + (j + 0.5) * STEP[i]));
  const first = (v, i) => Math.max(0, Math.floor((v - MIN[i]) / STEP[i]));
  const last = (v, i) => Math.min(GRID[i] - 1, Math.ceil((v - MIN[i]) / STEP[i]));

  // A plant's shape depends only on height, and its falloff only on distance
  // from the stem. Calculate each factor once and combine them down the column.
  const column = new Float64Array(height);
  PLANTS.forEach(({ x, z, crop, name }, i) => {
    const size = sizes[i];
    if (size <= 0) return;
    const tall = crop.tall * size, wide = Math.max(0.16, crop.wide * size * 0.62), reach = wide * 1.6;
    const top = last(BED.height + tall + 0.1, 2), density = AIRY.has(name) ? 1.5 : 2.6;
    for (let y = 0; y <= top; y++) {
      const up = (ys[y] - BED.height) / tall;
      const shape = name === "sunflower" ? (up > 0.85 ? 1.6 : 0.5) : Math.sin(Math.min(1, up * 0.8 + 0.2) * Math.PI) * 0.6 + 0.5;
      column[y] = up < 0 || up > 1.12 ? 0 : density * shape;
    }
    const left = first(x - reach, 0), right = last(x + reach, 0), end = last(z + reach, 1);
    for (let row = first(z - reach, 1); row <= end; row++) for (let col = left; col <= right; col++) {
      const falloff = Math.exp((-2.2 * ((xs[col] - x) ** 2 + (zs[row] - z) ** 2)) / wide ** 2);
      const cell = row * width + col;
      for (let y = 0; y <= top; y++) map[cell + y * layer] += column[y] * falloff;
    }
  });
  for (const [x, z] of BEDS) {
    const left = first(x - BED.width, 0), right = last(x + BED.width, 0), end = last(z + BED.length, 1);
    for (let row = first(z - BED.length, 1); row <= end; row++) for (let col = left; col <= right; col++) {
      if (Math.abs(xs[col] - x) >= BED.width || Math.abs(zs[row] - z) >= BED.length) continue;
      for (let y = 0; y < height && ys[y] < BED.height; y++) map[row * width + col + y * layer] = THICKEST;
    }
  }
  const bytes = new Uint8Array(map.length);
  for (let i = 0; i < map.length; i++) bytes[i] = Math.min(255, (map[i] / THICKEST) * 255);
  return bytes;
}

const TRACE = `
uniform highp sampler3D uLeaves;
const vec3 MAP_MIN = vec3(${list(MIN)}), MAP_SIZE = vec3(${list(SIZE)});
const float GLASS_FROM = ${f(GLASS.from)}, GLASS_TO = ${f(GLASS.to)}, GLASS_HALF = ${f(GLASS.half)};
const float LAMP_GAP = 1.15, LAMPS_FROM = ${f(FENCE.from + 1)}, LAMPS_TO = 48.0;
bool indoors(vec3 q) { return q.z > GLASS_FROM && q.z < GLASS_TO && abs(q.x) < GLASS_HALF; }
// String lights over the path outside, grow lamps in the greenhouse. side: -1 or 1
bool growLamp(float z) { return z > GLASS_FROM - 0.4 && z < GLASS_TO + 0.4; }
vec3 lampAt(float z, float side) {
  return growLamp(z) ? vec3(side * 2.15, 2.22, z) : vec3(side * 1.05, 2.3 - 0.16 * abs(sin(z * 1.366)), z);
}
vec3 onMap(vec3 q) { return (q.xzy - MAP_MIN) / MAP_SIZE; }
float leaves(vec3 q) { return q.y > MAP_SIZE.z ? 0.0 : texture(uLeaves, onMap(q)).r * ${f(THICKEST)}; }
uniform float uHoliday; // see holidays.js
vec3 bulbColor(float z, float side) { // plain bulbs, or the colours of the day
  vec3 warm = vec3(1.0, 0.86, 0.66);
  int day = int(uHoliday + 0.5), n = int(mod(floor(z / LAMP_GAP / 3.0) + step(0.0, side) * 2.0, 4.0)); // three alike in a row, so their light makes a pool of colour
  if (day == 0 || growLamp(z)) return warm;
  if (day == 1) return side < 0.0 ? vec3(1.0, 0.52, 0.16) : vec3(0.7, 0.4, 1.0);
  if (day == 2) return n == 0 ? vec3(1.0, 0.3, 0.28) : n == 1 ? vec3(1.0, 0.8, 0.36) : n == 2 ? vec3(0.4, 0.95, 0.45) : vec3(0.42, 0.62, 1.0);
  if (day == 3) return n == 0 ? vec3(1.0, 0.66, 0.8) : n == 1 ? vec3(0.66, 0.95, 0.76) : n == 2 ? vec3(1.0, 0.92, 0.6) : vec3(0.76, 0.7, 1.0);
  if (day == 4) return n == 0 ? vec3(1.0, 0.32, 0.32) : n == 2 ? vec3(0.4, 0.55, 1.0) : vec3(1.0, 0.97, 0.94);
  if (day == 6) return n == 0 ? vec3(1.0, 0.45, 0.7) : n == 1 ? vec3(1.0, 0.8, 0.36) : n == 2 ? vec3(0.4, 0.8, 1.0) : vec3(0.7, 0.5, 1.0);
  return n % 2 == 0 ? vec3(1.0, 0.8, 0.36) : vec3(1.0, 0.96, 0.9);
}
// What a bulb casts. Coloured ones are deepened, or neighbours would blend back to white, at the same strength
vec3 lampLight(float z, float side) {
  vec3 warm = vec3(1.22, 0.96, 0.62), c = bulbColor(z, side), part = vec3(0.3, 0.5, 0.2);
  if (uHoliday < 0.5) return warm;
  c = pow(c, vec3(2.4));
  return c * dot(warm, part) / max(dot(c, part), 0.12) * 1.15;
}
// The share of light that gets from a to b through the leaves
float through(vec3 a, vec3 b, int steps) {
  vec3 d = (b - a) / float(steps);
  float sum = 0.0;
  for (int i = 0; i < steps; i++) sum += leaves(a + d * (float(i) + 0.5));
  return exp(-sum * length(d));
}`;

const BAKE = `#version 300 es
precision highp float;
precision highp int;
uniform float uLayer;
layout(location = 0) out vec4 result;
${TRACE}
vec3 here() { return (MAP_MIN + MAP_SIZE * vec3(gl_FragCoord.xy, uLayer + 0.5) / vec3(${list(GRID)})).xzy; }`;

// Both the baked lamps and the live lantern see the same glass and doorways.
const WALLS = `
float walls(vec3 a, vec3 b) { // the greenhouse: brick stops light, glass lets most of it through
  if (max(a.z, b.z) < GLASS_FROM || min(a.z, b.z) > GLASS_TO) return 1.0;
  float k = 1.0;
  vec3 v = b - a;
  for (int i = 0; i < 4; i++) {
    float t = i < 2 ? ((i == 0 ? -GLASS_HALF : GLASS_HALF) - a.x) / (v.x + 1e-5) : ((i == 2 ? GLASS_FROM : GLASS_TO) - a.z) / (v.z + 1e-5);
    if (t <= 0.0 || t >= 1.0) continue;
    vec3 q = a + v * t;
    if (i < 2 ? q.z < GLASS_FROM || q.z > GLASS_TO : abs(q.x) > GLASS_HALF) continue;
    if (i > 1 && abs(q.x) < 0.95 && q.y < 2.25) continue; // open doorway
    k *= 0.8 * smoothstep(0.4, 0.6, q.y);
  }
  return k;
}`;

// First pass: light straight from the lamps
const DIRECT = `${BAKE}
${WALLS}
void main() {
  vec3 q = here() + vec3(0, 0.05, 0), sum = vec3(0);
  float first = floor(q.z / LAMP_GAP) + 0.5, spill = indoors(q) ? 0.42 : 1.5; // stronger outside than it would really be
  for (int i = -6; i <= 6; i++) for (int j = 0; j < 2; j++) {
    float z = (first + float(i)) * LAMP_GAP;
    if (z < LAMPS_FROM || z > LAMPS_TO) continue;
    vec3 at = lampAt(z, j == 0 ? -1.0 : 1.0), v = at - q;
    float d2 = dot(v, v), w = (growLamp(z) ? spill : 0.17) / (1.0 + 1.1 * d2) * (1.0 - smoothstep(4.0, 7.2, sqrt(d2)));
    if (w < 0.0015) continue;
    sum += w * walls(q, at) * through(q, at, 12) * (growLamp(z) ? vec3(1.08, 0.98, 0.84) : lampLight(z, j == 0 ? -1.0 : 1.0));
  }
  result = vec4(sqrt(sum * 0.5), 1); // square root: finer steps in the dark
}`;

// Second pass: trace one bounce and sky visibility once. Keep the original
// blue fill for daytime and a lamp-only result for the moving moon at night.
const BOUNCE = `${BAKE}
uniform highp sampler3D uDirect;
layout(location = 1) out vec4 lampOnly;
vec3 direct(vec3 q) { vec3 l = texture(uDirect, onMap(q)).rgb; return l * l * 2.0; }
void main() {
  vec3 q = here(), sum = vec3(0);
  float open = 0.0, most = 0.0;
  for (int i = 0; i < 20; i++) {
    float y = 1.0 - (float(i) + 0.5) / 10.0, a = float(i) * 2.39996, r = sqrt(1.0 - y * y), left = 1.0;
    vec3 way = vec3(cos(a) * r, y, sin(a) * r);
    for (int s = 0; s < 7; s++) {
      vec3 p = q + way * (0.12 + 0.32 * float(s));
      if (p.y < 0.0) {
        p.y = 0.05;
        sum += left * direct(p) * (abs(p.x) < 1.0 || indoors(p) ? vec3(0.75, 0.3, 0.22) : vec3(0.26, 0.38, 0.2));
        left = 0.0;
        break;
      }
      float pass = exp(-leaves(p) * 0.32);
      sum += left * (1.0 - pass) * direct(p) * vec3(0.32, 0.62, 0.2);
      left *= pass;
    }
    if (y > 0.0) { open += left * y; most += y; }
  }
  vec3 lamps = direct(q) + sum * 0.08;
  vec3 fill = indoors(q) ? vec3(0) : vec3(0.05, 0.065, 0.12) * through(q, q + vec3(-1.9, 2.8, -1.3), 12);
  result = vec4(sqrt(clamp((lamps + fill) * 0.5, 0.0, 1.0)), open / most);
  lampOnly = vec4(sqrt(clamp(lamps * 0.5, 0.0, 1.0)), open / most);
}`;

// For the scene pass, which defines eye, FOCAL and dye
export const LIGHT_IN_SCENE = `
#define OWN_POINTER
${TRACE}
${WALLS}
uniform highp sampler3D uLight, uLampOnly;
uniform vec4 uPercy;
// Keep the light reaching this character for material shading, including occlusion.
struct LampLight { float baked; float lantern; vec3 direction; };
// q: the point seen, along rd. ahead: the direction under the pointer. halo: distance from the pointer, squared
void relight(vec3 q, vec3 rd, vec3 ahead, float halo, float fog, float sky, bool carded, bool ground, float moonlight, inout vec4 c, out LampLight lamps) {
  lamps = LampLight(0.0, 0.0, vec3(0, 1, 0));
  if (carded && (c.y == LIGHT || c.y == EYE)) return; // shines by itself, as cats' eyes do
  bool fur = c.y == FUR, petal = carded && c.y >= PETAL && c.y <= SEED;
  vec3 s = q - rd * 0.14; // just in front of the surface
  s.y = max(s.y, 0.0) + (ground ? 0.07 : 0.03);
  // Only twilight samples both volumes. Blend after decoding to linear light.
  vec3 uv = onMap(s);
  vec4 l = uNight == 1.0 ? texture(uLampOnly, uv) : texture(uLight, uv);
  l.rgb *= l.rgb * 2.0;
  bool inside = indoors(q);
  float lampPower = 0.0;
  if (uNight > 0.0) {
    vec3 night = l.rgb;
    if (uNight < 1.0) {
      night = texture(uLampOnly, uv).rgb;
      night *= night * 2.0;
    }
    lampPower = dot(night, vec3(0.3, 0.5, 0.2));
    l.rgb = mix(l.rgb, night, uNight);
    if (!inside) l.rgb += moonFill(l.a, lampPower, moonlight);
  }
  vec3 cat = uPercy.xyz + vec3(0, 0.23, 0);
  if (!carded) l *= 1.0 - 0.6 * (1.0 - smoothstep(0.1, 0.42, length((q - uPercy.xyz) * vec3(1, 2, 1)))); // Percy's shadow
  float lit = dot(l.rgb, vec3(0.3, 0.5, 0.2)), around = inside ? 0.5 : 0.66 * sky * mix(0.3, 1.0, l.a);
  lamps.baked = inside ? lit : mix(lit, lampPower, uNight);
  c.x *= (fur ? 0.72 * sky + 0.5 * lit : petal ? 1.15 * around + 0.8 * lit : around + 2.0 * lit) * mix(0.55, 1.0, fog);
  c.z = clamp(c.z + lit * (ground ? 0.3 : 0.16), 0.0, 0.7);
  vec3 hue = l.rgb / max(lit, 0.02);
  dye.rgb *= mix(vec3(1), hue, 0.7 * lit / (lit + 0.12));
  if (uHoliday > 0.5 && !inside) { // coloured bulbs also show on things of other colours
    float full = max(dye.r, max(dye.g, dye.b));
    dye.rgb = mix(dye.rgb, hue / max(hue.r, max(hue.g, hue.b)) * full, (fur ? 0.2 : petal ? 0.2 : ground ? 0.6 : 0.42) * lit / (lit + 0.1) * (0.35 + 0.65 * uSky.w));
  }
  dye.rgb = mix(dye.rgb, vec3(0.58, 0.5, 0.78), 0.7 * (1.0 - fog) * (1.0 - min(lit, 1.0)));
  // Use the baked sky visibility for dawn and dusk. Let nearby lamps keep their colour.
  float twilight = uSky.x + uSky.z;
  if (twilight > 0.0 && !inside) {
    float exposure = smoothstep(0.22, 0.96, l.a);
    vec3 tone = mix(uGlowShade, uGlowLit, exposure);
    tone /= max(dot(tone, vec3(0.3, 0.5, 0.2)), 0.1);
    float weight = twilight * (ground ? 0.66 : fur || petal ? 0.29 : 0.55) / (1.0 + 2.0 * lit);
    dye.rgb *= mix(vec3(1), tone, weight);
    c.x *= 1.0 + weight * (0.3 * exposure - 0.06);
  }
  if (uPointerOn < 0.01) return;
  // The pointer is a lantern, 2.6 m into the scene or just above the ground
  float near = uPointerOn * exp(-halo * 40.0);
  c.x += near * 0.3 * (0.3 + c.x);
  c.z = max(c.z, near * 0.6);
  vec3 at = eye + ahead * min(2.6, ahead.y < 0.0 ? (eye.y - 0.3) / -ahead.y : 9.0), v = at - s;
  float d2 = max(dot(v, v), 0.00001);
  if (d2 > 20.0) return;
  float w = uPointerOn / (1.0 + 0.8 * d2) * (1.0 - smoothstep(8.0, 20.0, d2)) * walls(s, at);
  if (w <= 0.0) return;
  w *= through(s, at, 10);
  if (!fur) { // Percy blocks it too
    float k = clamp(dot(cat - s, v) / d2, 0.0, 1.0);
    w *= 1.0 - 0.9 * (1.0 - smoothstep(0.16, 0.4, length((s + v * k - cat) * vec3(1, 0.8, 1))));
  }
  lamps.direction = v * inversesqrt(d2);
  float back = carded && (c.y == STROKE || c.y >= LEAFY) ? smoothstep(-0.1, 0.5, dot(lamps.direction, rd)) : 0.0; // shining through leaves
  w /= 1.0 + 0.7 * w; // so that nearby ground keeps its texture
  lamps.lantern = w;
  c.x += w * (1.2 + 0.7 * back) * (0.1 + c.x);
  c.z = max(c.z, w * (0.6 - 0.35 * back));
  dye.rgb = mix(dye.rgb, dye.rgb * vec3(1.15, 1.2, 0.55), back * w);
}`;

export const LIGHT_SHADERS = [DIRECT, BOUNCE];
export class Light {
  constructor(renderer, sizes, holiday) {
    const { gl } = renderer;
    this.gl = gl;
    this.leaves = this.volume(gl.R8);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, ...GRID, gl.RED, gl.UNSIGNED_BYTE, leaves(sizes));
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    const direct = this.volume(gl.RGBA8), fb = gl.createFramebuffer();
    this.light = this.volume(gl.RGBA8);
    this.lampOnly = this.volume(gl.RGBA8);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.viewport(0, 0, GRID[0], GRID[1]);
    for (const [source, from, to] of [[DIRECT, null, direct], [BOUNCE, direct, this.light]]) {
      const { p, at } = renderer.program(source);
      gl.useProgram(p);
      gl.uniform1f(at.uHoliday, holiday);
      this.use(at.uLeaves, 11, this.leaves);
      this.use(at.uDirect, 12, from);
      if (source === BOUNCE) gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      for (let y = 0; y < GRID[2]; y++) {
        gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, to, 0, y);
        if (source === BOUNCE) gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, this.lampOnly, 0, y);
        gl.uniform1f(at.uLayer, y);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    }
    gl.deleteFramebuffer(fb);
    gl.deleteTexture(direct);
  }
  volume(format) {
    const { gl } = this, t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE11);
    gl.bindTexture(gl.TEXTURE_3D, t);
    gl.texStorage3D(gl.TEXTURE_3D, 1, format, ...GRID);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, side, gl.CLAMP_TO_EDGE);
    for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, filter, gl.LINEAR);
    return t;
  }
  use(place, unit, texture) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_3D, texture);
    if (place) gl.uniform1i(place, unit);
  }
  drop() { for (const t of [this.leaves, this.light, this.lampOnly]) this.gl.deleteTexture(t); }
  bind({ at }) {
    this.use(at.uLeaves, 11, this.leaves);
    this.use(at.uLight, 12, this.light);
    this.use(at.uLampOnly, 5, this.lampOnly);
  }
}
