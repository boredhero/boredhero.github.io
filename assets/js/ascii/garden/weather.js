// The weather in the garden. It is made up, from the date alone: the same for everyone, for any day, and offline.
import { BIRTHDAY, CHRISTMAS, FOURTH, HALLOWEEN, NEW_YEAR, onDate } from "./holidays.js";

export const KINDS = ["clear", "cloudy", "rain", "storm", "snow", "fog"];
export const SPELL = 3; // hours before it may change
// How often each kind comes, month by month, in the order of KINDS. Winter snows more than Pittsburgh's really does
const WINTER = [28, 20, 5, 0, 40, 7], SUMMER = [56, 17, 11, 12, 0, 4];
const ODDS = [
  WINTER, WINTER, [30, 25, 22, 3, 12, 8], [36, 22, 32, 4, 0, 6], [48, 20, 20, 7, 0, 5], SUMMER,
  SUMMER, SUMMER, [56, 20, 15, 4, 0, 5], [48, 22, 18, 2, 0, 10], [36, 28, 22, 1, 5, 8], WINTER,
];
const WINDY = [0.34, 0.36, 0.46, 0.38, 0.26, 0.2, 0.17, 0.17, 0.22, 0.34, 0.42, 0.34];

export function chance(day, n) { // 0 to 1, always the same for a day and a number
  let h = Math.imul(day ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(n + 1, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32;
}
export const dayNumber = (date) => Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5);

// { kind, strength, wind }, the last two from 0 to 1
export function forecast(date, hour) {
  const spell = Math.min(7, Math.floor((((hour % 24) + 24) % 24) / SPELL)), day = dayNumber(date), month = date.getMonth(), feast = onDate(date);
  const odds = ODDS[month].map((share, i) => {
    if (KINDS[i] === "storm") return share * (spell === 5 || spell === 6 ? 2.6 : 0.45); // summer thunder comes late in the day
    if (KINDS[i] === "fog") return share * (spell < 3 ? 2.4 : 0.15); // and fog before the sun is well up
    return share;
  });
  // Half the spells follow the day's own mood, so a wet day is wet more than once
  let pick = chance(day, chance(day, 10 + spell) < 0.5 ? 1 : 20 + spell) * odds.reduce((a, b) => a + b, 0), i = 0;
  while (i < odds.length - 1 && (pick -= odds[i]) >= 0) i++;
  while (!odds[i]) i--;
  let kind = KINDS[i], strength = 0.15 + 0.75 * chance(day, 30 + spell) ** 1.5;
  let wind = WINDY[month] * (0.45 + 1.1 * chance(day, 2)) + 0.12 * (chance(day, 40 + spell) - 0.5) + (kind === "storm" ? 0.35 : 0);
  // A little luck for the days that call for it
  if (feast === FOURTH && kind !== "clear") kind = "clear";
  if (feast === BIRTHDAY || feast === CHRISTMAS && [24, 25].includes(date.getDate())) { kind = "snow"; strength = 0.4; wind = 0.14; }
  if (feast === HALLOWEEN && date.getDate() === 31 && month === 9) { kind = "fog"; strength = 0.4; wind = 0.12; }
  if (feast === NEW_YEAR && (spell === 7 || spell === 0) && kind !== "snow") kind = "clear"; // for the fireworks
  return { kind, strength: Math.min(1, strength), wind: Math.min(1, Math.max(0.05, wind)) };
}

// ?weather=storm,0.8,0.5 pins it for testing
const pinned = new URLSearchParams(location.search).get("weather")?.split(",");
let picked = pinned && KINDS.includes(pinned[0]) ? { kind: pinned[0], strength: Number(pinned[1] ?? 0.5), wind: Number(pinned[2] ?? 0.3) } : null;
let hurried = 0; // until when a change shows quickly, since someone asked for it
export const chosen = () => picked;
export function choose(weather) { // null follows the forecast again
  picked = weather && { ...weather };
  hurried = 3;
}
export const weatherAt = (date, hour) => picked ?? forecast(date, hour);

// In words: { name: "Light rain", strength: "Light", wind: "Breezy" }
export function describe({ kind, strength, wind }) {
  const step = (words, v) => words[Math.min(words.length - 1, Math.floor(v * words.length))];
  const name = {
    clear: ["Clear"], cloudy: ["Some clouds", "Cloudy", "Overcast"], rain: ["Drizzle", "Light rain", "Rain", "Downpour"],
    storm: ["Far thunder", "Thunderstorm", "Big storm"], snow: ["Flurries", "Light snow", "Snow", wind > 0.55 ? "Blizzard" : "Heavy snow"], fog: ["Mist", "Fog", "Thick fog"],
  }[kind];
  return { name: step(name, strength), strength: kind === "clear" ? "None" : step(["Light", "Medium", "Heavy"], strength), wind: step(["Calm", "Breezy", "Windy", "Gale"], wind) };
}

// What the air is doing right now, for everything that draws. It eases towards the weather wanted.
export const air = {
  cover: 0, rain: 0, snow: 0, fog: 0, storm: 0, wind: 0.2, // 0 to 1
  wet: 0, afterRain: 0, // water on the ground, and how much remains after a shower
  breeze: [-0.4, 0.1], drift: [0, 0], // metres a second, gusts included, and how far it has carried things
  blown: 0, // seconds by which swaying things run ahead, since a wind hurries them
  flash: 0, bolt: [0, 0], // lightning: its light, then which way it is and which shape it has
};
function goal({ kind, strength: s, wind }) {
  const at = { cover: 0, rain: 0, snow: 0, fog: 0, storm: 0, wind };
  if (kind === "cloudy") at.cover = 0.4 + 0.6 * s;
  if (kind === "rain") Object.assign(at, { cover: 0.75 + 0.25 * s, rain: 0.1 + 0.9 * s, fog: 0.16 * s });
  if (kind === "storm") Object.assign(at, { cover: 1, rain: 0.35 + 0.65 * s, fog: 0.14 * s, storm: 0.3 + 0.7 * s });
  if (kind === "snow") Object.assign(at, { cover: 0.45 + 0.55 * s, snow: 0.08 + 0.92 * s, fog: 0.7 * s * s * (0.25 + 0.75 * wind) });
  if (kind === "fog") Object.assign(at, { cover: 0.3 + 0.4 * s, fog: 0.25 + 0.75 * s });
  return at;
}
// Lightning: two pulses a strike and seconds between strikes, well under the three flashes a second that can harm
let clock = 0, struck = -99, next = 3;
function lightning(step, calm) {
  if (air.storm < 0.15 || calm) { air.flash = 0; next = Math.max(next, clock + 2.5); return; }
  if (clock >= next) {
    struck = clock;
    next = clock + 4 + (13 - 7 * air.storm) * Math.random();
    air.bolt = [(Math.random() - 0.5) * 1.3, Math.random() * 90];
  }
  const t = clock - struck, pulse = (from, size) => (t < from ? 0 : size * Math.exp(-(t - from) * 7));
  air.flash = Math.max(pulse(0, 0.75), pulse(0.24, 1)) * (0.45 + 0.55 * air.storm);
  if (air.flash < 0.01) air.flash = 0;
}
// step: seconds since the last frame, 0 for a still picture. calm: someone asked for less motion, so nothing flashes
let lastTime, lastWeather;
export function update({ step = 0, date, hour, calm = false, time, day = 0, reset = false }) {
  const weather = weatherAt(date, hour);
  const paused = time !== undefined && time === lastTime;
  lastTime = time;
  // Roaming sends movement steps even while the animation clock is stopped.
  // Freeze a clearing, but let new weather choices and calendar dates through.
  if (paused && !reset && air.wet > 0.02 && weather.kind === lastWeather?.kind &&
      weather.strength === lastWeather.strength && weather.wind === lastWeather.wind) {
    if (calm) air.flash = 0;
    return air;
  }
  lastWeather = weather;
  const to = goal(weather), still = !(step > 0) || paused, ease = still ? 1 : 1 - Math.exp(-step * (hurried > 0 ? 2.2 : 0.5));
  // When the shower ends, leave the collected water in place. Clouds
  // part more slowly than the rain stops. Never inherit another day's water.
  const clearing = !reset && !still && !to.rain && !to.snow && air.wet > 0.02;
  const open = clearing && to.cover < air.cover ? 1 - Math.exp(-step * 0.38) : ease;
  for (const key in to) air[key] += (to[key] - air[key]) * (key === "cover" ? open : ease);
  if (clearing) {
    // Retain the film in shade. Sun and wind dry it sooner.
    const drying = 0.029 + 0.048 * day * (1 - air.cover) + 0.018 * air.wind;
    air.wet = Math.max(0, air.wet - step * drying);
    if (air.wet < 0.02) air.wet = 0;
    air.afterRain = air.wet * Math.max(0, 1 - air.rain * 6);
  } else {
    const soaked = to.rain ? Math.min(1, air.rain * 3) : 0, rate = hurried > 0 ? 1.6 : soaked > air.wet ? 0.3 : 0.03;
    air.wet += (soaked - air.wet) * (still ? 1 : 1 - Math.exp(-step * rate));
    air.afterRain = 0;
  }
  hurried -= step;
  clock += step;
  const gust = 0.5 + 0.5 * Math.sin(clock * 0.43) * Math.sin(clock * 0.19 + 2), speed = 0.25 + 13 * air.wind ** 2 * (0.65 + 0.7 * gust);
  const veer = 0.35 * Math.sin(clock * 0.05);
  air.breeze = [-speed * Math.cos(veer), speed * Math.sin(veer)]; // from the right as you come in, as in the menu
  for (let i = 0; i < 2; i++) air.drift[i] += air.breeze[i] * step;
  air.blown += step * 2.2 * Math.max(0, air.wind - 0.2) * (0.7 + 0.6 * gust);
  lightning(step, calm);
  return air;
}
