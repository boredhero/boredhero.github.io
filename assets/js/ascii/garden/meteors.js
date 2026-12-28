// A lucky glimpse on a clear night. The garden clock stops when paused.
// Use the calendar and the minute so turning round or changing the weather
// never rerolls the sky. Leave at least twenty seconds between appearances.
import { chance, dayNumber } from "./weather.js";

const QUIET = [0, 0, 0, 0];

export function meteor(date, time, night, air, calm) {
  if (calm || night < 0.8 || air.cover >= 0.25 || air.fog >= 0.1) return QUIET;
  const day = dayNumber(date), slot = 3 * Math.floor(time / 60);
  const age = time % 60 - (10 + 36 * chance(day, slot));
  if (age <= 0 || age >= 3) return QUIET;

  // The Perseids and Geminids, loosely around their annual peaks.
  const month = date.getMonth(), peak = month === 7 ? 12 : month === 11 ? 13 : 0;
  const shower = peak && Math.abs(date.getDate() - peak) <= 2 && chance(day, slot + 1) < 0.5;
  if (!shower && age >= 2) return QUIET;
  const azimuth = 2 * Math.PI * chance(day, slot + 2);
  return [Math.sin(azimuth), Math.cos(azimuth), age, shower ? 1 : 0];
}

export const METEORS = `
uniform vec4 uMeteor; // facing in world xz, seconds since appearance, shower

bool meteorAt(vec3 ray, inout vec4 mark) {
  float depth = dot(ray.xz, uMeteor.xy);
  if (depth < 0.5) return false;
  vec2 point = vec2(dot(ray.xz, vec2(uMeteor.y, -uMeteor.x)), ray.y) / depth;
  bool shower = uMeteor.w > 0.5;
  float scale = shower ? 0.65 : 1.0;
  float side = uMeteor.x < 0.0 ? -1.0 : 1.0;
  for (int i = 0; i < (shower ? 6 : 1); ++i) {
    float n = float(i + 1);
    float delay = shower ? n * 0.225 + 0.09 * sin(n * 5.0) : 0.0;
    float duration = shower ? 1.1 + 0.13 * cos(n * 2.0) : 1.48;
    float age = (uMeteor.z - delay) / duration;
    if (age < 0.0 || age > 1.32) continue;

    // Each shower fans out from a common point above the treetops.
    vec2 start = vec2(0.59 * side, 0.735), delta = vec2(-1.01 * side, -0.418);
    if (shower) {
      delta = vec2(0.47 * sin(n * 2.4) * side, -0.39 + 0.045 * cos(n * 3.0));
      start = vec2(0.0, 0.9) + delta * (0.39 + 0.18 * mod(n, 3.0));
    }
    vec2 dir = normalize(delta), d = point - start - delta * min(1.0, age);
    float along = -dot(d, dir), across = abs(dot(d, vec2(-dir.y, dir.x)));
    float tail = min(length(delta) * age, 0.44 * scale);
    if (along < -0.07 || along > tail || across > 0.08) continue;

    // A white-hot head, a blue wake and a few loose sparks.
    float light = 1.0 - clamp(along / max(0.001, tail), 0.0, 1.0);
    float thick = across / (0.003 + 0.009 * light * scale);
    float trail = smoothstep(-0.01, 0.0, along) * light * exp(-thick * thick * 0.66);
    if (along > 0.04 && across < 0.032 * scale && hash(floor(point * 158.0)) > 0.92) trail += 0.52 * light;
    float star = length(d) / scale;
    float glow = 0.48 * exp(-star * 43.0) + 1.2 * (1.0 - smoothstep(0.004, 0.019, star));
    if (min(abs(d.x), abs(d.y)) < 0.0045) glow += 0.9 * (1.0 - smoothstep(0.0, 0.068, star));
    float energy = (glow + trail) * smoothstep(0.0, 0.13, age) * (1.0 - smoothstep(0.84, 1.32, age));
    if (energy < 0.04) continue;
    vec3 wake = mix(vec3(0.48, 0.50, 1.0), vec3(0.55, 0.91, 1.0), light);
    paint(mix(wake, vec3(1.0, 0.97, 0.78), smoothstep(0.65, 1.2, energy)), 1.0);
    mark = vec4(energy, energy > 0.25 ? LIGHT : SPARK, 0.36 * energy, 0.0);
    return true;
  }
  return false;
}`;
