// A slow tunnel of liquid light: rippling walls, filaments that follow the
// current, contour bands and drifting droplets around a dark, calm core.
export default {
  id: "plasma",
  name: "Plasma",
  colors: { flowLo: "#56357a", flowHi: "#c79bff", accent: "#e3b8ff" },
  horizon: 0,
  mist: 0.1,
  uniforms: ({ pointer, pointerOn }) => ({ uPointer: pointer, uPointerOn: [pointerOn] }),
  body: /* glsl */ `
uniform vec2 uPointer;
uniform float uPointerOn;
const float TURN = 6.2831853;
// Smooth 3D noise. The third axis repeats every 64 units, so the endless flow never loses precision.
float liquid(vec3 p) {
  vec3 i = floor(p), u = fract(p);
  u = u * u * (3.0 - 2.0 * u);
  vec2 k = mod(vec2(i.z, i.z + 1.0), 64.0) * 7.31;
  vec2 a = i.xy + k.x, b = i.xy + k.y;
  vec4 lo = vec4(hash(a), hash(a + vec2(1, 0)), hash(a + vec2(0, 1)), hash(a + 1.0));
  vec4 hi = vec4(hash(b), hash(b + vec2(1, 0)), hash(b + vec2(0, 1)), hash(b + 1.0));
  vec4 m = mix(lo, hi, u.z);
  return mix(mix(m.x, m.y, u.x), mix(m.z, m.w, u.x), u.y);
}
vec2 lean;
float roll;
// The tunnel bends more with depth, and its far end leans towards the pointer.
vec2 middle(float z) {
  float far = z * z / (z + 5.0);
  return far * 0.2 * vec2(sin(uTime * 0.06 + z * 0.24), cos(uTime * 0.05 + z * 0.2)) + z * 0.09 * lean;
}
// Distance from the wall. Whole-number waves around the circle, so there is no seam.
float wall(vec3 q) {
  q.xy -= middle(q.z);
  float a = atan(q.y, q.x + 1e-5) + roll, s = q.z + uTime * 0.1;
  float r = 1.12 + 0.03 * sin(uTime * 0.3)
    + 0.15 * sin(a * 3.0 + s * 1.05 + 0.9 * sin(s * 0.55 - uTime * 0.07))
    + 0.07 * sin(a * 5.0 - s * 1.9 + uTime * 0.11);
  return r - length(q.xy);
}
vec4 scene(vec2 p) {
  roll = uScroll * TURN;
  lean = clamp(uPointer, -1.2, 1.2) * uPointerOn;
  vec3 ro = vec3(0.26 * sin(roll), 0.26 * cos(roll) - 0.26, 0.0);
  vec3 rd = normalize(vec3(p, 1.05));
  float t = 0.05;
  for (int i = 0; i < 30; i++) {
    float d = wall(ro + rd * t);
    if (d < 0.004 || t > 13.0) break;
    t += max(d, 0.004) * 0.78;
  }
  vec3 q = ro + rd * t;
  vec2 e = vec2(0.03, 0.0);
  float here = wall(q);
  vec3 n = normalize(vec3(wall(q + e.xyy) - here, wall(q + e.yxy) - here, wall(q + e.yyx) - here) + 1e-5);
  float a = atan(q.y - middle(q.z).y, q.x - middle(q.z).x + 1e-5) + roll;

  // Two layers of warped liquid on the wall, sampled around a circle
  vec2 ring = vec2(cos(a), sin(a));
  float s = q.z + uTime * 0.1;
  vec3 at = vec3(ring * 1.7 + 9.0, s * 0.8);
  float w1 = liquid(at + vec3(0.0, 0.0, uTime * 0.018));
  float w2 = liquid(at.yxz * 1.3 + vec3(4.0, 7.0, 11.0));
  float f = liquid(at * vec3(1.5, 1.5, 1.2) + vec3(w1, w2, w1 - w2) * 2.1);
  float body = w1 * 0.55 + f * 0.45;

  // Filaments run along level lines of the liquid, so strokes take their direction from it
  float lines = f * 7.5 + w2 * 3.0;
  vec2 slope = vec2(dFdx(lines) / uCell.x, dFdy(lines) / uCell.y);
  float along = atan(slope.x, -slope.y + 1e-6) / 3.14159;
  float dense = length(slope) * uCell.y; // level lines crossed per character
  float strand = abs(fract(lines) - 0.5) * 2.0;

  // Light gathers in the throat: dimmer beside us, brightest a little way in, then a dark core
  float depth = (0.5 + 0.8 * smoothstep(1.0, 2.3, t)) * exp(-max(t - 2.6, 0.0) * 0.26) * (1.0 - smoothstep(6.0, 9.5, t));
  // Swells travelling down the tunnel give it hoops to recede along
  float hoop = s * 0.62 + (w1 - 0.5) * 0.75 + sin(a * 2.0 + s * 0.4) * 0.1;
  float swell = 0.5 + 0.5 * cos((fract(hoop) - 0.5) * TURN); // brightest mid-hoop
  float crest_ = smoothstep(0.7, 1.0, swell);
  float ply = abs(fract(hoop * 9.0 + f * 2.5) - 0.5) * 2.0; // each hoop is several thin layers
  float edge = smoothstep(0.45, 0.85, ply);
  depth *= 0.38 + 0.8 * smoothstep(0.1, 0.8, swell);
  vec3 lamp = normalize(vec3(0.45, 0.65, -0.45));
  float lit = 0.35 + 0.65 * max(dot(n, lamp), 0.0);
  float shine = pow(max(dot(reflect(rd, n), lamp), 0.0), 9.0);
  float mood = 0.94 + 0.1 * uSky.z + 0.06 * uSky.w;
  float warm = 0.06 + 0.3 * uSky.z + 0.16 * uSky.x;

  if (depth < 0.02) return vec4(0);

  // Droplets riding on the wall, a few characters wide at any distance
  vec2 grid = vec2(a / TURN * 18.0, s * 2.2);
  vec2 id = vec2(mod(floor(grid.x), 18.0), mod(floor(grid.y), 97.0));
  if (hash(id + 2.0) > 0.8 && t < 5.0) {
    vec2 d = (fract(grid) - 0.35 - 0.3 * vec2(hash(id + 5.0), hash(id + 8.0))) * vec2(0.39, 0.45);
    float size = (0.016 + 0.02 * hash(id + 11.0)) * min(t, 2.6), len = length(d) / size;
    if (len < 1.0) return vec4((1.0 - 0.55 * len * len) * exp(-max(t - 2.0, 0.0) * 0.4), LIGHT, 0.7, 0.0);
  }

  float pool = smoothstep(0.4, 0.62, body);
  float line = smoothstep(0.62, 0.95, strand);
  if (line > 0.0 && dense < 0.42 && t < 5.5) {
    float l = (0.2 + 0.8 * line) * (0.85 + 0.5 * pool) * (0.6 + 0.75 * lit) + shine * 0.35;
    return vec4(min(l * depth * mood, 0.95), STROKE, shine * 0.5 + warm * line + crest_ * 0.3, along);
  }
  // Raised liquid: terraces of upright characters
  if (pool > 0.3 || crest_ > 0.12) {
    float bands = body * 15.0, crest = fract(bands);
    float rim = smoothstep(0.55, 0.95, crest) * smoothstep(1.0, 0.95, crest);
    float l = (0.07 + 0.34 * pool * smoothstep(0.45, 0.72, body) + 0.4 * rim * pool + crest_ * (0.1 + 0.62 * edge)) * (0.45 + 0.8 * lit) + shine * 0.45;
    return vec4(min(l * depth * mood, 0.9), SOLID, warm + shine * 0.5 + crest_ * edge * 0.6, 0.0);
  }
  return vec4((0.08 + 0.16 * strand) * (0.5 + 0.7 * lit) * depth * mood, WATER, 0.0, 0.0);
}`,
};
