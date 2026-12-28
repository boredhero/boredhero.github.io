// The air in the greenhouse cools overnight. The morning sun clears the
// glass, but the panes stay damp in rain, fog and cold weather.
export function condensation({ sky, calm, time }, air, winter) {
  const [dawn, , dusk, night] = sky;
  const cool = dawn + 0.28 * dusk + 0.63 * night + 0.35 * winter;
  const damp = Math.max(air.fog, air.snow, 0.65 * air.rain + 0.45 * air.wet);
  return [Math.min(1, cool + damp), calm ? 0 : time];
}

export const CONDENSATION = /* glsl */ `
uniform vec2 uCondensation; // dampness, animation time
vec3 paneAt = vec3(0.0, 0.0, 1e4); // across, height and distance to the nearest vertical pane

void wetGlass(inout vec4 c) {
  vec2 p = paneAt.xy;
  float amount = uCondensation.x * (1.0 - smoothstep(1.45, 3.5, paneAt.z));
  // Six tracks per pane. The upper and lower panes drain separately.
  float lane = floor(p.x * 6.0), seed = hash(vec2(lane, 21.0));
  bool upper = p.y > 1.3;
  float bottom = upper ? 1.3 : 0.5, span = upper ? EAVES - 1.3 : 0.8;
  float lap = fract(uCondensation.y * (0.082 + 0.076 * seed) + hash(vec2(lane, upper ? 5.0 : 8.0)));
  float advance = lap - 0.034 * sin(lap * 25.13274); // hesitate before breaking free
  float head = bottom + (1.04 - 1.11 * advance) * span;
  float track = (lane + 0.32 + 0.36 * seed) / 6.0 + 0.018 * (noise(vec2(p.y * 15.0, lane)) - 0.5);
  vec2 d = vec2(p.x - track, p.y - head);

  // A bead waits in each quarter of the track. Count the quarters passed
  // to grow the drop. Only the bead in this quarter needs to be drawn.
  float band = floor((p.y - bottom) * 4.0 / span);
  float h = hash(vec2(lane + bottom, 41.0 + band));
  float bead = bottom + span * (band + 0.3 + 0.4 * h) * 0.25;
  float joined = smoothstep(-0.03, 0.0, bead - head);
  float waiting = (1.0 - joined) * smoothstep(0.0, 0.08, lap);
  float width = 0.019 + 0.0025 * (3.0 - band + joined);
  float swept = smoothstep(-0.015, 0.03, d.y) * (1.0 - smoothstep(0.13, 0.46, d.y));
  // Let the foot of the previous trail fade after the drop reaches the rail.
  float previous = p.y - bottom + span * (0.07 + 2.0 * lap);
  swept += 1.0 - smoothstep(0.13, 0.46, previous);
  float trail = swept * (1.0 - smoothstep(width * 0.45, width * 1.35, abs(d.x)));

  // A clear strip with a bright lip, fogging over again behind the drop.
  float grain = noise(p * 32.0);
  float fog = (0.24 + 0.36 * noise(p * 3.0) + 0.13 * grain + 0.26 * exp(-abs(p.y - 1.3) * 12.0)) * (1.0 - trail);
  float light = 1.0 - 0.49 * uSky.w;
  vec3 pale = vec3(0.63, 0.84, 0.92);
  dye = mix(dye, vec4(pale, 1.0), amount * fog);
  c.x = mix(c.x, (0.46 + 0.13 * grain) * light, amount * fog);
  if (trail > 0.1) {
    float rim = exp(-abs(abs(d.x) - width * 0.7) * 240.0) * swept * amount;
    c.x += rim * 0.38 * light;
    dye.rgb = mix(dye.rgb, pale, rim);
  }

  vec2 drop = d / (width * vec2(0.91, 1.52));
  drop.x *= 1.0 + 0.39 * drop.y;
  if (waiting > 0.01 && abs(d.x) < 0.025) {
    vec2 offset = vec2(d.x + (h - 0.5) * 0.021 * waiting, p.y - mix(bead, head, joined));
    vec2 feed = offset * vec2(1.0, 0.85 - 0.43 * joined) / (0.012 * waiting);
    if (dot(feed, feed) < dot(drop, drop)) drop = feed;
  }
  bool large = dot(drop, drop) < 1.0;
  if (!large) {
    // The fine spray stays put until the larger drop sweeps it away.
    vec2 grid = p * 20.0, key = floor(grid);
    float r = hash(key + 33.0);
    if (trail >= 0.24 || r <= 0.29) return;
    drop = (fract(grid) - 0.16 - 0.68 * vec2(hash(key), hash(key + 9.0))) / (0.13 * (0.32 + 0.94 * r * r));
    if (dot(drop, drop) >= 1.0) return;
  }

  vec2 glint = drop - vec2(-0.36, 0.35);
  float rim = smoothstep(0.40, 0.82, length(drop)) * (0.38 + 0.62 * smoothstep(0.1, 0.68, -drop.y));
  float shine = min(1.0, 1.2 * exp(-6.0 * dot(glint, glint)) + 0.96 * rim);
  vec3 deep = mix(dye.rgb, vec3(0.38, 0.83, 1.0), 0.6);
  dye = mix(dye, vec4(mix(deep, vec3(1.0, 0.99, 0.89), shine), 1.0), amount);
  c.x = mix(c.x, (0.14 + (large ? 0.84 : 0.55) * shine) * light, amount);
  if (amount > 0.20 + 0.36 * seed) c.yzw = vec3(shine > 0.68 ? SPARK : EYE, 0.0, 0.0); // the round glyphs
}`;
