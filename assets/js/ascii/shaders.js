// GLSL shared by every scene, plus the pass that turns scene cells into text.

// Keep the opening pose. The meadow and trees advance at 90% speed in both passes.
export const START_TIME = 40;
export const WIND = `
uniform float uBlown; // how far a strong wind has hurried things along, in seconds
float windTime() {
  const float start = float(${START_TIME});
  return start + (uTime - start) * 0.9 + uBlown;
}`;

export const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

export const NOISE = `
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), u = fract(p);
  u = u * u * (3.0 - 2.0 * u);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x),
             mix(hash(i + vec2(0, 1)), hash(i + 1.0), u.x), u.y);
}`;

// Scene pass: one texel per character cell.
// A scene returns vec4(brightness, material, accent amount, stroke angle / PI).
export const SOLID = 1, STROKE = 2, WATER = 3, LIGHT = 4, SPARK = 5;

export const MATERIALS = `
const float SOLID = 1.0, STROKE = 2.0, WATER = 3.0, LIGHT = 4.0, SPARK = 5.0;
// Textures, each with its own characters. See GLYPHS.
const float BRICK = 6.0, SOIL = 7.0, WOOD = 8.0, GLASS = 9.0, PETAL = 10.0, BERRY = 11.0,
  SKIN = 12.0, SEED = 13.0, SNOW = 14.0, ROOF = 15.0, LEAFY = 16.0, VEIN = 17.0, FUR = 18.0,
  DAB = 19.0, // brush strokes, for the few plants whose leaves are painted
  EYE = 20.0; // each character is picked by its place in the row, see eyeChar()
const float FLOW = 21.0, FLOW_SKY = 22.0, FLOW_GRASS = 23.0; // strokes that travel. Their angle is a whole turn, so they know which way they are going
float eyeChar(int place) { return pow((float(place) + 0.5) / 12.0, 1.0 / 0.72); }`;

export const sceneShader = (body) => `#version 300 es
precision highp float;
uniform vec2 uCell, uCenter;
uniform float uScale, uTime, uScroll;
uniform sampler2D uPast, uPastDye; // the previous frame
uniform float uKeep; // how much of it to keep
uniform vec3 uEye, uTarget; // camera, for scenes that define a path
uniform vec4 uSky;       // dawn, day, dusk, night: weights that sum to 1
uniform vec3 uRipples[4]; // x, y, age in seconds (negative = unused)
layout(location = 0) out vec4 outCell;
layout(location = 1) out vec4 outDye;
layout(location = 2) out float outAway; // how far off, 1/40 more each step, so falling things know what hides them
float away = 1e4;
vec4 dye = vec4(0); // a scene may colour a cell itself: rgb, amount
${MATERIALS}
${NOISE}
float cellHeight() { return uCell.y / uScale; }
${body}
void main() {
  vec2 p = (gl_FragCoord.xy * uCell - uCenter) / uScale;
  float ring = 0.0;
  for (int i = 0; i < 4; i++) {
    vec3 r = uRipples[i];
    if (r.z < 0.0) continue;
    vec2 d = p - r.xy;
    float len = length(d) + 1e-4;
    // GLSL pow is undefined for negative inputs, even when squaring.
    float offset = (len - r.z * 0.75) * 9.0;
    float w = exp(-(offset * offset)) * exp(-r.z * 1.5);
    p += d / len * w * 0.07;
    ring += w;
  }
  vec4 c = scene(p);
  if (c.y > 0.5) c.x += ring * 0.3 * (0.3 + c.x);
  outDye = clamp(dye, 0.0, 1.0);
  float level = pow(clamp(c.x, 0.0, 1.0), 0.72);
  if (uKeep > 0.0) { // ease towards the new brightness, so small sways do not flicker
    ivec2 i = ivec2(gl_FragCoord.xy);
    vec4 past = texelFetch(uPast, i, 0), pastDye = texelFetch(uPastDye, i, 0);
    float same = abs(past.g - c.y / 32.0) < 0.01 ? uKeep : uKeep * 0.65;
    level = mix(level, past.r, same);
    outDye.rgb = mix(outDye.rgb, pastDye.rgb, same * step(0.01, outDye.a) * step(0.01, pastDye.a));
  }
  outAway = clamp((log2(max(away, 0.25)) + 2.0) / 9.0, 0.0, 1.0);
  outCell = vec4(level, c.y / 32.0, clamp(c.z, 0.0, 1.0), fract(c.w));
}`;

const FLOW = `${WIND}
// The sky shares these strokes, but keeps its own pace.
float flowTime(int kind) { return kind == 22 ? uTime : windTime(); }
bool flows(int mat) { return mat > 20 && mat < 24; }`;

// Share the motion equations between the cache, its coverage test and the direct path.
const MOTION = `vec2 z = vec2(n);
        float h1 = hash(z + 3.0), h2 = hash(z + 11.0), a = s.a * 6.28318 + (h1 - 0.5) * 0.35;
        float life = fract(time * 0.95 * (0.16 + 0.12 * h2) * (0.5 + 0.5 * uDream) + h1 * 7.0), shown = sin(life * 3.14159);
        vec2 way = vec2(cos(a), sin(a)), mid = (z + 0.5 + (vec2(h2, h1) - 0.5) * 0.9) * uCell + way * (life - 0.5) * uCell.y * (0.9 + 0.45 * uDream);
        float reach = uCell.y * (0.5 + 0.4 * h2) * (0.55 + 0.45 * shown)`;

const CACHED_MOTION = `vec4 geometry = uintBitsToFloat(texelFetch(uGeometry, n, 0));
        vec4 shape = uintBitsToFloat(texelFetch(uShape, n, 0));
        vec2 way = geometry.xy, mid = geometry.zw;
        float h1 = shape.x, h2 = shape.y, shown = shape.z, reach = shape.w`;

// One floating character per block. Both paths use the same anchor and motion.
const MARK_GRID = `
vec2 markBlock(bool big) { return uCell * (big ? vec2(9.0, 5.0) : vec2(4.0, 2.4)); }
float markSeed(bool big) { return big ? 200.0 : 71.0; }
float markFade(float life) { return smoothstep(0.0, 0.25, life) * smoothstep(1.0, 0.75, life); }
// Large blocks come first. Each layer has a one-block border for the 3 x 3 search.
int smallStart(int rows) { return (rows + 4) / 5 + 2; }`;

const MARK_POSITION = `float h1 = hash(z + seed), h2 = hash(z + seed + 12.0), h3 = hash(z + seed + 26.0);
  vec2 seat = (z + 0.5 + (vec2(h1, h2) - 0.5) * 0.8) * block;
  ivec2 n = ivec2(seat / uCell)`;

const MARK_MOTION = `float beat = flowTime(kind) * 0.95 * (big ? 0.07 + 0.05 * h2 : 0.1 + 0.08 * h2) * (0.5 + 0.5 * uDream) + h1 * 9.0;
  float life = fract(beat), shown = markFade(life);
  float a = s.a * 6.28318 + (h2 - 0.5) * 0.4;
  float size = uCell.y * (big ? 2.6 + 2.2 * h1 * h1 + 1.0 * s.r : 1.2 + 0.7 * h1 + 0.6 * s.r) * (0.75 + 0.25 * shown);
  vec2 way = vec2(cos(a), sin(a))`;

const DIRECT_MARK = `${MARK_POSITION};
          if (h3 < (big ? 0.3 : 0.45) || h3 < top) continue;
          if (any(lessThan(n, ivec2(0))) || any(greaterThan(n, last))) continue;
          vec4 s = cellAt(n);
          int kind = int(s.g * 32.0 + 0.5);
          if (!flows(kind)) continue;
          ${MARK_MOTION}`;

// A rotated square reaches at most size / sqrt(2) from its center. Round up,
// add half the full drift (life ranges from 0 to 1) and pad for rounding.
// This lets distant pixels skip the shape lookup before the exact test.
const CACHED_MARK = `ivec2 at = offset + ivec2(z);
          vec4 geometry = uintBitsToFloat(texelFetch(uGeometry, at, 0));
          float h3 = geometry.z;
          if (h3 == 0.0 || h3 < top) continue;
          vec2 seat = geometry.xy;
          float size = geometry.w;
          vec2 delta = abs(f - seat);
          float reach = size * 0.71 + uCell.y * (big ? 1.2 : 0.8) * abs(0.6 + 0.4 * uDream) + 0.025;
          if (max(delta.x, delta.y) > reach) continue;
          vec4 shape = uintBitsToFloat(texelFetch(uShape, at, 0));
          vec2 way = shape.xy;
          float beat = shape.z, h2 = shape.w, life = fract(beat), shown = markFade(life);
          ivec2 n = ivec2(seat / uCell);
          vec4 s = texelFetch(uNow, n, 0);
          int kind = int(s.g * 32.0 + 0.5)`;

// The last seven candidates use the low bits of outCover.y. Reserve the
// next two bits for the 3 × 3 neighborhood shared by all pixels of a cell.
const COVER_FLAGS = `
const uint LAST_ROW = 127u, HAS_FLOW = 128u, NEEDS_NEIGHBORS = 256u;`;

// One texel per stroke cell, plus a strip on the right for the two layers of
// floating characters. Store float bits exactly in the same integer targets.
export const STROKES = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uNow;
uniform vec2 uCell;
uniform float uTime, uDream, uPx;
layout(location = 0) out uvec4 outGeometry;
layout(location = 1) out uvec4 outShape;
layout(location = 2) out uvec2 outCover;
${NOISE}
${FLOW}
${COVER_FLAGS}
${MARK_GRID}
void mark(ivec2 pos, ivec2 grid) {
  outGeometry = outShape = uvec4(0);
  int split = smallStart(grid.y);
  bool big = pos.y < split;
  vec2 z = vec2(pos - ivec2(1, big ? 1 : split + 1));
  vec2 block = markBlock(big);
  float seed = markSeed(big);
  ${MARK_POSITION};
  if (h3 < (big ? 0.3 : 0.45)) return;
  if (any(lessThan(n, ivec2(0))) || any(greaterThanEqual(n, grid))) return;
  vec4 s = texelFetch(uNow, n, 0);
  int kind = int(s.g * 32.0 + 0.5);
  if (!flows(kind)) return;
  ${MARK_MOTION};
  if (shown < 0.05) return; // even a solid glyph would be below the ink cutoff
  outGeometry = floatBitsToUint(vec4(seat, h3, size));
  outShape = floatBitsToUint(vec4(way, beat, h2));
}

// Besides flow, only paint, ordinary strokes and the sky or snow showing
// through another material need the text pass to visit neighboring cells.
bool needsStrokes(ivec2 i, ivec2 grid, int here) {
  bool flowing = false, neighbors = false;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    ivec2 n = i + ivec2(x, y);
    if (any(lessThan(n, ivec2(0))) || any(greaterThanEqual(n, grid))) continue;
    int kind = int(texelFetch(uNow, n, 0).g * 32.0 + 0.5);
    if (kind == 2 || kind == 19 || (kind == 3 && here != 3) || (kind == 14 && here == 5)) neighbors = true;
    if (flows(kind)) flowing = true;
  }
  outCover.y = (neighbors ? NEEDS_NEIGHBORS : 0u) | (flowing ? HAS_FLOW : 0u);
  return flowing && here != 8; // the fence hides flowing strokes
}

// One bit per candidate in the 7 x 5 search, four rows in x and one in y.
// Recompute neighboring motion from scene cells: this pass is still writing
// the geometry and shape textures, so it cannot sample them.
void cover(ivec2 i, ivec2 grid) {
  vec2 center = (vec2(i) + 0.5) * uCell;
  vec2 halfSpan = 0.5 * (uCell - 1.0); // first to last pixel center
  for (int y = -2; y <= 2; y++) for (int x = -3; x <= 3; x++) {
    ivec2 n = i + ivec2(x, y);
    if (any(lessThan(n, ivec2(0))) || any(greaterThanEqual(n, grid))) continue;
    vec4 s = texelFetch(uNow, n, 0);
    int kind = int(s.g * 32.0 + 0.5);
    if (!flows(kind)) continue;
    float time = flowTime(kind);
    ${MOTION};

    // Project the cell onto both stroke axes. Allow for the full wave (0.16),
    // maximum half-width (0.07 + 0.05 * h2), soft edge and rounding.
    vec2 normal = vec2(-way.y, way.x), d = center - mid;
    float side = dot(abs(normal), halfSpan) + (0.231 + 0.05 * h2) * uCell.y + 0.51 * uPx;
    if (abs(dot(d, normal)) > side) continue;
    if (shown < 0.03 || abs(dot(d, way)) > dot(abs(way), halfSpan) + reach + 0.01) continue;
    int k = (y + 2) * 7 + x + 3;
    if (k < 28) outCover.x |= 1u << k;
    else outCover.y |= 1u << (k - 28);
  }
}
void main() {
  outCover = uvec2(0);
  ivec2 n = ivec2(gl_FragCoord.xy);
  ivec2 grid = textureSize(uNow, 0);
  if (n.x >= grid.x) {
    mark(n - ivec2(grid.x, 0), grid);
    return;
  }
  if (n.y >= grid.y) { outGeometry = outShape = uvec4(0); return; }
  vec4 s = texelFetch(uNow, n, 0);
  int kind = int(s.g * 32.0 + 0.5);
  if (needsStrokes(n, grid, kind)) cover(n, grid);
  if (!flows(kind)) {
    outGeometry = outShape = uvec4(0);
    return;
  }
  float time = flowTime(kind);
  ${MOTION};
  outGeometry = floatBitsToUint(vec4(way, mid));
  outShape = floatBitsToUint(vec4(h1, h2, shown, reach));
}`;

// Both paths sample the same ink in the same order. The cached path visits
// just the set bits. A single-bit integer converts exactly to a power of two,
// so its float exponent gives the bit index in GLSL ES 3.00.
function drawStrokes(cached) {
  const ink = `        vec4 s = cellAt(n);
        int kind = int(s.g * 32.0 + 0.5);
        if (!flows(kind)) continue;
        float time = flowTime(kind);
        ${cached ? CACHED_MOTION : MOTION}, t = dot(f - mid, way) / reach;
        if (abs(t) > 1.0) continue;
        float off = abs(dot(f - mid, vec2(-way.y, way.x)) - uCell.y * 0.16 * sin(t * 2.2 + h1 * 6.3 + time * 0.855)), thick = uCell.y * (0.07 + 0.05 * h2) * sqrt(1.0 - t * t);
        float ink = smoothstep(thick + 0.5 * uPx, thick - 0.4 * uPx, off) * shown;
        if (ink < 0.03) continue;
        vec4 own = dyeAt(n);
        own.rgb *= mix(vec3(0.88, 0.98, 1.16), vec3(1.14, 1.04, 0.86), h2); // broken colour, as in the painted leaves
        s.r = clamp(s.r * (0.95 + 0.45 * h1) + 0.06, 0.0, 1.0);
        color = max(color, ink * tint(s, uFlowLo, uFlowHi, own));`;
  if (!cached) return `      for (int y = -2; y <= 2; y++) for (int x = -3; x <= 3; x++) {
        ivec2 n = i + ivec2(x, y);
        if (any(lessThan(n, ivec2(0))) || any(greaterThan(n, last))) continue;
${ink}
      }`;
  return `      bits.y &= LAST_ROW;
      for (int group = 0; group < 2; group++) {
        uint remaining = bits[group];
        while (remaining != 0u) {
          uint low = remaining & (~remaining + 1u);
          int index = int(floatBitsToUint(float(low)) >> 23u) - 127;
          remaining &= remaining - 1u;
          ivec2 n = i + ivec2(index % 7 - 3, index / 7 - 2 + group * 4);
${ink}
        }
      }`;
}

// The soft light a character's own colours leave between its ink. The text pass does the same in place
export const FILL = `
vec3 fill(int mat, float level, vec4 own, float sun) {
  if (mat == 0) return vec3(0);
  bool flow = mat > 20;
  float share = mat == 2 ? 0.0 : flow ? 0.09 : mat == 19 ? 0.3 : mat == 20 ? 0.75 : mat == 3 ? 0.5 : mat == 4 || (mat > 9 && mat < 15) || mat == 18 ? 0.42 : mat > 15 ? 0.14 : 0.07;
  return min(own.rgb * own.a * level * (share + sun * (mat == 3 ? 0.0 : flow ? 0.06 : 0.26)), 1.0);
}`;

// Text pass: upright characters on the grid, loose strokes off it, soft glow beneath.
// shaped: some characters were chosen to fit what they draw, see shapes.js
const textShader = (cached, shaped) => `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uNow, uBefore, uAtlas, uDye, uDyeBefore, uMarks;
uniform vec2 uCell, uSize;
uniform float uPx, uMix, uTime, uMist, uHorizon, uSun, uDream;
uniform bool uRich;${cached ? "\nuniform highp usampler2D uGeometry, uShape, uCover;" : ""}${shaped ? "\nuniform sampler2D uMark, uMarkBefore, uShapes;" : ""}
uniform vec3 uBg, uSolidLo, uSolidHi, uFlowLo, uFlowHi, uAccent;
out vec4 outColor;
${NOISE}
const float STEPS = 12.0, MARKS = 20.0, MARK_SIZE = 40.0;
vec4 cellAt(ivec2 i) {
  if (uMix >= 1.0) return texelFetch(uNow, i, 0);
  float turn = hash(vec2(i) + 0.5) * 0.7 + 0.3 * noise(vec2(i) * 0.06);
  return turn < uMix * 1.02 ? texelFetch(uNow, i, 0) : texelFetch(uBefore, i, 0);
}
vec4 dyeAt(ivec2 i) {
  if (uMix >= 1.0) return texelFetch(uDye, i, 0);
  float turn = hash(vec2(i) + 0.5) * 0.7 + 0.3 * noise(vec2(i) * 0.06);
  return turn < uMix * 1.02 ? texelFetch(uDye, i, 0) : texelFetch(uDyeBefore, i, 0);
}
${shaped ? `vec4 markAt(ivec2 i) {
  if (uMix >= 1.0) return texelFetch(uMark, i, 0);
  float turn = hash(vec2(i) + 0.5) * 0.7 + 0.3 * noise(vec2(i) * 0.06);
  return turn < uMix * 1.02 ? texelFetch(uMark, i, 0) : texelFetch(uMarkBefore, i, 0);
}
${FILL}
` : ""}vec4 soft(vec2 uv, float lod) {
  vec4 now = textureLod(uNow, uv, lod);
  return uMix >= 1.0 ? now : mix(textureLod(uBefore, uv, lod), now, uMix);
}
vec3 tint(vec4 c, vec3 lo, vec3 hi, vec4 dye) {
  vec3 own = mix(mix(lo, hi, c.r), dye.rgb * (0.4 + 0.6 * c.r), dye.a);
  return mix(own, uAccent, c.b * (1.0 - 0.55 * dye.a)) * (0.45 + 0.55 * c.r);
}
${FLOW}${cached ? COVER_FLAGS : ""}
${MARK_GRID}
bool dabbed(int mat) { return mat == 19; } // painted, not lettered
void main() {
  vec2 f = gl_FragCoord.xy;
  vec2 grid = vec2(textureSize(uNow, 0));
  ivec2 last = textureSize(uNow, 0) - 1;
  ivec2 i = min(ivec2(f / uCell), last);
  vec4 c = cellAt(i);
  int mat = int(c.g * 32.0 + 0.5);
  vec2 uv = f / uCell / grid;
  vec4 far = soft(uv, 4.0);
  vec3 color = uAccent * far.b * far.r * 0.2 + mix(uSolidLo, uFlowLo, 0.5) * far.r * 0.14;
  if (uRich) {
    vec4 near = soft(uv, 2.4);
    color += uAccent * near.b * near.r * 0.24;
    vec2 m = vec2(uv.x * grid.x / grid.y, uv.y);
    float fog = noise(m * vec2(2.2, 7.0) + vec2(uTime * 0.035, 0.0)) * 0.65
              + noise(m * vec2(5.0, 14.0) - vec2(uTime * 0.05, 0.0)) * 0.35;
    float height = (uv.y - uHorizon) * 7.0;
    color += mix(uFlowLo, uSolidHi, 0.25) * fog * uMist * exp(-(height * height));
  }
  ${shaped ? `vec4 mark = markAt(i);
  bool fits = mark.a > 0.0;
  if (!fits) ` : ""}{ vec4 own = dyeAt(i); color += own.rgb * own.a * c.r * uSun * (mat == 3 ? 0.0 : flows(mat) ? 0.06 : 0.26); } // sunlight fills in between the characters
  float edge = uMix >= 1.0 ? 0.0
    : 1.0 - smoothstep(0.0, 0.22, abs(hash(vec2(i) + 0.5) * 0.7 + 0.3 * noise(vec2(i) * 0.06) - uMix));
  bool painted = uRich && dabbed(mat);
  bool flowing = flows(mat);
  if (!uRich && flowing) mat = 2;
  if (!uRich && dabbed(mat)) mat = 17; // the light level has letters only
  ${shaped ? `if (fits) {
    ivec2 q = ivec2(f - vec2(i) * uCell), size = ivec2(uCell);
    int n = edge > 0.1 ? int(hash(vec2(i) + floor(uTime * 9.0)) * float(textureSize(uShapes, 0).x / size.x)) : int(mark.a * 255.0 + 0.5) - 1;
    float ink = texelFetch(uShapes, ivec2(n * size.x + q.x, size.y - 1 - q.y), 0).r;
    vec4 own = dyeAt(i);
    color += mix(mark.rgb * mark.rgb, tint(c, uSolidLo, uSolidHi, own) + fill(mat, c.r, own, uSun), ink);
  }
  else ` : ""}if (painted) { vec4 own = dyeAt(i); color += own.rgb * own.a * c.r * 0.3; } // a wash of colour under the dabs
  else if (uRich && flowing) { vec4 own = dyeAt(i); color += own.rgb * own.a * c.r * 0.09; } // a thin underpainting: the strokes are the point
  else if (mat == 1 || mat > 2 || (mat == 2 && !uRich)) {
    int row = mat == 1 ? 0 : mat == 2 ? 4 : mat < 6 ? mat - 2 : mat == 20 ? 18 : mat - 1;
    float jitter = (hash(vec2(i)) - 0.5) * 0.12 * step(0.06, c.r) * (mat == 20 ? 0.0 : 1.0);
    float g = floor(clamp(c.r + jitter, 0.0, 0.999) * STEPS);
    if (edge > 0.1) g = floor(hash(vec2(i) + floor(uTime * 9.0)) * STEPS);
    vec2 q = f - vec2(i) * uCell;
    float ink = texelFetch(uAtlas, ivec2(g * uCell.x + q.x, float(row + 1) * uCell.y - 1.0 - floor(q.y)), 0).r;
    vec4 own = dyeAt(i);
    color += own.rgb * own.a * c.r * (mat == 20 ? 0.75 : mat == 3 ? 0.5 : mat == 4 || (mat > 9 && mat < 15) || mat == 18 ? 0.42 : mat > 15 ? 0.14 : 0.07); // coloured cells get a soft fill
    color += ink * (mat == 2 || mat == 3 ? tint(c, uFlowLo, uFlowHi, own) : tint(c, uSolidLo, uSolidHi, own));
  }
  if (uRich) {
    vec4 behind = vec4(0), dab = vec4(0); // the topmost dab of paint here
    float over = -1.0;${cached ? `
    uvec2 bits = texelFetch(uCover, i, 0).xy;
    flowing = (bits.y & HAS_FLOW) != 0u;
    if ((bits.y & NEEDS_NEIGHBORS) != 0u)` : ""}
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      ivec2 n = i + ivec2(x, y);
      if (any(lessThan(n, ivec2(0))) || any(greaterThan(n, last))) continue;
      vec4 s = cellAt(n);
      int by = int(s.g * 32.0 + 0.5);
      if (mat != 3 && by == 3 || mat == 5 && by == 14) { vec4 air = dyeAt(n); behind += vec4(air.rgb * air.a * s.r * (by == 3 ? 0.5 : 0.42 + 0.26 * uSun), air.a); } // sky, or snow behind a flake
      if (flows(by)) flowing = true;
      vec2 z = vec2(n);
      if (dabbed(by) && s.r > 0.05) { // broken colour, as the Impressionists laid it: no two dabs quite alike
        float h1 = hash(z + 3.0), h2 = hash(z + 11.0), h3 = hash(z + 23.0);
        if (h3 < over) continue;
        float a = (s.a + (h1 - 0.5) * 0.3) * 3.14159, reach = uCell.y * (0.5 + 0.34 * h2);
        vec2 way = vec2(cos(a), sin(a)), w = f - (z + 0.5 + (vec2(h2, h1) - 0.5) * 0.8) * uCell;
        float t = dot(w, way) / reach;
        if (abs(t) > 1.0) continue;
        float off = abs(dot(w, vec2(-way.y, way.x)) - uCell.y * 0.12 * sin(t * 2.8 + h1 * 6.3)), half_ = uCell.y * (0.13 + 0.07 * h2) * sqrt(1.0 - t * t);
        float ink = smoothstep(half_ + 0.5 * uPx, half_ - 0.5 * uPx, off);
        if (ink < 0.05) continue;
        vec4 own = dyeAt(n);
        vec3 leaning = mix(vec3(0.8, 0.94, 1.3), vec3(1.24, 1.08, 0.7), smoothstep(0.15, 0.85, h1 * 0.7 + 0.45 * s.r)); // cool in shade, warm in light
        if (h2 > 0.93) leaning *= vec3(1.25, 0.8, 1.2); // now and then a stray violet
        s.r = clamp(s.r * (0.8 + 0.42 * h3) + 0.05, 0.0, 1.0);
        own.rgb *= leaning;
        over = h3; dab = vec4(tint(s, uSolidLo, uSolidHi, own), ink);
        continue;
      }
      if (by != 2 || s.r < 0.05) continue;
      vec2 mid = (z + 0.5 + vec2(hash(z) - 0.5, hash(z + 9.0) - 0.5) * 0.9) * uCell;
      float a = (s.a + (hash(z + 5.0) - 0.5) * 0.14) * 3.14159;
      vec2 dir = vec2(cos(a), sin(a)), w = f - mid;
      float along = dot(w, dir), reach = uCell.y * (0.36 + 0.34 * hash(z + 2.0));
      float across = abs(dot(w, vec2(-dir.y, dir.x)) - along * along * 0.012 / uPx);
      float ink = smoothstep(0.95 * uPx, 0.25 * uPx, across) * smoothstep(reach, reach * 0.6, abs(along));
      if (ink > 0.01) color = max(color, ink * tint(s, uFlowLo, uFlowHi, dyeAt(n)));
    }
    color = mix(color, max(color * 0.35, dab.rgb), dab.a);
    if (flowing && mat != 8) { // nothing spills over the fence. Each stroke slides along the current, fades, and begins again
${drawStrokes(cached)}
      // Among the strokes, whole characters ride the current, turning as it turns: big ones, then small over them
      for (int layer = 0; layer < 2; layer++) {
        bool big = layer == 0;
        vec2 block = markBlock(big), home = floor(f / block);${cached ? `
        ivec2 offset = ivec2(last.x + 2, 1 + (big ? 0 : smallStart(last.y + 1)));` : ""}
        vec4 mark = vec4(0);
        float top = -1.0, seed = markSeed(big);
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 z = home + vec2(x, y);
          ${cached ? CACHED_MARK : DIRECT_MARK};
          vec2 d = (f - seat - way * (life - 0.5) * uCell.y * (big ? 2.4 : 1.6) * (0.6 + 0.4 * uDream)) / size;
          d = kind == 23 ? vec2(d.x * way.y - d.y * way.x, dot(d, way)) : vec2(dot(d, way), d.y * way.x - d.x * way.y); // grass stands along its current, the rest reads along it
          if (kind != 23 && way.x < 0.0) d = -d; // never upside down
          if (max(abs(d.x), abs(d.y)) > 0.5) continue;
          float pick_ = floor(hash(z + seed + floor(beat) * 7.0) * MARKS); // a new character each time round
          float ink = textureLod(uMarks, vec2((pick_ + d.x + 0.5) / MARKS, (float(kind - 21) + 0.5 - d.y) / 3.0), log2(max(MARK_SIZE / size, 1.0))).r * shown;
          if (ink < 0.05) continue;
          vec4 own = dyeAt(n);
          own.rgb *= mix(vec3(0.9, 1.02, 1.2), vec3(1.18, 1.06, 0.88), h2);
          s.r = clamp(s.r * (big ? 1.1 : 1.35) + (big ? 0.08 : 0.14), 0.0, 1.0);
          mark = vec4(tint(s, uFlowLo, uFlowHi, own), ink * (big ? 0.85 : 1.0));
          top = h3;
        }
        color = mix(color, max(color * 0.3, mark.rgb), min(mark.a * 1.2, 1.0));
      }
    }
    if (mat != 3 && behind.a > 0.0${shaped ? " && !fits" : ""}) color += behind.rgb / max(behind.a, 4.0) * (mat == 4 ? 0.3 : 1.0); // the sky shows through thin things
  }
  outColor = vec4(uBg + min(color, 1.0) * (1.0 - uBg * 0.5), 1.0);
}`;

export const TEXT = textShader(false);
export const CACHED_TEXT = textShader(true);
export const SHAPED_TEXT = textShader(false, true);
export const CACHED_SHAPED_TEXT = textShader(true, true);

// Large characters that ride the currents: a row each for trees, sky and grass
export const MARKS = ["&%§@8SQ{}G∂$∞↺↻∑╭╯ßæ", "~≈∞∫°oO*↺↻()╭╮╯╰+◊∂«", "/|(){}lJfjt!∫√╱╲╯╰Y¡"];
export const MARK_SIZE = 40;
// One row per upright material, darkest to brightest. Must all exist in the bundled font.
export const GLYPHS = [
  " .:;=+ixnXH#", // solid
  " .--~~==~-=~", // water
  " .:+oo0O08#@", // light
  "...++**+***+", // spark
  " .,'`/|/|/Y|", // strokes on the light quality level
  // Textures, ordered by how much ink each character really has in this font
  " -╍═=≈≠╪¤╬#H", // brick
  " ·˙∙:•;+¤%&@", // soil
  " ╌─~━═≈≠╪╫╬H", // wood
  " ´·:╱╲|░/╳◊X", // glass
  " ·‹^»«*∞¤%@W", // petals
  " ∙°coeöø8@OØ", // berries
  " ·:°coøO08@Q", // smooth skin
  " ·:•÷+×±¤#%@", // seeds and kernels
  " ·∙'•°+*¤%&@", // snow
  " _ˆ^╱╲v≈╳VWM", // roof
  " ·,‹»«s∂§&ß8", // leafy
  " ´╲╱/v√Yy¥%K", // leaf veins
  " -~=/szZ3S&8", // fur
  " .-_~()co0O@", // eyes: pupil, lids, the two sides of the iris, iris, highlight
];
