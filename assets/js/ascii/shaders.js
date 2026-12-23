// GLSL shared by every scene, plus the pass that turns scene cells into text.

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
float eyeChar(int place) { return pow((float(place) + 0.5) / 12.0, 1.0 / 0.72); }`;

export const sceneShader = (body) => `#version 300 es
precision highp float;
uniform vec2 uCell, uCenter, uPointer;
uniform float uScale, uTime, uScroll, uPointerOn;
uniform sampler2D uPast, uPastDye; // the previous frame
uniform float uKeep; // how much of it to keep
uniform vec3 uEye, uTarget; // camera, for scenes that define a path
uniform vec4 uSky;       // dawn, day, dusk, night: weights that sum to 1
uniform vec3 uRipples[4]; // x, y, age in seconds (negative = unused)
layout(location = 0) out vec4 outCell;
layout(location = 1) out vec4 outDye;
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
    float w = exp(-pow((len - r.z * 0.75) * 9.0, 2.0)) * exp(-r.z * 1.5);
    p += d / len * w * 0.07;
    ring += w;
  }
  vec4 c = scene(p);
#ifdef OWN_POINTER
  float lamp = 0.0; // the scene lights things from the pointer itself
#else
  float lamp = uPointerOn * exp(-dot(p - uPointer, p - uPointer) * 9.0);
#endif
  if (c.y > 0.5) {
    c.x += (lamp * 0.38 + ring * 0.3) * (0.3 + c.x);
    c.z = max(c.z, lamp * 0.75 * (c.y == LIGHT || c.y == SPARK ? 0.0 : 1.0));
  }
  outDye = clamp(dye, 0.0, 1.0);
  float level = pow(clamp(c.x, 0.0, 1.0), 0.72);
  if (uKeep > 0.0) { // ease towards the new brightness, so small sways do not flicker
    ivec2 i = ivec2(gl_FragCoord.xy);
    vec4 past = texelFetch(uPast, i, 0), pastDye = texelFetch(uPastDye, i, 0);
    float same = abs(past.g - c.y / 32.0) < 0.01 ? uKeep : uKeep * 0.65;
    level = mix(level, past.r, same);
    outDye.rgb = mix(outDye.rgb, pastDye.rgb, same * step(0.01, outDye.a) * step(0.01, pastDye.a));
  }
  outCell = vec4(level, c.y / 32.0, clamp(c.z, 0.0, 1.0), fract(c.w));
}`;

// Text pass: upright characters on the grid, loose strokes off it, soft glow beneath.
export const TEXT = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uNow, uBefore, uAtlas, uDye, uDyeBefore;
uniform vec2 uCell, uSize;
uniform float uPx, uMix, uTime, uMist, uHorizon, uSun;
uniform bool uRich;
uniform vec3 uBg, uSolidLo, uSolidHi, uFlowLo, uFlowHi, uAccent;
out vec4 outColor;
${NOISE}
const float STEPS = 12.0;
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
vec4 soft(vec2 uv, float lod) {
  vec4 now = textureLod(uNow, uv, lod);
  return uMix >= 1.0 ? now : mix(textureLod(uBefore, uv, lod), now, uMix);
}
vec3 tint(vec4 c, vec3 lo, vec3 hi, vec4 dye) {
  vec3 own = mix(mix(lo, hi, c.r), dye.rgb * (0.4 + 0.6 * c.r), dye.a);
  return mix(own, uAccent, c.b * (1.0 - 0.55 * dye.a)) * (0.45 + 0.55 * c.r);
}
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
    color += mix(uFlowLo, uSolidHi, 0.25) * fog * uMist * exp(-pow((uv.y - uHorizon) * 7.0, 2.0));
  }
  { vec4 own = dyeAt(i); color += own.rgb * own.a * c.r * uSun * (mat == 3 ? 0.0 : 0.26); } // sunlight fills in between the characters
  float edge = uMix >= 1.0 ? 0.0
    : 1.0 - smoothstep(0.0, 0.22, abs(hash(vec2(i) + 0.5) * 0.7 + 0.3 * noise(vec2(i) * 0.06) - uMix));
  bool painted = uRich && dabbed(mat);
  if (!uRich && dabbed(mat)) mat = 17; // the light level has letters only
  if (painted) { vec4 own = dyeAt(i); color += own.rgb * own.a * c.r * 0.3; } // a wash of colour under the dabs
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
    float over = -1.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      ivec2 n = i + ivec2(x, y);
      if (any(lessThan(n, ivec2(0))) || any(greaterThan(n, last))) continue;
      vec4 s = cellAt(n);
      int by = int(s.g * 32.0 + 0.5);
      if (mat != 3 && by == 3 || mat == 5 && by == 14) { vec4 air = dyeAt(n); behind += vec4(air.rgb * air.a * s.r * (by == 3 ? 0.5 : 0.42 + 0.26 * uSun), air.a); } // sky, or snow behind a flake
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
    if (mat != 3 && behind.a > 0.0) color += behind.rgb / max(behind.a, 4.0) * (mat == 4 ? 0.3 : 1.0); // the sky shows through thin things
  }
  outColor = vec4(uBg + min(color, 1.0) * (1.0 - uBg * 0.5), 1.0);
}`;

// One row per upright material, darkest to brightest. Must all exist in the bundled font.
export const GLYPHS = [
  " .:;=+ixnXH#", // solid
  " .--~~==~-=~", // water
  " .:+oo0O08#@", // light
  "...++**+***+", // spark
  " .,'`/|/|/Y|", // strokes on the light quality level
  // Textures, ordered by how much ink each character really has in this font
  " -_=][uEUHDB", // brick
  " .',:;~s&%@$", // soil
  " -!|iTlIF1HN", // wood
  " .':><|()\\/X", // glass
  " ^v*YwV&%@MW", // petals
  " coeaC698@gQ", // berries
  " :cuoCGO08@Q", // smooth skin
  " :;*xzZX#%8@", // seeds and kernels
  " .'\"+*xo#&%@", // snow
  " -,_^vuwVAMW", // roof
  " ,:;rsyk3S&8", // leafy
  " '\\/vYykX%KR", // leaf veins
  " -~=/szZ3S&8", // fur
  " .-_~()co0O@", // eyes: pupil, lids, the two sides of the iris, iris, highlight
];
