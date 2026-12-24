// The meadow between the fence and the trees: rolling layers of tall grass and wildflowers, one behind
// the other, all moving in one slow current. Rays are tested against each layer, nearest first.
import { FENCE } from "../plan.js";
import LUPIN from "./lupin.js";

const f = (v) => v.toFixed(2);
export default `${LUPIN}
const int LAYERS = 12;
// A turning surface over the meadow. Strokes follow its contours, so the grass streams and whirls
float eddy(vec2 at) {
  float t = drift_ * (0.05 + 0.045 * uDream);
  return noise(at * vec2(0.42, 1.5) + vec2(-t, t * 0.4)) + 0.5 * noise(at * vec2(1.1, 2.9) + vec2(-t * 1.6, 9.0 - t * 0.5)) + 0.12 * sin(at.x * 0.9 - t * 6.0 + at.y * 2.0);
}
vec3 wildflower(float kind) { // drifts of one kind run into the next
  vec3 summer = kind < 0.2 ? vec3(1.0, 0.3, 0.24) : kind < 0.38 ? vec3(0.36, 0.5, 1.0) : kind < 0.56 ? vec3(1.0, 0.98, 0.92) : kind < 0.72 ? vec3(1.0, 0.82, 0.24) : kind < 0.88 ? vec3(0.76, 0.44, 1.0) : vec3(1.0, 0.56, 0.78);
  vec3 spring = kind < 0.35 ? vec3(1.0, 0.92, 0.5) : kind < 0.65 ? vec3(0.72, 0.62, 1.0) : vec3(1.0, 0.78, 0.88);
  vec3 autumn = kind < 0.4 ? vec3(0.8, 0.5, 0.95) : kind < 0.7 ? vec3(1.0, 0.62, 0.24) : vec3(0.96, 0.86, 0.66);
  return seasonal(spring, summer, autumn, vec3(0.92, 0.94, 1.0));
}
// far: how far away something already stands, or the ground this side of the meadow. Returns the distance to the meadow, or 0
float meadow(vec3 rd, float cell, float far, inout vec4 c) {
  float gust = 0.5 + 0.35 * uDream, tall = seasonal(vec3(0.72), vec3(1.0), vec3(0.95), vec3(0.42)).x, light = 0.68 + 0.37 * uSky.y + 0.12 * (uSky.x + uSky.z);
  float out_ = 0.22;
  for (int i = 0; i < LAYERS; i++) {
    float k = float(i);
    vec2 lo = vec2(-${f(FENCE.half)}, ${f(FENCE.from)}) - out_, hi = vec2(${f(FENCE.half)}, ${f(FENCE.to)}) + out_;
    vec2 leave = (mix(lo, hi, step(0.0, rd.xz)) - eye.xz) / rd.xz;
    bool side = leave.x < leave.y;
    float t = min(leave.x, leave.y);
    if (t > far) return 0.0;
    vec3 q = eye + rd * t;
    float gone = out_;
    out_ = out_ * 1.42 + 0.28;
    if (t <= 0.0) continue; // on the doorstep, the nearest layers are behind you
    if (q.z > ${f(FENCE.to)} && q.z < 57.0 && abs(q.x) < 4.6 || q.y > 1.5) continue; // the cottage and its doorstep
    float along = (side ? q.z + 40.0 * sign(rd.x) : q.x + 90.0 * sign(rd.z)) + k * 17.3, pad = cell * t, clock = drift_ * (0.55 + 0.2 * uDream);
    // Long swells pass through it, and bend it over as they go
    float swell = sin(along * 0.55 - clock * 1.3 + k * 0.7) + 0.5 * sin(along * 1.35 - clock * 2.1 + k * 1.9);
    float h = tall * (0.3 + 0.62 * noise(vec2(along * 0.33, k * 5.1)) + 0.1 * noise(vec2(along * 1.7, k)) + 0.05 * gust * swell);
    float up = clamp(q.y / h, 0.0, 1.3), bent = along - 0.2 * gust * swell * up * up;
    // Wildflowers stand a little above the grass
    if (i < 10 && uSeason.w < 0.6 && q.y > h * 0.3 && q.y < h + (uSeason.y > 0.5 ? 1.0 : 0.42)) {
      float gap = max(0.21, pad * 4.0), g = floor(along / gap);
      for (int j = -1; j <= 1; j++) {
        float n = g + float(j), s = hash(vec2(n, k * 3.0 + 1.0)), patch_ = noise(vec2(n * gap * 0.22, k * 2.3 + 4.0));
        if (s > 0.12 + 1.25 * patch_ * patch_ + 0.25 * patch_) continue;
        float kind = fract(noise(vec2(n * gap * 0.13 + 7.0, k * 1.1)) * 1.7 + 0.18 * s), r = max(0.05 + 0.055 * hash(vec2(n, k + 40.0)), pad * 1.3), stand = 0.62 + 0.56 * hash(vec2(n, k + 21.0));
        float near_ = smoothstep(1.6, 3.0, r / pad); // far off, a flower is only a character or two: too small for petals, or to sway
        if (kind > 0.72 && kind < 0.88 && uSeason.y > 0.5) {
          float wide = 0.19 + 0.07 * hash(vec2(n, k + 40.0)), steady = smoothstep(0.9, 0.3, pad / wide), rise = q.y / (h + 0.5), foot = h * (0.5 + 0.3 * hash(vec2(n, k + 21.0))), ink, a;
          float x = along - 0.08 * gust * swell * rise * rise * steady - (n + 0.5 + 0.5 * (hash(vec2(n, k + 9.0)) - 0.5)) * gap;
          vec3 rgb;
          bool flip = side ? rd.x > 0.0 : rd.z < 0.0; // which way along runs on screen
          if (!lupin(vec2(flip ? -x : x, q.y - foot) / wide, vec2(1.1, 2.0) * pad / wide, 3.3 + 1.1 * hash(vec2(n, k + 33.0)), s * 97.0 + k, noise(vec2(n * gap * 0.5 + 31.0, k * 1.3)), rgb, ink, a)) continue;
          paint(rgb, 1.0);
          c = vec4(ink * (0.4 + 0.6 * light), pad / wide > 0.19 ? PETAL : DAB, 0.12 * uSky.w, fract(a / 3.14159 + 1.0));
          return t;
        }
        if (q.y > h + 0.42) continue;
        vec2 d = vec2(along - 0.2 * gust * swell * stand * stand * near_ - (n + 0.5 + 0.5 * (hash(vec2(n, k + 9.0)) - 0.5)) * gap, q.y - h * stand - 0.05);
        d.y /= 0.82;
        float len = length(d) / r, a = atan(d.y, d.x + 1e-5);
        if (len > 0.8 + 0.2 * cos(a * 5.0 + s * 9.0)) continue;
        float heart = smoothstep(0.42, 0.26, len) * smoothstep(0.7, 1.6, r / pad);
        paint(mix(wildflower(kind) * (0.82 + 0.3 * s), vec3(1.0, 0.8, 0.26), heart), 1.0);
        if (near_ < 0.5) { c = vec4((0.6 + 0.2 * s) * (0.4 + 0.6 * light), PETAL, 0.12 * uSky.w, 0.0); return t; }
        c = vec4((0.72 + 0.3 * (1.0 - len) + 0.08 * swell) * (0.4 + 0.6 * light), DAB, 0.22 * uSky.w, fract(a / 3.14159 + 1.0));
        return t;
      }
    }
    float ragged = 0.2 * (noise(vec2(bent * 15.0, k * 7.0)) - 0.35) * smoothstep(0.2, 0.05, pad);
    if (q.y > h * (1.0 + ragged)) continue;
    // Grass. Below ground means the ray came down between two layers: it sees the foot of this one
    float y = max(q.y, 0.0) + k * 1.9, e = 0.05, here = eddy(vec2(bent, y));
    vec2 run = vec2(eddy(vec2(bent, y + e)) - here, here - eddy(vec2(bent + e, y))) / e;
    vec2 blade = vec2(-0.55 * gust * swell * up, 1.0); // it grows upwards, and the current takes over
    run = mix(blade, normalize(run + 1e-4) * 1.25, clamp(0.4 * uDream * (0.5 + 0.5 * smoothstep(0.0, 5.0, gone)), 0.0, 0.95));
    run = mix(run, vec2(1.0, 0.12), 0.65 * uSeason.w); // snow lies in drifts
    float band = 0.5 + 0.5 * sin(here * 15.0 - drift_ * (0.6 + 0.35 * uDream) + k * 0.8), tip = smoothstep(0.35, 1.0, up);
    // Spring is fresh, summer deep with golden heads, autumn ripe and russet, winter snow
    float sort = noise(vec2(along * 0.24 + 3.0, k * 1.7)); // different grasses grow in drifts
    vec3 deep = seasonal(vec3(0.16, 0.5, 0.26), vec3(0.05, 0.32, 0.26), mix(vec3(0.42, 0.14, 0.14), vec3(0.44, 0.26, 0.08), sort), mix(vec3(0.34, 0.44, 0.86), vec3(0.6, 0.64, 0.86), uSky.w));
    vec3 body = seasonal(mix(vec3(0.38, 0.86, 0.34), vec3(0.58, 0.92, 0.42), sort), mix(vec3(0.14, 0.58, 0.34), vec3(0.34, 0.68, 0.24), sort), mix(vec3(0.86, 0.36, 0.14), vec3(0.96, 0.62, 0.18), sort), vec3(0.72, 0.82, 1.0));
    vec3 lit = seasonal(vec3(0.84, 1.0, 0.5), mix(vec3(0.56, 0.9, 0.44), vec3(0.98, 0.9, 0.4), sort), mix(vec3(1.0, 0.66, 0.3), vec3(1.0, 0.9, 0.5), sort), vec3(1.0));
    float light_ = clamp(0.55 * band + 0.6 * tip - 0.1, 0.0, 1.0);
    vec3 grass = light_ < 0.5 ? mix(deep, body, light_ * 2.0) : mix(body, lit, light_ * 2.0 - 1.0);
    grass = mix(grass, grass * vec3(0.62, 0.82, 1.3), 0.55 * uSky.w * (1.0 - 0.8 * uSeason.w)); // moonlit, though snow stays white against the sky
    // Fireflies, on summer nights
    if (uSky.w * (uSeason.y + 0.6 * uSeason.x) > 0.3 && i > 0) {
      vec2 at = vec2(along * 1.1 + 0.4 * sin(drift_ * 0.3 + k), q.y * 2.2 - drift_ * 0.05), g = floor(at);
      float s = hash(g + k * 9.0), lit = smoothstep(0.55, 1.0, sin(drift_ * (0.8 + s) + s * 60.0));
      if (s > 0.62 && lit > 0.05 && length((fract(at) - 0.3 - 0.4 * vec2(hash(g + 3.0), hash(g + 5.0))) / vec2(1.1, 2.2)) < max(0.022, pad * 0.9)) {
        paint(vec3(1.0, 0.94, 0.5), 1.0);
        c = vec4(lit, LIGHT, 0.9 * lit, 0.0);
        return t;
      }
    }
    float fog = exp(-max(t - 9.0, 0.0) * 0.022);
    paint(mix(mix(vec3(0.5, 0.5, 0.8), grass, 0.5), grass, fog), 0.95);
    bool left = side ? rd.x > 0.0 : rd.z < 0.0; // which way along runs on screen
    c = vec4((0.16 + (0.3 + 0.22 * uSky.w) * uSeason.w + 0.3 * tip + 0.12 * swell * tip + (0.2 + 0.15 * uDream) * band * band) * light * mix(0.7, 1.0, fog), FLOW_GRASS, 0.0, atan(run.y, left ? -run.x : run.x) / 6.28318 + 1.0);
    return t;
  }
  return 0.0;
}`;
