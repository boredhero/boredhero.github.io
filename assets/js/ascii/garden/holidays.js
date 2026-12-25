// Holidays: which one it is, and the decorations that come out for it.
import { DOOR, FENCE, GLASS } from "./plan.js";

export const HALLOWEEN = 1, CHRISTMAS = 2, EASTER = 3, FOURTH = 4, NEW_YEAR = 5, BIRTHDAY = 6;
const NAMES = ["none", "halloween", "christmas", "easter", "fourth", "newyear", "birthday"];

function easterSunday(year) { // the anonymous Gregorian method
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const day = h + l - 7 * m + 114;
  return new Date(year, Math.floor(day / 31) - 1, (day % 31) + 1);
}
export function onDate(date) {
  const day = (date.getMonth() + 1) * 100 + date.getDate();
  if (day >= 1231 || day <= 101) return NEW_YEAR;
  if (day === 124) return BIRTHDAY;
  if (day >= 1201) return CHRISTMAS;
  if (day >= 1017 && day <= 1101) return HALLOWEEN;
  if (day >= 701 && day <= 705) return FOURTH;
  const until = Math.round((easterSunday(date.getFullYear()) - new Date(date.getFullYear(), date.getMonth(), date.getDate())) / 864e5);
  return until <= 9 && until >= -1 ? EASTER : 0;
}
// Which decorations are out on a date, by name, and the holiday itself, for the calendar
export const dressing = (date) => (onDate(date) ? NAMES[onDate(date)] : "");
const FEASTS = { 101: "New Year", 124: "Birthday", 704: "Fourth of July", 1031: "Halloween", 1225: "Christmas" };
export function feast(date) {
  const day = (date.getMonth() + 1) * 100 + date.getDate(), easter = easterSunday(date.getFullYear());
  return FEASTS[day] || (day === (easter.getMonth() + 1) * 100 + easter.getDate() ? "Easter" : "");
}
// ?holiday=easter pins one for testing. date: one picked from the calendar, or null for today.
const pinned = NAMES.indexOf(new URLSearchParams(globalThis.location?.search).get("holiday"));
export const holiday = (date) => (pinned >= 0 ? pinned : onDate(date ?? new Date()));

// ---- Decorations. Drawn in draw/decor.js by shape number; each stands on the ground, or at height y ----
export const DECOR = {
  jack: { holiday: HALLOWEEN, shape: 100, tall: 0.46, wide: 0.32 },
  ghost: { holiday: HALLOWEEN, shape: 101, tall: 1.25, wide: 0.6 },
  tree: { holiday: CHRISTMAS, shape: 102, tall: 2.1, wide: 0.8 },
  snowman: { holiday: CHRISTMAS, shape: 103, tall: 1.2, wide: 0.55 },
  cane: { holiday: CHRISTMAS, shape: 104, tall: 0.6, wide: 0.2 },
  wreath: { holiday: CHRISTMAS, shape: 105, tall: 0.6, wide: 0.36 },
  egg: { holiday: EASTER, shape: 106, tall: 0.18, wide: 0.12, whole: true, one: "Easter egg", many: "Easter eggs", colors: ["#ff9cc0", "#8cd8f0", "#ffe07c", "#b8a0f0", "#98e0a8", "#ffb484"] },
  basket: { holiday: EASTER, shape: 107, tall: 0.5, wide: 0.32 },
  bunny: { holiday: EASTER, shape: 108, tall: 0.55, wide: 0.32 },
  flag: { holiday: FOURTH, shape: 109, tall: 0.75, wide: 0.36 },
  pinwheel: { holiday: FOURTH, shape: 110, tall: 0.7, wide: 0.24 },
  balloons: { holiday: [NEW_YEAR, BIRTHDAY], shape: 111, tall: 1.9, wide: 0.55, colors: ["#ffd878", "#e8e4f4", "#f4b8a0"] },
  sparkler: { holiday: [NEW_YEAR, BIRTHDAY], shape: 112, tall: 0.6, wide: 0.24 },
  cake: { holiday: BIRTHDAY, shape: 114, tall: 0.92, wide: 0.42 },
  banner: { holiday: BIRTHDAY, shape: 115, tall: 1.16, wide: 1.55 },
  year: { holiday: NEW_YEAR, shape: 113, tall: 0.86, wide: 1.1 }, // its seed is the year itself
};

// What clicking a decoration harvests
export const JOY = { one: "joy", many: "joy", color: "#ffd878" };

const GAPS = [1.05, 5.75, 10.45, 38.15, 42.85, -3.65, -8.35]; // grass between one row of beds and the next
const places = [];
const put = (name, x, z, y = 0, seed) => places.push({ name, x, z, y, seed });
GAPS.forEach((z, i) => {
  for (const side of [-1, 1]) {
    put("jack", side * 1.32, z - 0.12, 0); if ((i + side) % 3) put("jack", side * 1.72, z + 0.16, 0);
    put("cane", side * 1.2, z - 0.28); put("cane", side * 1.2, z + 0.28);
    if ((i + side) % 2) put("flag", side * 1.24, z - 0.2); else put("pinwheel", side * 1.3, z + 0.2);
    put((i + side) % 2 ? "pinwheel" : "flag", side * 1.95, z);
    put("sparkler", side * 1.22, z);
  }
  const side = i % 2 ? 1 : -1;
  put("ghost", side * 3.85, z + 0.6, 0.25);
  if (i < 5) put(i % 2 ? "snowman" : "tree", side * 1.95, z);
  if (i < 5) put(i % 2 ? "basket" : "bunny", side * -1.75, z);
  if (i % 2) put("balloons", side * 1.7, z);
});
for (const side of [-1, 1]) { // either side of the greenhouse door and the gate to the cottage
  for (const [z, x] of [[GLASS.from - 0.75, DOOR + 0.75], [FENCE.to - 0.9, 1.5]]) for (const name of ["tree", "jack", "balloons", "basket"]) put(name, side * x, z);
}
[2.3, 4.6, 7.1, 9.4, 11.8, 14, 34.6, 37, 39.6, 41.8, 44.4, 46.6].forEach((z, i) => put("jack", i % 2 ? 1.06 : -1.06, z, 0.34)); // on the bed rims, all along the path
for (const [x, z] of [[1.38, 5.62], [-1.75, 1.05], [-1.7, 15.5], [1.38, 38.02]]) put("cake", x, z);
put("banner", 0, GLASS.from - 0.1, 2.4);
put("wreath", 0, FENCE.to + 0.95, 1.3);
// The year being seen in: on New Year's Eve that's the next one
export const yearSeenIn = (date) => new Date((date ?? new Date()).getTime() + 864e5).getFullYear();
const next = yearSeenIn();
put("year", 0, GLASS.from - 0.1, 2.45, next);
put("year", 0, FENCE.to + 0.75, 2.15, next); // just in front of the gable
// Eggs to hunt for: along the path, on the bed rims and out in the grass
for (let i = 0; i < 46; i++) {
  const a = (i * 0.618034) % 1, b = (i * 0.754878) % 1, z = i < 30 ? -4 + 19 * a : 33 + 17 * a, side = i % 2 ? 1 : -1;
  const near = GAPS.reduce((best, g) => (Math.abs(g - z) < Math.abs(best - z) ? g : best));
  if (i % 3 === 0) put("egg", side * (1.06 + 0.05 * b), z, GAPS.some((g) => Math.abs(g - z) < 0.42) ? 0 : 0.34);
  else put("egg", side * (1.25 + 6 * b), near + (b - 0.5) * 0.5);
}
export const decorations = places.map(({ name, x, z, y, seed }, i) => {
  const crop = DECOR[name], own = seed ?? (i * 0.569840) % 1;
  return { crop, name, x, z, y, inside: false, seed: own, scale: seed || name === "wreath" || name === "banner" ? 1 : 0.92 + 0.2 * ((i * 0.381966) % 1), color: crop.colors?.[i % crop.colors.length] ?? "#ffffff", leaf: "#ffffff", slots: name === "egg" ? [[0, 0, 0, 0]] : [], picked: [], shaken: -99 };
});
