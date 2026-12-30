// A kitchen garden at night. Scrolling walks the path between the beds and through
// a lit greenhouse. The plants, their produce and the seasons come from ../garden/.
import { WIND } from "../shaders.js";
import { CARDS_IN_SCENE } from "../cards.js";
import art from "../garden/draw/cards.js";
import MEADOW from "../garden/draw/meadow.js";
import { fenceBirds } from "../garden/birds.js";
import { autumnFox } from "../garden/fox.js";
import COTTAGE from "../garden/cottage.js";
import { HEAVENS, heavens, nightWeight } from "../heavens.js";
import { BED, BEDS, FENCE, GATE, WALK } from "../garden/plan.js";
import { LIGHT_IN_SCENE, LIGHT_SHADERS, Light } from "../garden/light.js";
import { cloudTrack } from "../garden/clouds.js";
import { directSun, SUNLIGHT, SunShadows } from "../garden/sun.js";
import { meteor, METEORS } from "../garden/meteors.js";
import { moonBeam, MOONLIGHT } from "../garden/moon.js";
import { SoilContacts } from "../garden/soil.js";
import { prepareFoliage } from "../garden/foliage.js";
import * as falling from "../garden/falling.js";
import { condensation, CONDENSATION } from "../garden/condensation.js";
import { CONTACT_LIGHTING } from "../garden/contact.js";
import { MATERIAL_LIGHTING } from "../garden/materials.js";
import { AIR, AIRLIGHT, REFLECTIONS, STORM, airUniforms, stormLight } from "../garden/storm.js";
import { TRACKS } from "../garden/tracks.js";
import { pack, POWDER } from "../garden/snow.js";
import * as weather from "../garden/weather.js";
import { SUNBEAMS } from "../garden/percy.js";
import { FOCAL, camera, cards, choose, date as currentDate, press, seasons, setDate, sizes, startRoam, today, uniforms, walk } from "../garden/play.js";

// Every row has the same columns. Both shadow distances increase with either
// axis gap, so the nearest column and row give the nearest bed for both.
function nearestCenter(axis, component) {
  const centers = new Set(BEDS.map((bed) => bed[axis]));
  return [...centers].map((c) => `abs(p.${component} - (${c.toFixed(2)}))`)
    .reduce((a, b) => `min(${a}, ${b})`);
}

const points = list => list.map(([x, z]) => `vec2(${x.toFixed(2)}, ${z.toFixed(2)})`).join(", ");
const cloudShadow = cloudTrack();

export default {
  id: "garden",
  name: "Percy's Garden",
  strokes: true,
  colors: { flowLo: "#3f5239", flowHi: "#a8cf87", accent: "#ffcf9e" },
  camera,
  mist: 0.13,
  uniforms(state, view) {
    const date = currentDate();
    // Enter the new date at its own weather. Changes within a day still ease.
    const reset = pack.select(date, state.date);
    const air = weather.update({ step: reset ? 0 : state.step, date, hour: state.hour, calm: state.calm,
      time: state.time, day: state.sky[1], reset });
    pack.update(state, air);
    const { lunar, ...sky } = heavens(state.hour, {
      date: state.date,
      span: Math.min(0.5, state.halfWidth * 0.42), low: -0.03, high: state.halfWidth > 1.4 ? 0.305 : 0.29, size: 0.09,
    });
    sky.uCloudShadow = cloudShadow(state, air);
    const night = nightWeight(state.hour);
    const garden = uniforms(state, view);
    return {
      uPack: [pack.depth],
      ...airUniforms(air, view), ...stormLight(air, directSun(state.hour), moonBeam(lunar, night)), uNight: [night],
      uMeteor: meteor(date, state.time, night, air, state.calm),
      uExtras: ["mirror", "glow", "sway"].map((name) => Number(Boolean(state.extras?.[name]))),
      uCondensation: condensation(state, air, garden.uSeason[3]),
      uDream: [state.dream ?? 2], ...garden, ...sky,
    };
  },
  cards: { ...cards, art: art(cards), shadows: SunShadows, contacts: SoilContacts, wildlife: [fenceBirds(FOCAL), autumnFox(FOCAL)] },
  falling: { shaders: falling.shaders, letters: falling.LETTERS, now: (state, view, level) => falling.now(state, view, level, seasons(), nightWeight(state.hour)) },
  shaders: LIGHT_SHADERS,
  prepareLight: (url) => prepareFoliage(url, sizes()),
  light(renderer, prepared, current) {
    const growth = sizes(), holiday = today();
    if (current?.matches(growth, holiday)) return current;
    current?.drop();
    return new Light(renderer, growth, holiday, prepared);
  },
  play: { choose, press, focal: FOCAL, widest: 1.3, highest: 0.85, walk: WALK.to - WALK.from, startRoam, move: walk, setDate, seasons, weather },
  body: /* glsl */ `
const float FOCAL = ${FOCAL.toFixed(3)};
const int BEDS = ${BEDS.length};
const vec2 BED[BEDS] = vec2[BEDS](${points(BEDS)});
const vec3 BED_HALF = vec3(${BED.width.toFixed(2)}, ${(BED.height / 2).toFixed(3)}, ${BED.length.toFixed(2)});
const float FENCE_HALF = ${FENCE.half.toFixed(2)}, FENCE_FROM = ${FENCE.from.toFixed(2)}, FENCE_TO = ${FENCE.to.toFixed(2)};
const float GATE = ${GATE.toFixed(2)};
const float EAVES = 2.35, RIDGE = 4.0;
uniform float uPack;
uniform vec4 uSeason; // spring, summer, autumn, winter
vec3 eye;
uniform vec3 uGlowLow, uGlowMiddle, uGlowHigh, uGlowLit, uGlowShade; // dawn and dusk palette shared with relight()

vec3 WARM = vec3(1.0, 0.80, 0.58);
void paint(vec3 rgb, float amount) { dye = vec4(rgb, amount); }

${AIR}
${CARDS_IN_SCENE}
${MOONLIGHT}
${LIGHT_IN_SCENE}

// ---- The garden itself ----
bool box(vec3 rd, vec3 c, vec3 h, inout float best, out vec3 n) {
  vec3 m = 1.0 / rd, k = abs(m) * h, o = m * (eye - c), a = -o - k, b = -o + k;
  float tn = max(max(a.x, a.y), a.z), tf = min(min(b.x, b.y), b.z);
  n = vec3(0);
  if (tn > tf || tn < 0.0 || tn > best) return false;
  best = tn;
  n = -sign(rd) * step(a.yzx, a.xyz) * step(a.zxy, a.xyz);
  return true;
}
float bar(float x, float gap, float w, float pad) { return step(abs(fract(x / gap + 0.5) - 0.5) * gap, max(w, pad * 0.5)); }

// Project a character's two screen axes onto the plane hit by the ray.
// Use the larger extent along each world axis, including at grazing angles.
vec3 cellRight, cellUp;
vec3 cellSpan(vec3 rd, float t, vec3 normal) {
  vec3 slope = rd / dot(rd, normal);
  vec3 dx = cellRight - slope * dot(cellRight, normal);
  vec3 dy = cellUp - slope * dot(cellUp, normal);
  return t * max(abs(dx), abs(dy));
}

// Fraction of a cell in a repeating stripe. In each period the stripe
// covers [0, width). Subtract the cumulative coverage at the two edges.
float stripe(float x, float span, float width) {
  span = max(span, 0.0001);
  vec2 edge = fract(x) + vec2(-0.5, 0.5) * span;
  vec2 area = floor(edge) * width + min(fract(edge), vec2(width));
  return clamp((area.y - area.x) / span, 0.0, 1.0);
}

// k includes the half-brick stagger. Once a cell spans a whole course
// the short joints no longer line up, so use their average coverage.
float mortar(vec2 k, vec2 span, float width) {
  float seam = stripe(k.y + width * 0.5, span.y, width);
  float ends = stripe(k.x + 0.05, span.x, 0.1);
  ends = mix(ends, 0.1, smoothstep(0.35, 1.0, span.y));
  return mix(seam, 1.0, ends);
}

vec2 stagger(vec2 k) {
  k.x += 0.5 * mod(floor(k.y), 2.0);
  return k;
}

// As rows get too small for the character grid, emphasise every second
// joint, then every fourth. Keep each pattern anchored to the paving so
// the lines stay put while walking. The brick colours use the original rows.
float pathMortar(vec2 k, vec2 span) {
  float joint = mortar(stagger(k), span, 0.24);
  if (span.y > 0.32) {
    vec2 pair = vec2(1.0, 0.5);
    float paired = mortar(stagger(k * pair), span * pair, 0.24);
    joint = mix(joint, paired, 0.82 * smoothstep(0.32, 0.75, span.y));
  }
  if (span.y > 0.72) {
    vec2 four = vec2(1.0, 0.25);
    float grouped = mortar(stagger(k * four), span * four, 0.22);
    joint = mix(joint, grouped, 0.85 * smoothstep(0.72, 1.55, span.y));
  }
  return joint;
}

${CONDENSATION}
// Frame and panes. haze gathers a faint shine from every pane the ray crosses.
float glare = 0.0; // sky reflected in the glass
void greenhouse(vec3 rd, float cell, inout float best, inout vec4 c, inout float haze) {
  for (int i = 0; i < 6; i++) {
    float t, beam = 0.0; vec3 q; bool frame = false, pane = false;
    if (i < 2) { // gable ends, with a doorway
      float z = i == 0 ? GLASS_FROM : GLASS_TO;
      t = (z - eye.z) / rd.z;
      if (t < 0.02 || t > best) continue;
      q = eye + rd * t;
      float roof = mix(RIDGE, EAVES, abs(q.x) / GLASS_HALF), pad = cell * t;
      if (abs(q.x) > GLASS_HALF || q.y < 0.0 || q.y > roof) continue;
      bool door = abs(q.x) < 0.95 && q.y < 2.25;
      pane = !door;
      frame = !door && (roof - q.y < max(0.07, pad) || GLASS_HALF - abs(q.x) < max(0.06, pad) || abs(abs(q.x) - 0.99) < max(0.05, pad * 0.6) && q.y < 2.32 || abs(q.y - 2.3) < max(0.05, pad * 0.8) && abs(q.x) < 1.02
        || bar(q.x, 0.9, 0.022, pad) > 0.5 || abs(q.y - EAVES) < max(0.045, pad * 0.8) || abs(q.y - 1.3) < max(0.018, pad * 0.5) || q.y < 0.5);
      beam = min(min(roof - q.y, GLASS_HALF - abs(q.x)), min(abs(abs(q.x) - 0.99), abs(q.y - EAVES)));
    } else if (i < 4) { // side walls
      float x = i == 2 ? -GLASS_HALF : GLASS_HALF;
      t = (x - eye.x) / rd.x;
      if (t < 0.02 || t > best) continue;
      q = eye + rd * t;
      float pad = cell * t;
      if (q.z < GLASS_FROM || q.z > GLASS_TO || q.y < 0.0 || q.y > EAVES) continue;
      pane = true;
      float wide = min(cellSpan(rd, t, vec3(1, 0, 0)).z, 0.3), post = abs(fract((q.z - GLASS_FROM) / 4.0 + 0.5) - 0.5) * 4.0;
      frame = EAVES - q.y < max(0.08, pad) || post < max(0.07, wide * 0.5) || bar(q.z - GLASS_FROM, 1.0, 0.024, wide) > 0.5 || abs(q.y - 1.3) < max(0.02, pad * 0.6) || q.y < 0.5;
      beam = min(post, EAVES - q.y);
    } else { // roof slopes
      float s = i == 4 ? -1.0 : 1.0, fall = (RIDGE - EAVES) / GLASS_HALF;
      float den = rd.y + rd.x * s * fall;
      if (abs(den) < 1e-4) continue;
      t = (RIDGE - eye.y - eye.x * s * fall) / den;
      if (t < 0.02 || t > best) continue;
      q = eye + rd * t;
      float pad = cell * t;
      if (q.x * s < 0.0 || q.x * s > GLASS_HALF || q.z < GLASS_FROM || q.z > GLASS_TO) continue;
      pane = true;
      vec3 wide = min(cellSpan(rd, t, normalize(vec3(s * fall, 1.0, 0.0))), vec3(0.3));
      float rafter = abs(fract((q.z - GLASS_FROM) / 4.0 + 0.5) - 0.5) * 4.0;
      vec2 vent = abs(vec2(q.x * s - 0.72, mod(q.z - GLASS_FROM, 4.0) - 2.5)) - vec2(0.5, 0.5); // a sash near the ridge, propped open in summer
      bool seen = indoors(eye) && abs(GLASS_FROM + floor((q.z - GLASS_FROM) / 4.0) * 4.0 + 2.5 - eye.z) < 6.0; // further off they would only be a tangle
      float sash = max(vent.x, vent.y), open = uSeason.y * step(q.x * s, 1.4);
      frame = q.x * s < max(0.09, wide.x * 0.6) || rafter < max(0.07, wide.z * 0.5) || wide.z < 0.16 && bar(q.z - GLASS_FROM, 1.0, 0.024, wide.z) > 0.5 || wide.x < 0.2 && bar(q.x, 1.5, 0.02, wide.x) > 0.5 || seen && abs(sash) < max(0.03, max(wide.x, wide.z) * 0.45);
      beam = min(q.x * s, rafter);
      if (seen && sash < 0.0 && !frame) { pane = open < 0.5; if (!pane) continue; }
    }
    if (frame) {
      best = t;
      if (q.y < 0.5) { // low brick wall under the glass
        vec3 span = cellSpan(rd, t, i < 2 ? vec3(0, 0, 1) : vec3(1, 0, 0));
        vec2 k = (i < 2 ? q.xy : q.zy) * vec2(4, 9);
        k.x += 0.5 * mod(floor(k.y), 2.0);
        float joint = mortar(k, (i < 2 ? span.xy : span.zy) * vec2(4, 9), 0.2);
        c = vec4(mix(0.26 + 0.2 * hash(floor(k)), 0.1, joint), BRICK, 0.0, 0.0);
        paint(vec3(0.86, 0.54, 0.5), 0.9);
      } else {
        bool main_ = beam < max(0.09, cell * t); // the big timbers are brighter than the bars between the panes
        c = vec4(main_ ? 0.78 - 0.16 * smoothstep(0.0, 0.08, beam) : 0.5, WOOD, 0.22, 0.0);
        paint(main_ ? vec3(1.0, 0.95, 0.9) : vec3(0.86, 0.86, 0.86), 0.8);
      }
    }
    else if (pane) {
      bool inside = indoors(eye);
      float along = i < 2 ? q.x : q.z, shift = i < 2 ? eye.x : eye.z, slant = along + 0.55 * q.y - 0.45 * shift; // streaks slide as you walk
      float bay = floor(along - (i < 2 ? 0.0 : GLASS_FROM)), streak = smoothstep(0.58, 0.78, noise(vec2(slant * 1.15, 3.0 + 0.4 * bay))) * (0.55 + 0.45 * smoothstep(0.35, 0.5, abs(fract(slant * 2.3) - 0.5) + 0.12));
      float mist = max(uSeason.w, max(0.45 * uSeason.z, 0.35 * uSeason.x)) * smoothstep(1.25, 0.5, q.y - 0.35 * noise(vec2(along * 2.4, 5.0))) * (0.6 + 0.4 * noise(vec2(along, q.y) * 9.0));
      haze += inside ? 0.012 : smoothstep(0.4, 6.0, t) * (0.07 + 0.06 * smoothstep(3.6, 1.2, q.y));
      if (i < 4) haze += 0.16 * mist;
      if (i < 4 && q.y < EAVES && t < paneAt.z) {
        // Measure across in panes, offsetting opposite walls so their patterns differ.
        float across = i < 2 ? q.x / 0.9 : q.z - GLASS_FROM;
        paneAt = vec3(across + 20.0 * float(i), q.y, t);
      }
      glare = max(glare, streak * (inside ? 0.3 : 0.85) * smoothstep(0.3, 2.5, t));
    }
  }
}

${HEAVENS}
vec3 seasonal(vec3 spring, vec3 summer, vec3 autumn, vec3 winter) {
  return spring * uSeason.x + summer * uSeason.y + autumn * uSeason.z + winter * uSeason.w;
}
// Heaped clouds with flat bases, drifting round the sky. Returns how solid one is here, and how sunlit.
vec2 heaped(float az, float el) {
  vec3 best = vec3(0); // solid, sunlit, nearness to the front
  float ragged = noise(vec2(az * 26.0 - uTime * 0.02, el * 34.0)) - 0.5;
  for (int layer = 0; layer < 2; layer++) {
    float f = float(layer), many = 11.0 + 4.0 * f, at = (az / 6.28318 + 1.0) * many - uTime * (0.007 - 0.002 * f), g = floor(at);
    for (int j = -1; j <= 1; j++) {
      vec2 id = vec2(mod(g + float(j), many), f * 7.0 + 3.0);
      if (hash(id) < 0.18) continue;
      float size = 0.036 + 0.03 * hash(id + 11.0) - 0.008 * f, base = 0.19 + 0.13 * f + 0.07 * hash(id + 23.0);
      vec2 q = vec2((at - g - float(j) - 0.5 - 0.4 * (hash(id + 31.0) - 0.5)) * 6.28318 / many, el - base);
      if (q.y < -0.01 || q.y > size * 3.4 || abs(q.x) > size * 4.0) continue;
      for (int k = 0; k < 6; k++) {
        float u = float(k) - 2.5, r = size * (1.25 - 0.11 * u * u) * (0.75 + 0.55 * hash(id + 41.0 + float(k)));
        vec2 d = (q - vec2(u * size * 0.95, r * 0.55 + size * 0.75 * max(0.0, 1.0 - 0.3 * u * u) * hash(id + 53.0 + float(k)))) / r;
        float in_ = 1.0 - length(d) + ragged * 0.35;
        if (in_ < best.z) continue;
        best = vec3(smoothstep(0.0, 0.16, in_) * smoothstep(-0.006, 0.006, q.y), clamp(0.5 + 0.42 * d.y - 0.12 * d.x + 0.25 * min(q.y / size - 0.6, 0.6) + 0.3 * ragged, 0.0, 1.0), in_);
      }
    }
  }
  return best.xy;
}
// Fireworks over the garden, a new one every second or so. az, el: where we look
bool fireworks(float az, float el, inout vec4 c) {
  for (int i = 0; i < 5; i++) {
    float f = float(i), beat = uTime / 5.5 + f * 0.2, n = floor(beat), t = fract(beat) * 5.5;
    vec2 id = vec2(n, f * 7.0), at = vec2((hash(id + 1.0) - 0.5) * 1.5, 0.23 + 0.12 * hash(id + 5.0));
    float size = 0.085 + 0.05 * hash(id + 9.0), tint = hash(id + 13.0);
    vec2 d = vec2(az, el) - at;
    if (abs(d.x) > size * 1.3) continue;
    if (t < 0.9) { // on its way up
      float tip = mix(0.0, at.y, 1.0 - (1.0 - t / 0.9) * (1.0 - t / 0.9)), tail = (tip - el) / 0.05;
      if (tail > 0.0 && tail < 1.0 && abs(d.x) < cellHeight() / FOCAL * 0.45) { c = vec4(0.9 * (1.0 - tail), STROKE, 0.0, 0.5); dye = vec4(1.0, 0.86, 0.6, 1.0); return true; }
      continue;
    }
    t -= 0.9;
    if (t > 2.6) continue;
    d.y += 0.012 * t * t; // sinking
    float r = length(d) / size, reach = 1.0 - exp(-2.6 * t), a = atan(d.y, d.x) / 6.28318 + 0.5, many = 14.0 + floor(8.0 * tint);
    if (r > reach * 1.05) continue;
    for (int ring = 0; ring < 2; ring++) { // an outer burst and a smaller one within
      float g = float(ring), spoke = a * many + g * 0.5, s = hash(vec2(floor(spoke), g) + id), out_ = reach * (ring == 0 ? 0.82 + 0.18 * s : 0.48 + 0.1 * s);
      float along = (out_ - r) / (0.16 + 0.4 * exp(-1.6 * t)), wide = max(0.11, cellHeight() / FOCAL * 0.4 / size / max(r, 0.05) * many / 6.28318);
      if (along < 0.0 || along > 1.0 || abs(fract(spoke) - 0.5) > wide) continue;
      float fade = smoothstep(2.6, 0.9, t) * (1.0 - 0.75 * along);
      if (fade < 0.06) continue;
      vec3 hue = uHoliday > 10.5 ? mix(vec3(1.0, 0.26, 0.2), vec3(1.0, 0.8, 0.36), step(0.5, tint)) : uHoliday > 5.5 ? 0.62 + 0.38 * cos(6.28318 * (tint + vec3(0.0, 0.33, 0.67))) : uHoliday > 4.5 ? mix(vec3(1.0, 0.8, 0.36), vec3(0.94, 0.94, 1.0), step(0.55, tint)) : tint < 0.36 ? vec3(1.0, 0.34, 0.34) : tint < 0.68 ? vec3(0.45, 0.6, 1.0) : vec3(1.0, 0.96, 0.9);
      if (ring == 1) hue = uHoliday > 4.5 ? vec3(1.0, 0.62, 0.72) : vec3(1.0, 0.95, 0.86);
      c = vec4(fade, along < 0.18 ? LIGHT : STROKE, 0.12 * fade, fract(a * 2.0));
      dye = vec4(mix(hue, vec3(1.0, 0.98, 0.9), 0.6 * exp(-3.0 * t)), 1.0);
      return true;
    }
  }
  return false;
}
// Bats, flapping across the sky
bool bats(float az, float el, inout vec4 c) {
  for (int i = 0; i < 6; i++) {
    float f = float(i), way_ = mod(f, 2.0) * 2.0 - 1.0, size = 0.02 + 0.012 * hash(vec2(f, 3.0));
    vec2 at = vec2(way_ * (mod(uTime * (0.035 + 0.02 * hash(vec2(f, 5.0))) + f * 0.71, 2.6) - 1.3), 0.23 + 0.17 * hash(vec2(f, 7.0)) + 0.02 * sin(uTime * 0.9 + f * 2.0));
    vec2 d = (vec2(az, el) - at) / size;
    float x = abs(d.x);
    if (x > 2.0 || abs(d.y) > 1.6) continue;
    float flap = sin(uTime * 7.0 + f * 1.9), top = 0.35 * sin(min(x, 1.9) * 1.65) * (0.7 + 0.5 * flap) + flap * 0.28 * x, under = top - 0.62 * (1.0 - x * 0.45) + 0.2 * abs(sin(x * 4.7));
    bool body = length(d / vec2(0.26, 0.5)) < 1.0 || x > 0.06 && x < 0.24 && d.y > 0.0 && d.y < 0.72 - 1.3 * abs(x - 0.15);
    if (!body && (d.y > top || d.y < under)) continue;
    c = vec4(0.5, SOLID, 0.0, 0.0);
    dye = vec4(mix(vec3(0.5, 0.36, 0.72), vec3(0.16, 0.1, 0.22), 1.0 - uSky.w), 0.95);
    return true;
  }
  return false;
}
${WIND}
#define drift_ (slowTime() * 0.95) // sky
#define wind_ (windTime() * 0.95) // trees and meadow
uniform float uDream; // how far the trees are gone: 1 gentle, 2 swept away, 3 lost
// A slowly turning surface, all round the horizon. The trees' strokes follow its contours, so they whirl
float current(vec2 way, float az, float el, float time) {
  float t = time * (0.03 + 0.03 * uDream);
  float s = noise(way * 5.0 + vec2(t, el * 11.0 - t * 0.7)) + 0.5 * noise(way * 11.0 + vec2(el * 21.0 + t, -t * 1.3));
  return s + 0.16 * sin(az * 5.0 - t * 5.0 + el * 26.0) + 0.1 * sin(az * 13.0 + t * 7.0 - el * 40.0);
}
${METEORS}
vec4 beyond(vec3 rd) {
  vec2 way = normalize(rd.xz);
  float el = rd.y / length(rd.xz), az = atan(way.x, way.y);
  // A slow breeze runs along the treeline. Tops lean, the ground stays put. Whole numbers of waves, so there is no seam
  float breeze = 0.65 * sin(az * 7.0 - wind_ * 0.55) + 0.35 * sin(az * 19.0 - wind_ * 0.9 + 1.7);
  float lean = (breeze * (1.0 + 1.5 * uGale.y) + 1.6 * uGale.y * uGale.y) * (0.012 + 0.012 * uDream) * smoothstep(-0.02, 0.17, el);
  vec2 sky = way;
  float skyAz = az;
  az += lean;
  way = vec2(sin(az), cos(az));
  float hills = 0.035 + 0.05 * noise(way * 2.6 + 5.0);
  float tufts = abs(sin(az * 21.0 + 3.0 * noise(way * 9.0))) * 0.5 + abs(sin(az * 47.0)) * 0.25;
  float trees = 0.05 + 0.075 * noise(way * 5.0 + 9.0) + 0.045 * tufts + 0.012 * noise(way * 70.0);
  // Cypresses stand up out of it like dark green flames
  float plot = skyAz / 6.28318 * 13.0 + 0.5, stand = floor(plot), which = hash(vec2(stand, 5.0)), tallest = 0.17 + 0.17 * which;
  float rise = clamp(el / tallest, 0.0, 1.0), lick = sin(el * 30.0 - wind_ * 0.6 + which * 30.0) + 0.6 * sin(el * 71.0 - wind_ * 1.1 + which * 11.0);
  float middle = (fract(plot) - 0.5 - 0.3 * (which - 0.5)) * 6.28318 / 13.0 - (0.012 * sin(el * 13.0 - wind_ * 0.45 + which * 9.0) + 0.022 * breeze * (0.5 + 0.3 * uDream)) * rise;
  float girth = 0.055 * (0.7 + 0.6 * which) * pow(1.0 - rise, 0.72) * (0.45 + 0.55 * smoothstep(0.0, 0.3, rise)) * (1.0 + (middle < 0.0 ? 0.16 : -0.16) * lick); // its edges flicker like a flame's
  bool cypress = which > 0.35 && abs(stand) > 0.5 && el < tallest && abs(middle) < girth;
  if (el < trees || cypress) {
    float clump = noise(vec2(az * 38.0, el * 60.0)), crown = smoothstep(trees - 0.1, trees, el);
    // The way the current runs here, across the slope of its surface
    float e = 0.012, here = current(sky, skyAz, el, wind_);
    vec2 run = vec2(current(sky, skyAz, el + e, wind_) - here, here - current(vec2(sin(skyAz + e), cos(skyAz + e)), skyAz + e, el, wind_));
    float band = 0.5 + 0.5 * sin(here * 34.0 - wind_ * (0.5 + 0.35 * uDream)); // ribbons of light carried along it
    // Each season has its own paints: one in the hollows, one in the body, one where the light runs. Trees differ
    float tree = smoothstep(0.38, 0.66, noise(way * 11.0 + 2.0)), other = smoothstep(0.4, 0.7, noise(way * 17.0 + 31.0));
    vec3 deep = seasonal(mix(vec3(0.24, 0.5, 0.26), vec3(0.72, 0.34, 0.52), tree), mix(vec3(0.06, 0.32, 0.24), vec3(0.14, 0.4, 0.16), tree), mix(vec3(0.6, 0.1, 0.14), vec3(0.62, 0.3, 0.08), tree), vec3(0.3, 0.32, 0.62));
    vec3 body = seasonal(mix(vec3(0.5, 0.86, 0.36), vec3(1.0, 0.62, 0.78), tree), mix(vec3(0.16, 0.6, 0.38), vec3(0.4, 0.72, 0.26), tree), mix(vec3(0.95, 0.26, 0.14), vec3(1.0, 0.56, 0.12), tree), mix(vec3(0.5, 0.56, 0.86), vec3(0.62, 0.56, 0.8), tree));
    vec3 lit = seasonal(mix(vec3(0.86, 1.0, 0.52), vec3(1.0, 0.88, 0.94), tree), mix(vec3(0.42, 0.88, 0.62), vec3(0.8, 0.96, 0.42), tree), mix(vec3(1.0, 0.56, 0.2), vec3(1.0, 0.86, 0.3), max(tree, other)), vec3(0.94, 0.97, 1.0));
    vec3 foliage = band < 0.5 ? mix(deep, body, band * 2.0) : mix(body, lit, band * 2.0 - 1.0);
    paint(mix(foliage, foliage * vec3(0.7, 0.85, 1.25), 0.5 * uSky.w), 0.95);
    if (cypress) {
      run = mix(normalize(run + 1e-4), vec2(-middle * 11.0 + 0.35 * lick, 1.4), 0.75); // upwards, licking
      band = 0.5 + 0.5 * sin(middle * 150.0 + el * 22.0 - wind_ * 1.1 + which * 9.0);
      paint(mix(mix(vec3(0.08, 0.3, 0.28), vec3(0.5, 0.72, 0.36), band * band), vec3(0.9, 0.95, 1.0), 0.8 * uSeason.w * smoothstep(0.45, 0.75, noise(vec2(middle * 60.0, el * 34.0)))), 0.95); // evergreen, with snow on it
    }
    float dreamt = 0.35 + 0.22 * uDream;
    return vec4((0.12 + 0.2 * clump * clump + 0.16 * crown + 0.3 * dreamt * band * band) * (1.0 + 1.1 * uSky.y + 0.35 * uSky.z + 0.35 * uSky.x), FLOW, 0.0, atan(run.y, run.x + 1e-6) / 6.28318 + 1.0);
  }
  way = sky; az = skyAz; // clouds and stars do not sway
  float drift = noise(way * 3.0 + vec2(drift_ * 0.012, el * 14.0)) * 0.6 + noise(way * 8.0 + vec2(el * 30.0, -drift_ * 0.015)) * 0.4;
  float puff = smoothstep(0.5, 0.85, drift), high = smoothstep(0.1, 0.6, el);
  vec4 c = vec4(0);
  float day = 1.0 - uSky.w;
  int today = int(uHoliday + 0.5);
  if (today == 1 && bats(az, el, c)) return c;
  if ((today > 3 && today < 7 || today == 11) && day < 0.6 && fireworks(az, el, c)) return c;
  vec2 heap = day > 0.05 ? heaped(az, el) : vec2(0);
  if (heap.x * day < 0.4 && sunOrMoon(rd, day > 0.5 ? 0.0 : puff, c)) return c;
  if (uMeteor.z > 0.0 && meteorAt(rd, c)) return c;
  float bright = dot(uSky.xyz, vec3(0.84, 0.76, 0.7)); // black at night, blue by day, warm at dawn and dusk
  vec2 at = vec2(az, el) * 24.0, g = floor(at), one = vec2(0.6, 1.0) * cellHeight() / FOCAL * 24.0;
  float s = hash(g + 3.0);
  if (s > 0.8 && bright < 0.25 && all(lessThan(abs(fract(at) - vec2(hash(g + 7.0), hash(g + 9.0)) * 0.7 - 0.15), one * 0.5))) {
    paint(mix(vec3(0.8, 0.84, 1.0), vec3(1.0, 0.88, 0.76), hash(g + 5.0)), 0.8);
    return vec4((0.45 + 0.25 * sin(drift_ * 0.5 + s * 900.0)) * (uSky.w + 0.25), SPARK, 0.0, 0.0);
  }
  if (uSky.w > 0.35 && uDream > 0.5) { // rolling currents, and great stars that turn in them
    float e = 0.014, low = el * 0.55, here = current(way, az, low, drift_) + 0.25 * sin(az * 4.0 + drift_ * 0.05 + el * 7.0);
    vec2 run = vec2(current(way, az, low + e, drift_) - here + 0.25 * sin(az * 4.0 + drift_ * 0.05 + el * 7.0), here - 0.25 * sin(az * 4.0 + drift_ * 0.05 + el * 7.0) - current(vec2(sin(az + e), cos(az + e)), az + e, low, drift_));
    float band = 0.5 + 0.5 * sin(here * 26.0 - drift_ * 0.7), shine = 0.0;
    vec3 tone = mix(vec3(0.12, 0.2, 0.66), vec3(0.4, 0.72, 1.0), band * band);
    tone = mix(tone, vec3(0.86, 0.86, 0.62), 0.55 * smoothstep(0.86, 1.0, band) * smoothstep(0.4, 0.7, noise(way * 4.0 + el * 5.0)));
    float slot = az / 6.28318 * 15.0 + 0.5;
    for (int j = -1; j <= 1; j++) for (int row = 0; row < 2; row++) {
      vec2 id = vec2(mod(floor(slot) + float(j) + 15.0, 15.0), float(row));
      float s = hash(id + 61.0);
      if (s < 0.3) continue;
      float size = 0.05 + 0.05 * hash(id + 67.0);
      vec2 d = vec2((slot - floor(slot) - float(j) - 0.5 - 0.6 * (hash(id + 71.0) - 0.5)) * 6.28318 / 15.0, el - 0.24 - 0.3 * float(row) - 0.16 * hash(id + 73.0));
      float len = length(d) / size;
      if (len > 1.7) continue;
      float near_ = smoothstep(1.7, 0.5, len), ring_ = 0.5 + 0.5 * cos(len * 17.0 - drift_ * (0.7 + 0.5 * s));
      if (len < 0.2 + 0.02 * sin(drift_ * 1.1 + s * 40.0)) { paint(mix(vec3(1.0, 0.98, 0.84), vec3(1.0, 0.84, 0.4), len * 4.0), 1.0); return vec4(1.0, LIGHT, 0.8, 0.0); }
      run = mix(normalize(run + 1e-5), normalize(vec2(-d.y, d.x) + 0.12 * d), near_); // round and round
      tone = mix(tone, mix(vec3(0.5, 0.74, 0.86), vec3(1.0, 0.86, 0.42), smoothstep(1.2, 0.3, len)) * (0.6 + 0.5 * ring_), near_);
      shine = max(shine, near_ * (0.45 + 0.55 * ring_));
    }
    paint(tone, 0.96);
    float night = smoothstep(0.35, 0.8, uSky.w);
    return vec4((0.27 + 0.42 * band * band + 0.62 * shine) * night + 0.1 * (1.0 - night), FLOW_SKY, 0.1 * shine, atan(run.y, run.x + 1e-6) / 6.28318 + 1.0);
  }
  float cover = puff * (0.09 + 0.12 * uSeason.w);
  if (bright < 0.03) {
    if (cover < 0.07) return vec4(0);
    paint(vec3(0.72, 0.62, 0.86), 0.8);
    return vec4(cover * 0.5, WATER, 0.0, 0.0);
  }
  float glowing = uSky.x + uSky.z, aside = az - uSunAt.x;
  float sunward = uSunAt.y < -1.0 ? 0.0 : exp(-aside * aside * 5.0) * smoothstep(0.55, 0.1, el); // strongest around the sun
  vec3 glow = mix(uGlowLow, uGlowMiddle, smoothstep(0.1, 0.24 + 0.1 * sunward, el));
  glow = mix(glow, uGlowHigh, smoothstep(0.2 + 0.08 * sunward, 0.46 + 0.14 * sunward, el));
  vec3 air = uSky.y * mix(vec3(0.5, 0.76, 1.0), vec3(0.26, 0.54, 1.0), high) + glowing * mix(glow, uGlowLow, 0.45 * sunward);
  vec3 lit = uSky.y * vec3(1.0, 0.99, 0.96) + glowing * uGlowLit;
  vec3 shade = uSky.y * vec3(0.55, 0.65, 0.86) + glowing * uGlowShade;
  float wisp = 0.2 * puff * (1.0 - heap.x);
  paint(mix(mix(air, lit, wisp), mix(shade, lit, heap.y), heap.x) / max(day, 0.01), 0.95);
  return vec4(bright * mix(0.86 - 0.16 * high + 0.2 * wisp, 0.84 + 0.6 * heap.y, heap.x), WATER, 0.0, 0.0);
}
// Snow lies in soft drifts, blue in the hollows, with a glint here and there
vec4 snowfield(vec2 at, float pad) {
  float drift = 0.6 * noise(at * vec2(0.8, 1.1) + 3.0) + 0.3 * noise(at * 2.3) + 0.1 * noise(at * 9.0) * smoothstep(0.12, 0.04, pad);
  vec2 g = floor(at * 7.0);
  float s = hash(g + 17.0);
  if (s > 0.955 && length(fract(at * 7.0) - 0.5) < max(0.12, pad * 4.0)) {
    paint(vec3(1.0, 0.99, 0.94), 1.0);
    return vec4(0.62 + 0.38 * sin(uTime * 0.8 + s * 900.0), SPARK, 0.0, 0.0);
  }
  paint(mix(vec3(0.58, 0.64, 0.94), vec3(0.97, 0.97, 1.0), smoothstep(0.25, 0.7, drift)), 0.95);
  return vec4(0.4 + 0.42 * drift, SNOW, 0.0, 0.0);
}
${POWDER}
${TRACKS}
// Earthworms, out in the spring soil. Each stretches and bunches up as it goes
bool worm(vec2 at, float pad, float many, inout vec4 c) {
  vec2 g = floor(at / 0.8);
  float s = hash(g + 5.0);
  if (s > many || pad > 0.05) return false;
  float a = hash(g + 9.0) * 6.28318, t = uTime * 0.7 + s * 90.0;
  vec2 d = at - (g + 0.5 + 0.36 * (vec2(hash(g + 1.0), hash(g + 2.0)) - 0.5)) * 0.8, way = vec2(cos(a), sin(a));
  d = vec2(dot(d, way) - 0.05 * sin(t * 0.35), dot(d, vec2(-way.y, way.x)));
  float len = 0.115 + 0.022 * sin(t), along = d.x / len;
  if (abs(along) > 1.0) return false;
  float off = abs(d.y - 0.022 * sin(along * 5.0 - t) * (0.6 + 0.4 * along)), thick = max(0.016 * sqrt(1.0 - 0.8 * along * along), pad * 0.6);
  if (off > thick) return false;
  float band = smoothstep(0.13, 0.08, abs(along - 0.42)), ring = 0.5 + 0.5 * cos(along * 38.0);
  c = vec4(0.95 - 0.3 * off / thick - 0.12 * ring * smoothstep(0.012, 0.004, pad), SKIN, 0.0, 0.0);
  paint(mix(vec3(0.98, 0.56, 0.58), vec3(1.0, 0.74, 0.66), band), 1.0);
  return true;
}
// Garden soil: soft and dark, damper in places, with straw laid over some of the beds
void soilInk(vec2 at, float pad, float bed, float soil, inout vec4 c) {
  float damp = smoothstep(0.3, 0.7, noise(at * 1.7 + bed)), wet = mix(1.08, 0.86, damp);
  vec3 tone = mix(vec3(0.78, 0.54, 0.47), vec3(0.66, 0.45, 0.44), damp);
  c = vec4((0.16 + 0.5 * soil * soil + 0.14 * step(0.86, hash(floor(at * 26.0)))) * wet, SOIL, 0.0, 0.0);
  float straw = step(0.6, hash(vec2(bed, 77.0)));
  if (straw > 0.5) for (int i = 0; i < 3; i++) {
    float f = float(i), size = 0.16; vec2 k = at / size + vec2(0.37, 0.61) * f, g = floor(k), d = (fract(k) - 0.5) * size;
    float a = hash(g + f * 5.0 + bed) * 3.14159, few = 0.35 + 0.5 * noise(at * 2.3 + 9.0);
    vec2 way = vec2(cos(a), sin(a));
    if (hash(g + 60.0 + f) > few || abs(dot(d, way)) > 0.068 || abs(d.y * way.x - d.x * way.y) > max(0.0055, pad * 0.55)) continue;
    vec2 seen = vec2(dot(vec3(way.x, 0.0, way.y), cellRight), dot(vec3(way.x, 0.0, way.y), cellUp) + 1e-6) / vec2(length(cellRight), length(cellUp));
    c = vec4((0.62 + 0.3 * hash(g + 8.0 + f)) * wet, STROKE, 0.0, atan(seen.y, seen.x) / 3.14159 + 1.0);
    tone = mix(vec3(0.96, 0.82, 0.5), vec3(0.84, 0.68, 0.42), hash(g + 2.0));
  }
  paint(tone, 0.9);
}
${MEADOW}
// Shafts of sunlight on the path, by day. Percy likes them
const int BEAMS = ${SUNBEAMS.length};
const vec2 BEAM[BEAMS] = vec2[BEAMS](${points(SUNBEAMS)});
vec2 nearestBedGap(vec2 p) {
  return vec2(${nearestCenter(0, "x")}, ${nearestCenter(1, "y")}) - BED_HALF.xz;
}

${SUNLIGHT}
${MATERIAL_LIGHTING}
${CONTACT_LIGHTING}
void sunbeams(vec3 rd, float best, inout vec4 c) {
  float day = smoothstep(0.4, 0.9, uSky.y) * smoothstep(0.7, 0.2, uAir.x);
  if (day <= 0.0) return;
  for (int i = 0; i < BEAMS; i++) {
    vec3 w = eye - vec3(BEAM[i].x, 0.0, BEAM[i].y);
    float ahead = -dot(w, rd);
    if (ahead < -1.0 || ahead > 16.0) continue;
    if (best < 1e3) { // the warm pool it makes on whatever is there
      vec3 q = w + rd * best;
      float pool = smoothstep(0.62, 0.34, length(q - skyDirection * dot(q, skyDirection))) * step(q.y, 1.2) * day;
      if (pool > 0.0) pool *= 1.0 - cloudShade(BEAM[i]);
      if (c.y == FUR) pool *= 0.35; // enough to warm him without bleaching his stripes
      c.x = c.x * (1.0 + 0.7 * pool) + 0.06 * pool;
      dye.rgb = mix(dye.rgb, dye.rgb * vec3(1.3, 1.12, 0.66), pool);
    }
    // The shaft itself: how close this line of sight comes to its middle
    float b = dot(rd, skyDirection), d = dot(rd, w), e = dot(skyDirection, w), den = max(1.0 - b * b, 0.02);
    float along = (e - b * d) / den, out_ = (b * e - d) / den;
    if (along < 0.0 || along > 3.2 || out_ < 0.3 || out_ > best) continue;
    vec3 gap = w + rd * out_ - skyDirection * along;
    if (dot(gap, gap) >= 0.46 * 0.46) continue;
    float mote = 0.75 + 0.5 * noise(vec2(along * 5.0 - uTime * 0.12, gap.x * 9.0));
    float shaft = (c.y == FUR ? 0.3 : 1.0) * smoothstep(0.46, 0.1, length(gap)) * smoothstep(3.2, 1.4, along) * smoothstep(0.3, 1.6, out_) * day * mote;
    shaft *= 1.0 - cloudShade(BEAM[i]);
    c.x += 0.26 * shaft;
    dye.rgb = mix(dye.rgb, vec3(1.0, 0.9, 0.6), 0.6 * shaft);
  }
}
${STORM}
vec4 cottageInk;
${COTTAGE}
${REFLECTIONS}
${AIRLIGHT}
vec4 scene(vec2 p) {
  eye = uEye;
  skyDirection = normalize(uDirectSun.w > 0.0 ? uDirectSun.xyz : uMoonBeam.xyz);
  vec3 f = normalize(uTarget - eye), r = normalize(cross(vec3(0, 1, 0), f)), up = cross(f, r);
  vec3 rd = r * p.x + up * p.y + f * FOCAL + vec3(1e-5);
  float reach = length(rd);
  rd /= reach;
  cellRight = r * (uCell.x / uScale / reach);
  cellUp = up * (uCell.y / uScale / reach);
  float cell = 0.5 * cellHeight() / FOCAL;
  float sky = (0.95 + 0.75 * uSky.y + 0.2 * uSky.z + 0.2 * uSky.x) * (1.0 - 0.3 * uAir.x);
  float best = 1e4, haze = 0.0, lamp = 0.0, halo = 0.0;
  vec3 haloTone = WARM;
  glare = 0.0;
  vec4 c = vec4(0);
  vec3 n;
  bool own = false, carded = false;
  float powderDepth = 0.0;
  bool paving = false;
  float bedRim = -1.0; // distance from the inner edge on top, negative elsewhere
  bool bedWall = false;
  vec3 boardNormal = vec3(0, 1, 0);
  float fruitY = 0.0;


  // String lights over the path outside, grow lamps inside
  float ahead = f.z < 0.0 ? -1.0 : 1.0, first = floor(eye.z / LAMP_GAP);
  for (int i = 0; i < 16; i++) {
    float z = (first + ahead * float(i) + 0.5) * LAMP_GAP;
    if (z < LAMPS_FROM || z > LAMPS_TO) continue;
    bool in_ = growLamp(z);
    for (int j = 0; j < 2; j++) {
      vec3 v = lampAt(z, j == 0 ? -1.0 : 1.0) - eye;
      float deep = dot(v, f);
      if (deep < 0.4) continue;
      vec2 d = (p - vec2(dot(v, r), dot(v, up)) * FOCAL / deep) * deep / FOCAL;
      float pad = cell * deep * 2.0, size = 0.062;
      float k = in_ ? max(abs(d.x) / 0.36, abs(d.y) / max(0.032, pad * 0.5)) : length(vec2(d.x, d.y > 0.0 ? d.y * 0.78 : d.y)) / max(size, pad * 0.6); // a pear, narrow at the top
      if (!in_ && deep < best && k >= 1.0 && pad < 0.09 && abs(d.x) < max(0.026, pad * 0.35) && d.y > 0.0 && d.y < 0.15) { best = deep; c = vec4(0.4 + 0.25 * step(0.1, d.y), SOLID, 0.0, 0.0); paint(vec3(0.62, 0.5, 0.46), 0.9); own = true; } // its cap
      if (in_ && deep < best && abs(d.x) < 0.4 && d.y > 0.0 && d.y < 0.1 && k >= 1.0) { best = deep; c = vec4(0.5, SOLID, 0.2, 0.0); paint(vec3(0.8, 0.72, 0.76), 0.8); own = true; }
      if (k < 1.0 && deep < best) {
        vec3 bulb = bulbColor(z, j == 0 ? -1.0 : 1.0);
        float twinkle = uHoliday > 0.5 && !in_ ? 0.88 + 0.12 * sin(uTime * 1.3 + z * 5.0 + float(j) * 2.0) : 1.0;
        best = deep; c = vec4((in_ ? 1.0 - 0.25 * k : mix(1.0, 0.62, smoothstep(0.35, 1.0, k))) * twinkle, LIGHT, uHoliday > 0.5 && !in_ ? 0.3 : 0.85, 0.0); paint(in_ ? bulb : mix(vec3(1.0, 0.97, 0.86), bulb, smoothstep(0.2, 0.9, k)), uHoliday > 0.5 && !in_ ? 0.95 : 0.7); own = true;
      }
      if (!in_ && deep < best + 0.5) { // a soft round glow at night
        float near_ = exp(-dot(d, d) * 26.0) * (1.0 - 0.85 * cottageDay()) / (1.0 + 0.05 * deep);
        if (near_ > halo) haloTone = mix(bulbColor(z, j == 0 ? -1.0 : 1.0), WARM, 0.3);
        halo = max(halo, near_);
      }
      lamp += 0.012 / (0.02 + dot(d, d) * 9.0) * (in_ ? 0.4 : 1.0) / (1.0 + deep * 0.1);
    }
  }
  // The wire they hang from, and its posts
  for (int j = 0; j < 2; j++) {
    float x = j == 0 ? -1.05 : 1.05, t = (x - eye.x) / rd.x;
    if (t < 0.3 || t > min(best, 22.0)) continue;
    vec3 q = eye + rd * t;
    if (q.z > GLASS_FROM - 0.2 && q.z < GLASS_TO + 0.2 || q.z < LAMPS_FROM || q.z > LAMPS_TO) continue;
    float pad = cell * t, wire = 2.36 - 0.16 * abs(sin(q.z * 1.366));
    bool post = abs(fract(q.z / 2.3) - 0.5) * 2.3 > 1.15 - max(0.02, pad * 0.5 * length(rd.xz) / max(abs(rd.x), 0.05)) && q.y < 2.36 && q.y > 0.0 && mod(floor(q.z / 2.3 + 0.5), 2.0) < 0.5;
    if (post || abs(q.y - wire) < pad * 0.8) { best = t; c = vec4(post ? 0.62 : 0.56, post ? WOOD : SOLID, 0.1, 0.0); paint(post ? vec3(0.86, 0.68, 0.58) : vec3(0.74, 0.64, 0.66), 0.85); own = true; }
  }
  bool strung = own;
  float before = best;
  greenhouse(rd, cell, best, c, haze);
  if (best < before) own = false; else own = strung;

  // Above the raised beds, only descending rays can reach a rim or wall.
  if (rd.y < 0.0 || eye.y <= 2.0 * BED_HALF.y) {
    for (int i = 0; i < BEDS; i++) {
      vec2 b = BED[i];
      vec2 to = b - eye.xz;
      if (dot(to, rd.xz) < -2.5) continue;
      if (!box(rd, vec3(b.x, BED_HALF.y, b.y), BED_HALF, best, n)) continue;
      vec3 q = eye + rd * best;
      own = false;
      boardNormal = n;
      bedWall = n.y <= 0.5;
      bedRim = -1.0;
      bool sheltered = indoors(q);
      float snow = sheltered ? 0.0 : uSeason.w, silver = 0.75 * hash(vec2(float(i), 12.0)); // some beds are older than others
      if (n.y > 0.5) {
        vec2 rim = BED_HALF.xz - abs(q.xz - b);
        bedRim = min(rim.x, rim.y);
        bool edge = bedRim < 0.06;
        float soil = noise(q.xz * 17.0), cover = snow * smoothstep(0.2, 0.34, 0.75 * noise(q.xz * 1.7) + 0.25 * noise(q.xz * 7.0)), pad = cell * best / max(-rd.y, 0.2);
        if (edge) { // planks along the top, with a post showing at each corner
          bool cap = max(rim.x, rim.y) < 0.12, side_ = rim.x < rim.y;
          float along = side_ ? q.z : q.x, over = side_ ? q.x : q.z, grain = noise(vec2(along * 3.0, over * 70.0 + float(i)));
          c = vec4((cap ? 0.62 + 0.2 * noise(q.xz * 60.0) : 0.66 + 0.26 * grain) + 0.15 * snow, WOOD, 0.0, 0.0);
          paint(mix(mix(vec3(0.88, 0.7, 0.58), vec3(0.8, 0.78, 0.8), silver), vec3(0.94, 0.95, 1.0), snow * 0.85), 0.9);
        } else soilInk(q.xz, pad, float(i), soil, c);
        if (!edge && cover > 0.3) { c.x = mix(c.x, 0.5 + 0.3 * soil, cover); dye.rgb = mix(dye.rgb, vec3(0.94, 0.95, 1.0), cover); }
        if (!edge && cover > 0.5) c = snowfield(q.xz, pad);
        powderDepth = sheltered ? 0.0 : uPack * (edge ? 1.4 : 1.15);
        if (!edge && !sheltered && uSeason.x > 0.4) worm(q.xz, pad, 0.42, c);
      } else {
        bool long_ = abs(n.x) > 0.5;
        float along = long_ ? q.z - b.y : q.x - b.x, end = (long_ ? BED_HALF.z : BED_HALF.x) - abs(along), pad = cell * best;
        float row = q.y / 0.17, board = floor(row), s = hash(vec2(float(i) + (long_ ? 0.0 : 40.0), board));
        vec3 span = cellSpan(rd, best, n);
        float seam = stripe(row, span.y / 0.17, 0.1), wide = max(0.05, 0.6 * (long_ ? span.z : span.x));
        vec2 k = vec2(along / 0.8 + s * 7.0, 0.0); float cell_ = floor(k.x); // now and then a knot, with the grain flowing round it
        vec2 knot = vec2((fract(k.x) - 0.5) * 0.8, (fract(row) - 0.35 - 0.3 * hash(vec2(cell_, s))) * 0.17);
        float ring = length(knot * vec2(0.55, 1.0)), here = step(0.5, hash(vec2(cell_, s + 5.0))) * smoothstep(0.03, 0.012, pad);
        float grain = 0.62 * noise(vec2(along * 1.6 + s * 30.0, q.y * 44.0 + 6.0 * here * exp(-ring * 30.0))) + 0.38 * noise(vec2(along * 8.0, q.y * 90.0));
        float lum = 0.4 + 0.46 * grain + 0.1 * (s - 0.5);
        lum = mix(lum, 0.2 + 0.25 * step(0.55, fract(ring * 70.0)), here * step(ring, 0.026));
        vec3 tone = mix(mix(vec3(0.88, 0.64, 0.5), vec3(0.76, 0.56, 0.56), s), vec3(0.74, 0.74, 0.78), silver * (0.6 + 0.4 * s));
        if (end < max(0.07, wide)) { lum = 0.6 + 0.28 * noise(vec2(along * 80.0, q.y * 5.0)); seam = 0.0; tone = mix(tone, vec3(0.96, 0.8, 0.66), 0.35); } // corner posts
        else if (end < max(0.07, wide) + max(0.018, pad)) lum *= 0.45;
        else if (pad < 0.016 && length(vec2(end - 0.115, (abs(fract(row) - 0.55) - 0.22) * 0.17)) < max(0.0085, pad * 0.7)) { lum = 0.16; tone = vec3(0.56, 0.5, 0.56); } // nails
        float damp = smoothstep(0.075, 0.02, q.y - 0.05 * noise(vec2(along * 9.0, float(i)))); // moss and splashed soil at the foot
        c = vec4(mix(lum, 0.12, seam) * (long_ ? 1.0 : 0.8), WOOD, 0.0, 0.0);
        paint(mix(tone, sheltered ? vec3(0.5, 0.36, 0.32) : vec3(0.44, 0.58, 0.36), 0.75 * damp), 0.88);
        if (!sheltered && uPack > 0.0 && q.y > BED_HALF.y * 2.0 - uPack * (0.025 + 0.065 * noise(vec2(along * 3.0, s)))) {
          c = vec4(0.86 + 0.16 * grain, SNOW, 0.0, 0.0);
          paint(vec3(0.81, 0.89, 1.0), 0.99);
        }
      }
    }
  }

  // The cottage at the end of the walk
  if (cottage(rd, cell, best)) { c = cottageInk; own = true; }

  // Keep the view through partly covered cells between pickets.
  float fenceAt = 1e5, fenceCover = 0.0, wood = 0.0, snowCap = 0.0;
  vec3 fenceTone = vec3(0.9, 0.82, 0.88);
  for (int i = 0; i < 4; i++) {
    bool ends = i < 2;
    float wall = i == 0 ? FENCE_FROM : i == 1 ? FENCE_TO : i == 2 ? -FENCE_HALF : FENCE_HALF;
    float t = ends ? (wall - eye.z) / rd.z : (wall - eye.x) / rd.x;
    if (t < 0.05 || t > best || t >= fenceAt) continue;
    vec3 q = eye + rd * t;
    if (q.y < 0.0 || q.y > 1.05 + 0.1 * uPack || ends && abs(q.x) > FENCE_HALF || i == 1 && abs(q.x) < GATE || !ends && (q.z < FENCE_FROM || q.z > FENCE_TO)) continue;
    vec3 span = cellSpan(rd, t, ends ? vec3(0, 0, 1) : vec3(1, 0, 0));
    float run = (ends ? q.x : q.z) / 0.24, picket = floor(run), odd = hash(vec2(picket, 3.0 + float(i))), odd2 = hash(vec2(picket, 9.0 + float(i)));
    run = picket + clamp(fract(run) + 0.1 * (odd2 - 0.5) * q.y * smoothstep(0.3, 0.12, (ends ? cellSpan(rd, t, vec3(0, 0, 1)).x : cellSpan(rd, t, vec3(1, 0, 0)).z) / 0.24), 0.0, 0.9999); // no two stand quite alike
    float across = (ends ? span.x : span.z) / 0.24;
    // A slat narrows to a point. The two rails are centred at 0.3 and 0.75.
    float width = 2.0 * clamp((0.95 + 0.09 * odd - q.y) / 1.3, 0.0, 0.065) / 0.24;
    float slat = stripe(run - 0.5 + width * 0.5, across, width);
    float rail = stripe((q.y - 0.3 + 0.035) / 0.45, span.y / 0.45, 0.07 / 0.45);
    float capFill = 0.0;
    if (uPack > 0.1) {
      float top = 0.95 + 0.09 * odd;
      float brim = uPack * (0.045 + 0.045 * odd2);
      float cap = stripe(run - 0.5 + 0.36, across, 0.72) * step(top - 0.055, q.y) *
        step(q.y, top + brim - 0.32 * abs(fract(run) - 0.5) * 0.24);
      float bank = stripe((q.y - 0.325) / 0.45, span.y / 0.45, brim / 0.45) * step(q.y, 0.875);
      capFill = max(cap, bank * (1.0 - slat)) * smoothstep(0.1, 0.6, uPack);
    }
    float fill = max(mix(slat, 1.0, rail), capFill);
    if (fill < 0.001) continue;
    fenceAt = t;
    fenceCover = fill > 0.999 ? 1.0 : fill;
    float close = smoothstep(0.2, 0.09, across), off = (fract(run) - 0.5) * 0.24, front_ = slat / fenceCover;
    float grain = mix(0.5, 0.6 * noise(vec2(run * 26.0, q.y * 3.0 + picket * 7.0)) + 0.4 * noise(vec2(run * 60.0, q.y * 9.0)), close);
    float worn = close * front_ * smoothstep(0.68, 0.78, noise(vec2(run * 9.0 + 40.0, q.y * 4.5 + picket)) + 0.16 * (odd - 0.5) + 0.12 * smoothstep(0.25, 0.0, q.y)); // paint flaked away
    float shade = 1.0 - 0.3 * close * smoothstep(0.035, 0.062, off) - 0.25 * close * (1.0 - front_) * smoothstep(0.07, 0.1, abs(off)); // a lit side, a dark side
    wood = (mix(0.27, 0.66, front_) + 0.2 * (grain - 0.5) + 0.1 * (odd - 0.5) - 0.2 * worn) * shade;
    if (close > 0.5 && front_ > 0.5 && min(abs(q.y - 0.3), abs(q.y - 0.75)) < max(0.011, cell * t) && abs(off) < max(0.009, cell * t * 0.6)) wood = 0.2; // nail heads
    fenceTone = mix(mix(vec3(0.9, 0.82, 0.88), vec3(0.98, 0.93, 0.92), odd), vec3(0.72, 0.58, 0.54), worn);
    fenceTone = mix(fenceTone, vec3(0.6, 0.68, 0.5), 0.5 * smoothstep(0.16, 0.0, q.y) * close);
    float tip = 1.0 - abs(fract(run) - 0.5) * 0.24 * 1.3;
    snowCap = max(uSeason.w * step(tip - 0.09, q.y), capFill / fenceCover);
    wood = mix(wood, 0.96 + 0.1 * odd, capFill / fenceCover);
  }

  // Plants and Percy, already drawn and sorted by the card pass
  float card = cardAt(rd, f);
  if (card < best) {
    best = card; c = cardInk(); own = false; carded = true;
    vec4 color = cardColor();
    paint(color.rgb, 0.95);
    fruitY = color.a;
  }

  bool ground = false;
  vec2 leaving = (mix(vec2(-FENCE_HALF, FENCE_FROM), vec2(FENCE_HALF, FENCE_TO), step(0.0, rd.xz)) - eye.xz) / rd.xz;
  float landing = rd.y < -0.002 ? -eye.y / rd.y : 1e5;
  vec2 foot = eye.xz + rd.xz * landing;
  bool lawn = abs(foot.x) < FENCE_HALF && foot.y > FENCE_FROM && foot.y < FENCE_TO || abs(foot.x) < 4.6 && foot.y >= FENCE_TO && foot.y < 57.0; // the garden's own ground, or the cottage's
  float nearest = lawn ? min(best, landing) : best;
  if (fenceCover < 1.0 && nearest > min(leaving.x, leaving.y)) { // nothing this side of the fence is in the way
    float t = meadow(rd, cell, nearest, c);
    if (t > 0.0) { best = t; own = true; }
  }
  if (fenceCover < 1.0 && c.y < 0.5) {
    float t = -eye.y / rd.y;
    bool skyRay = rd.y > -0.002 || t > 60.0 || !lawn && t > max(min(leaving.x, leaving.y), 0.0) + 24.0;
    bool wetPath = false;
    float wetPad = 0.0;
    if (!skyRay) {
      best = t; ground = true;
      vec3 q = eye + rd * t;
      float snow = indoors(q) ? 0.0 : uSeason.w, edge = 0.98 + 0.05 * sin(q.z * 2.3);
      if (abs(q.x) < edge || indoors(q)) { // brick path
        paving = true;
        vec2 k = q.xz * vec2(3.6, 7.0);
        float pad = cell * t * 7.0 / max(-rd.y, 0.1);
        vec2 span = cellSpan(rd, t, vec3(0, 1, 0)).xz * vec2(3.6, 7.0);
        float joint = pad < 2.8 ? pathMortar(k, span) * (1.0 - smoothstep(1.18, 2.8, pad)) : 0.0;
        vec2 brickId = floor(stagger(k));
        float dust = snow * smoothstep(0.5, 0.95, abs(q.x) + 0.45 * noise(q.xz * 2.2) - 0.1); // swept, but it gathers at the sides
        vec3 brick = mix(vec3(0.85, 0.52, 0.47), vec3(0.72, 0.5, 0.56), hash(brickId + 4.0));
        paint(mix(brick, vec3(0.93, 0.94, 1.0), mix(0.85 * dust, snow, joint)), 0.9);
        float face = mix(0.32 + 0.3 * hash(brickId), 0.7, 0.6 * dust);
        float grout = mix(0.08, 0.5 + 0.2 * noise(q.xz * 8.0), snow);
        c = vec4(mix(face, grout, joint), snow * joint > 0.5 ? SNOW : BRICK, 0.0, 0.0);
        if (!indoors(q) && uSeason.x > 0.4) worm(q.xz, pad / 7.0, 0.07, c);
        wetPath = uAir.y > 0.02 && !indoors(q);
        wetPad = pad / 7.0;
        powderDepth = indoors(q) ? 0.0 : uPack * (0.51 + 0.65 * abs(q.x) + 0.14 * joint + 0.18 * snow);
      } else {
        float pad = cell * t / max(-rd.y, 0.1), clump = noise(q.xz * 1.5 + 0.35 * noise(q.xz * 5.0)), tuft = noise(q.xz * vec2(11.0, 7.0)), near_ = smoothstep(0.06, 0.02, pad);
        float foot_ = 9.0; // metres to the nearest thing the mower can't reach
        for (int i = 0; i < BEDS; i++) { vec2 d = abs(q.xz - BED[i]) - BED_HALF.xz; foot_ = min(foot_, length(max(d, 0.0))); }
        foot_ = min(foot_, FENCE_HALF - abs(q.x));
        float tall = smoothstep(0.24, 0.03, foot_ + 0.1 * (tuft - 0.5)), worn = smoothstep(0.34, 0.0, abs(q.x) - edge - 0.16 * noise(q.xz * 3.1)) * smoothstep(0.42, 0.6, noise(q.xz * 1.3 + 4.0) + 0.12);
        float sway = 0.25 * (noise(q.xz * 3.0 + uTime * 0.2) - 0.5);
        c = vec4((0.2 + 0.4 * tuft) * mix(0.8, 1.22, clump) + 0.16 * tall * tuft, STROKE, 0.0, 0.5 + sway + mix(0.5, 0.28, tall) * (hash(floor(q.xz * vec2(16.0, 9.0))) - 0.5));
        paint(seasonal(vec3(0.64, 0.82, 0.5), vec3(0.52, 0.7, 0.44), vec3(0.78, 0.66, 0.42), vec3(0.84, 0.85, 0.98)) * mix(vec3(0.82, 0.94, 1.0), vec3(1.14, 1.06, 0.84), smoothstep(0.3, 0.7, clump)), 0.9);
        if (worn > 0.4 && uSeason.w < 0.5) { c = vec4(0.2 + 0.34 * tuft, SOIL, 0.0, 0.0); paint(vec3(0.76, 0.58, 0.46), 0.85); }
        else if (uSeason.w < 0.5 && near_ > 0.1) { // clover, three round leaflets to a stalk, each with a pale mark
          float patch_ = smoothstep(0.56, 0.66, noise(q.xz * 0.9 + 21.0));
          vec2 k = q.xz / 0.115, id = floor(k), d = fract(k) - 0.5 - 0.24 * (vec2(hash(id + 3.0), hash(id + 6.0)) - 0.5);
          float turn_ = hash(id + 13.0) * 2.1, a = atan(d.y, d.x + 1e-5) + turn_, l = length(d), leaf_ = 0.42 * pow(abs(cos(a * 1.5)), 0.4);
          if (hash(id + 71.0) < patch_ * 0.85 && l < leaf_) {
            float mark = smoothstep(0.06, 0.02, abs(l - 0.24)) * near_;
            c = vec4(0.4 + 0.3 * l / leaf_ + 0.24 * mark, LEAFY, 0.0, a / 3.14159); paint(mix(vec3(0.38, 0.66, 0.42), vec3(0.76, 0.92, 0.7), 0.6 * mark) * mix(vec3(1.0), vec3(1.2, 0.9, 0.7), uSeason.z), 0.95);
          }
        }
        if (snow > 0.5) c = snowfield(q.xz, pad);
        powderDepth = snow > 0.5 || indoors(q) ? 0.0 : uPack * (1.0 + 0.14 * tall);
        vec2 g = floor(q.xz * 6.0), d = fract(q.xz * 6.0) - 0.5 - (vec2(hash(g + 1.0), hash(g + 6.0)) - 0.5) * 0.6;
        float border = smoothstep(1.5, 1.05, abs(q.x)), s = hash(g + 2.0), one = cell * t * 6.0;
        bool here = abs(d.x) < max(0.045, one) && abs(d.y) < max(0.13, one / max(-rd.y, 0.12));
        if (here && s < (0.1 + 0.5 * border) * (1.0 - 0.95 * uSeason.w)) {
          float pick_ = hash(g + 9.0);
          vec3 bloom = pick_ < 0.3 ? vec3(1.0, 0.62, 0.76) : pick_ < 0.55 ? vec3(1.0, 0.82, 0.42) : pick_ < 0.8 ? vec3(0.78, 0.64, 1.0) : vec3(1.0, 0.95, 0.9);
          c = vec4(0.95, uSeason.z > 0.5 ? STROKE : SPARK, 0.0, s * 9.0);
          paint(mix(bloom, vec3(1.0, 0.58, 0.32), uSeason.z * 0.8), 1.0);
        }
        vec2 h = q.xz / 0.3, hid = floor(h), e = (fract(h) - 0.5 - 0.55 * (vec2(hash(hid + 2.0), hash(hid + 7.0)) - 0.5)) * 0.3; // daisies, in drifts
        float el = length(e), petals = 0.042 * (0.82 + 0.18 * cos(atan(e.y, e.x + 1e-5) * 9.0));
        if (pad < 0.035 && uSeason.w < 0.5 && uSeason.z < 0.6 && el < max(petals, pad) && hash(hid + 90.0) < 0.5 * smoothstep(0.45, 0.62, noise(q.xz * 0.7 + 50.0))) {
          bool eye_ = el < max(0.016, pad * 0.6);
          c = vec4(eye_ ? 0.86 : 0.98 - 3.0 * el, PETAL, 0.0, 0.0); paint(eye_ ? vec3(1.0, 0.8, 0.26) : vec3(1.0, 0.98, 0.98), 1.0);
        }
      }
    }
    if (skyRay || wetPath) skyOrPuddle(skyRay, eye + rd * t, rd, wetPad, c);
  }
  // Blend the lit wood with the view behind it. Material and stroke angle
  // must come from one surface: interpolating material IDs changes the glyph.
  bool fence = fenceAt < best;
  vec4 behind = c, behindDye = dye;
  if (fence) {
    best = fenceAt; own = false; carded = false; ground = false;
    c = vec4(wood, uPack > 0.1 && snowCap > 0.5 ? SNOW : WOOD, 0.0, 0.0);
    paint(mix(fenceTone, vec3(0.94, 0.94, 1.0), snowCap), 0.88);
  }
  if (best < 1e3 && !own) {
    vec3 q = eye + rd * best;
    if ((powderDepth > 0.0 || uPrintCount > 0.0) && (ground || !fence && !carded && bedRim >= 0.0)) {
      float pad = cell * best / max(-rd.y, 0.1);
      // Winter snow lies on beds and grass. Mortar alone cannot hold a print.
      bool settled = c.y == SNOW && !paving;
      float needed = powderDepth > 0.0 ? powder(q.xz, pad, powderDepth, c) : 2.0;
      if (uPrintCount > 0.0 && c.y == SNOW && !indoors(q)) tracks(q, pad, settled ? 0.0 : needed, c);
    }
    bool moonlit = uNight > 0.0 && !indoors(q) && c.y != LIGHT && c.y != EYE && c.y != SPARK;
    float moonlight = 0.0;
    if (moonlit && uMoonBeam.w > 0.0) {
      float visible = cardSun(q) * structureSun(q);
      moonlight = uMoonBeam.w * mix(0.09, 1.0, visible);
    }
    float lamps = relight(q, rd, exp(-max(best - 7.0, 0.0) * 0.034), sky, carded, ground, moonlight, c);
    float sun = uDirectSun.w > 0.0 ? shadeSun(q, ground, carded, fence, c) : 0.0;
    shadeMaterial(q, rd, r, up, carded, ground, fence, boardNormal, fruitY, lamps, sun + moonlight * 0.42, c);
    if (uAfterRain > 0.0 && carded && best < 4.8 && !indoors(q) && (c.y == VEIN || c.y == LEAFY || c.y == DAB)) {
      float film = uAfterRain * (1.0 - smoothstep(2.0, 4.8, best));
      float ridge = smoothstep(0.28, 0.78, c.x);
      dye.rgb = mix(dye.rgb, vec3(0.39, 0.78, 0.83), film * (0.14 + ridge * 0.22));
      c.x *= 1.0 - 0.14 * film;
    }
    if (moonlit) shadeMoon(moonlight, carded, lamps, c);
    if (!fence) shadeContacts(q, best, ground, carded, bedRim, bedWall, c);
    if (fence) { // pale wood catches the moon, so the garden keeps its edge
      c.x = max(c.x, wood * 0.95 * uSky.w);
      paint(mix(dye.rgb, vec3(0.74, 0.76, 1.0), 0.75 * uSky.w), 0.85);
      c.xz = mix(behind.xz, c.xz, fenceCover);
      dye = mix(behindDye, dye, fenceCover);
      if (fenceCover < 0.5) c.yw = behind.yw;
    }
  }
  float dusk = 1.0 - cottageDay();
  if (dusk > 0.05 && !own && best < 60.0) {
    vec3 q = eye + rd * best;
    if (q.z > 45.0 && q.z < 52.5 && c.y != LIGHT) {
      float out_ = 52.4 - q.z, wide = 0.45 + 0.42 * out_;
      float spill = (exp(-pow((abs(q.x) - 2.1) / wide, 2.0)) + 0.8 * exp(-pow(q.x / (0.3 + 0.35 * out_), 2.0))) * exp(-0.3 * out_) * dusk;
      c.x += 0.6 * spill * (0.3 + c.x); dye.rgb = mix(dye.rgb, vec3(1.0, 0.76, 0.46), min(0.7 * spill, 0.7));
    }
  }
  if (c.y > 0.5 && c.y != EYE) sunbeams(rd, best, c);
  float shine = min(haze + lamp * 0.35, 0.4);
  if (c.y < 0.5) { if (shine > 0.05) { c = vec4(shine * 0.75, haze > 0.05 ? GLASS : SOLID, 0.7, 0.0); paint(WARM, 0.6); } }
  else if (haze > 0.03 && !own) { c.x += haze * 0.5; c.z = max(c.z, haze * 1.1); }
  if (glare > 0.02 && c.y != LIGHT && (!own || best > 45.0)) { // sky on the glass
    float day = cottageDay();
    c.x = mix(c.x, max(c.x, 0.86), 0.7 * glare * mix(0.35, 1.0, day));
    dye.rgb = mix(dye.rgb, mix(vec3(0.6, 0.66, 1.0), vec3(0.84, 0.94, 1.0), day), 0.68 * glare);
  }
  if (halo > 0.01 && c.y != LIGHT) { c.x += 0.42 * halo; dye.rgb = mix(dye.rgb, haloTone, min(0.8 * halo, 0.75)); }
  // Ease bright surfaces toward the top of the character ramp instead of
  // clipping them all to the same value. Eyes encode specific glyphs.
  if (!own && best < 1e3 && c.y != EYE && c.y != LIGHT && c.y != SPARK && c.x > 0.74) {
    float extra = c.x - 0.74;
    c.x = 0.74 + 0.26 * extra / (0.26 + extra);
  }
  if (uAir.x + uAir.z + uAir.w > 0.01) {
    dye.rgb = mix(dye.rgb, vec3(dot(dye.rgb, vec3(0.3, 0.5, 0.2))) * vec3(0.96, 1.0, 1.08), 0.28 * uAir.x * (c.y == LIGHT ? 0.0 : 1.0));
    if (best < 1e3 && uAir.w > 0.0) { c.x += uAir.w * (0.12 + 0.55 * c.x); dye.rgb = mix(dye.rgb, vec3(0.82, 0.87, 1.0), 0.4 * uAir.w); }
    misty(rd, best, c);
  }
  if (uExtras.y > 0.5) airlight(rd, best, c);
  if (uCondensation.x > 0.01 && paneAt.z < min(best, 3.5)) wetGlass(c);
  away = best;
  return c;
}`,
};
