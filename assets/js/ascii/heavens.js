// The sun and the moon. The sun keeps to the visitor's clock. The moon is the real one: its phase,
// when it rises and sets, how high it gets and how it leans, worked out from the date and time zone.

const RAD = Math.PI / 180, TILT = 23.44 * RAD; // of the Earth
const { sin, cos, tan, asin, acos, atan2, sqrt, max, min, sign, PI } = Math;
// ?phase=0.25 pins the phase for testing: 0 new, 0.25 first quarter, 0.5 full
const pinned = typeof location === "undefined" ? null : new URLSearchParams(location.search).get("phase");

// Roughly where the visitor is, without asking: 15 degrees of longitude per hour of time zone
const SOUTH = /^(Australia|Antarctica)|Auckland|Chatham|Fiji|Sao_Paulo|Bahia|Argentina|Buenos_Aires|Santiago|Montevideo|Asuncion|La_Paz|Lima|Johannesburg|Harare|Maputo|Windhoek|Lusaka|Antananarivo|Mauritius|Jakarta/;
function whereabouts() {
  const year = new Date().getFullYear();
  const standard = max(...[0, 6].map((m) => new Date(year, m, 1).getTimezoneOffset())); // without summer time
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  return { latitude: SOUTH.test(zone) ? -32 : 40, longitude: -standard / 4 };
}

// Good to about half a degree. angle: hours past its highest point, as an angle, west positive.
// half: that angle when it sets. lean: how far its north pole tips to the right.
export function moonAt(date, { latitude, longitude }) {
  const d = date / 864e5 - 10957.5, lat = latitude * RAD; // days since noon on 1 January 2000
  const sunM = (357.529 + 0.98560028 * d) * RAD, M = (134.963 + 13.064993 * d) * RAD, F = (93.272 + 13.22935 * d) * RAD;
  const sun = (280.459 + 0.98564736 * d + 1.915 * sin(sunM) + 0.02 * sin(2 * sunM)) * RAD;
  const mean = (218.316 + 13.176396 * d) * RAD, D = mean - (280.459 + 0.98564736 * d) * RAD;
  const l = mean + (6.289 * sin(M) + 1.274 * sin(2 * D - M) + 0.658 * sin(2 * D) - 0.186 * sin(sunM)) * RAD, b = 5.128 * sin(F) * RAD;
  const across = atan2(sin(l) * cos(TILT) - tan(b) * sin(TILT), cos(l)), up = asin(sin(b) * cos(TILT) + cos(b) * sin(TILT) * sin(l));
  const turn = (280.461 + 360.98564737 * d + longitude) * RAD - across, angle = atan2(sin(turn), cos(turn));
  return {
    phase: ((((l - sun) / (2 * PI)) % 1) + 1) % 1,
    height: asin(sin(lat) * sin(up) + cos(lat) * cos(up) * cos(angle)),
    angle, half: acos(max(-1, min(1, -tan(lat) * tan(up)))),
    lean: atan2(sin(angle), tan(lat) * cos(up) - sin(up) * cos(angle)),
  };
}

// Skies for sunrise and sunset, a different one each day. From the horizon up, then sunlit and shaded cloud
const SUNRISES = [
  ["#ffbe78", "#ff8c98", "#7c94ec", "#ffdcb8", "#c87ca8"], // peach and rose
  ["#ffe88c", "#ffb070", "#6cb0f0", "#fff0c8", "#e09478"], // clear gold
  ["#ffa0bc", "#bc88f0", "#5c7ce4", "#ffc8dc", "#8870cc"], // pink and lavender
  ["#ffc09c", "#8cc8dc", "#4c98dc", "#ffe0d0", "#8c98cc"], // apricot and clear blue
];
const SUNSETS = [
  ["#ff9a40", "#f05468", "#5c48a8", "#ffb46c", "#a04480"], // fire
  ["#ffc850", "#ff8040", "#7c4c94", "#ffdc8c", "#c05c54"], // amber
  ["#ff7c8c", "#c04cac", "#40409c", "#ff9cb0", "#7c3c94"], // magenta
  ["#ffa87c", "#d878a8", "#4c70c0", "#ffc4a8", "#8c5ca0"], // coral and blue
  ["#f4583c", "#a83468", "#38307c", "#ff8458", "#702c60"], // deep crimson
];
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
// ?sky=2 pins one for testing
const chosen = typeof location === "undefined" ? null : new URLSearchParams(location.search).get("sky");
function palette(hour, now) {
  const set = hour < 12 ? SUNRISES : SUNSETS, day = Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5);
  const [low, middle, high, lit, shade] = set[(chosen === null ? day : Number(chosen)) % set.length].map(rgb);
  return { uGlowLow: low, uGlowMiddle: middle, uGlowHigh: high, uGlowLit: lit, uGlowShade: shade };
}

const HIDDEN = [0, -9], RISES = 5.5, UP = 14.5; // sunrise and hours of sun
export const sunProgress = (hour) => ((hour - RISES + 24) % 24) / UP;
// Crossfade for an hour after sunset and before sunrise. The sun and moon
// never compete for the same shadow maps, even when both discs are visible.
export function nightWeight(hour) {
  const sinceRise = (hour - RISES + 24) % 24;
  const t = max(0, min(1, sinceRise - UP, 24 - sinceRise));
  return t * t * (3 - 2 * t);
}

let home;
// span: how far to each side of straight ahead they rise and set, in radians.
// low, high: how steeply above the horizon, as a slope. size: radius in radians.
// date: which day it is, today unless one was picked.
export function heavens(hour, { span, low, high, size, date }) {
  home ||= whereabouts();
  const k = sunProgress(hour), sunny = k <= 1, climb = sunny ? sqrt(sin(k * PI)) : 0;
  const sun = sunny ? [span * (2 * k - 1), low + (high - low) * climb] : HIDDEN;
  const now = new Date(date ?? Date.now());
  now.setHours(Math.floor(hour), Math.round((hour % 1) * 60), 0, 0); // same minute as the garden clock
  const m = moonAt(now, home), phase = pinned === null ? m.phase : Number(pinned) % 1;
  const lost = m.height < 0 || (sunny && min(phase, 1 - phase) < 0.12); // too close to the sun to see
  // The whole sky is squeezed into the part ahead, but higher is still higher
  const across = sign(home.latitude) * m.angle / max(m.half, 0.0001);
  const moon = lost ? HIDDEN : [span * across, low + (high - low) * min(1, sqrt(sin(m.height) / 0.94))];
  return { lunar: { phase, height: lost ? -1 : m.height, across }, ...palette(hour, now), uSunAt: [...sun, size, 1 - climb], uMoonAt: [...moon, size, phase], uMoonLean: [m.lean] };
}

export const HEAVENS = /* glsl */ `
uniform float uMoonLean;
uniform vec4 uSunAt, uMoonAt; // direction, slope, radius; then how red the sun is, and the moon's phase
vec2 onDisc(vec3 rd, vec3 at) { // position from the centre, in radii
  vec3 c = normalize(vec3(sin(at.x), at.y, cos(at.x))), r = normalize(cross(vec3(0, 1, 0), c));
  float d = dot(rd, c);
  return at.y < -1.0 || d < 0.1 ? vec2(1e3) : vec2(dot(rd, r), dot(rd, cross(c, r))) / d / at.z;
}
float sea(vec2 k, vec2 at, vec2 size) { return smoothstep(1.15, 0.75, length((k - at) / size)); }
bool moon(vec3 rd, inout vec4 c) {
  vec2 k = onDisc(rd, uMoonAt.xyz), pole = vec2(sin(uMoonLean), cos(uMoonLean));
  k = vec2(k.x * pole.y - k.y * pole.x, dot(k, pole));
  float d = length(k), turn = uMoonAt.w * 6.28318;
  if (d >= 1.0) return false;
  vec2 w = k + (vec2(noise(k * 5.0 + 3.0), noise(k * 5.0 + 9.0)) - 0.5) * 0.16; // ragged shores
  // The real seas: Imbrium, Serenitatis, Tranquillitatis, Crisium, Fecunditatis, Nectaris,
  // Procellarum, Nubium, Humorum, Frigoris
  float seas = max(max(max(sea(w, vec2(-0.28, 0.5), vec2(0.33, 0.29)), sea(w, vec2(0.27, 0.45), vec2(0.2))), max(sea(w, vec2(0.46, 0.14), vec2(0.27, 0.2)), sea(w, vec2(0.8, 0.29), vec2(0.09, 0.12)))),
    max(max(sea(w, vec2(0.74, -0.12), vec2(0.13, 0.2)), sea(w, vec2(0.53, -0.27), vec2(0.11))), max(max(sea(w, vec2(-0.7, 0.14), vec2(0.22, 0.42)), sea(w, vec2(-0.24, -0.33), vec2(0.25, 0.17))), max(sea(w, vec2(-0.6, -0.41), vec2(0.12)), sea(w, vec2(-0.05, 0.86), vec2(0.45, 0.06))))));
  vec2 t = k - vec2(-0.14, -0.68); // Tycho and its rays, then Copernicus
  float far = length(t), rays = pow(0.5 + 0.5 * cos(atan(t.y, t.x) * 7.0 + 1.0), 10.0) * smoothstep(1.0, 0.1, far);
  float bright = max(0.7 * rays, max(smoothstep(0.1, 0.05, far), smoothstep(0.09, 0.03, length(k - vec2(-0.33, 0.16)))));
  float face = 0.74 - 0.5 * seas * (1.0 - 0.6 * bright) + 0.22 * bright + 0.14 * (noise(k * 13.0) - 0.5);
  float day = smoothstep(-0.04, 0.3, dot(vec2(k.x, sqrt(1.0 - d * d)), vec2(sin(turn), -cos(turn))));
  if (day < 0.5 && uSky.w < 0.6) return false; // in a bright sky only the lit part shows
  c = vec4(mix(0.1 + 0.08 * face, face, day) * (1.0 - 0.25 * pow(d, 6.0)), LIGHT, 0.3 * day, 0.0);
  dye = vec4(mix(vec3(0.5, 0.48, 0.74), mix(vec3(1.0, 0.96, 0.87), vec3(0.72, 0.68, 0.9), seas), day), 0.95); // the dark side faintly shows
  return true;
}
bool sun(vec3 rd, inout vec4 c) {
  vec2 k = onDisc(rd, uSunAt.xyz);
  float d = length(k), red = uSunAt.w * uSunAt.w;
  vec3 gold = mix(vec3(1.0, 0.84, 0.46), vec3(1.0, 0.56, 0.36), red), deep = mix(vec3(1.0, 0.6, 0.3), vec3(0.95, 0.34, 0.38), red);
  if (d < 1.0) {
    float swirl = noise(k * 3.0 + vec2(uTime * 0.05, noise(k * 2.0 - uTime * 0.04) * 2.0));
    c = vec4(0.98 - 0.3 * swirl - 0.22 * pow(d, 4.0), LIGHT, 0.25, 0.0);
    dye = vec4(mix(gold, deep, clamp(0.75 * d * d + 0.4 * (swirl - 0.4), 0.0, 1.0)), 0.95);
    return true;
  }
  if (d > 2.0) return false;
  // Woodcut rays: long straight ones between short wavy ones, turning slowly
  float a = atan(k.y, k.x), at = (a / 6.28318 + 1.0) * 20.0 + uTime * 0.03, odd = mod(floor(at), 2.0);
  at += odd * 0.14 * sin(d * 13.0 - uTime * 0.5);
  float along = (d - 1.14) / (odd > 0.5 ? 0.42 : 0.82), wide = 0.4 * (1.0 - along);
  if (along < 0.0 || along > 1.0 || abs(fract(at) - 0.5) > wide) return false;
  c = uSky.w > 0.6 ? vec4(0.85 - 0.35 * along, STROKE, 0.1, fract(a / 3.14159 + 1.0)) : vec4(0.9 - 0.3 * along, LIGHT, 0.1, 0.0);
  dye = vec4(mix(gold, deep, along), 0.95);
  return true;
}
// Clouds passing in front dim them
bool sunOrMoon(vec3 rd, float cloud, inout vec4 c) {
  if (!moon(rd, c) && !sun(rd, c)) return false;
  c.x *= 1.0 - 0.6 * clamp(cloud, 0.0, 1.0);
  return true;
}`;
