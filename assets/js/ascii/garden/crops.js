// Every crop in the garden: how it looks, where its produce hangs, and when it grows.
// season: [sprouts, full size, ripe from, ripe until, gone], in months from January = 0.
// Values past 12 run into the next year. shape and fruit are drawn in scenes/garden.js.
const TAU = Math.PI * 2;
const ring = (n, fn) => Array.from({ length: n }, (_, i) => fn(i, i / n));
const around = (angle, reach, y, r) => [Math.cos(angle) * reach, y, Math.sin(angle) * reach, r];

const LEAF = "#9cc47c";
export const CROPS = {
  roma: { one: "Roma tomato", many: "Roma tomatoes", shape: 1, tall: 1.75, wide: 0.75, gap: 0.95, cols: 2, leaf: "#86d36a", fruit: 1, color: "#ff6a58", season: [4.3, 6.3, 6.6, 9.3, 9.8],
    at: (s) => ring(6, (i) => around(s * 9 + Math.floor(i / 2) * 2.2 + (i % 2) * 0.42, 0.25 - 0.05 * (i % 2), 0.46 + 0.46 * Math.floor(i / 2) - 0.09 * (i % 2), 0.058)) },
  cherry: { one: "cherry tomato", many: "cherry tomatoes", shape: 1, tall: 1.9, wide: 0.75, gap: 0.95, cols: 2, leaf: "#8fd662", fruit: 0, color: "#ff8452", season: [4.3, 6.2, 6.3, 9.4, 9.9],
    at: (s) => ring(6, (i) => around(s * 37 + 1.8 + Math.floor(i / 3) * 2.6 + ((i % 3) - 1) * 0.1, 0.22 + 0.035 * Math.abs((i % 3) - 1), 1.9 * (0.44 + 0.33 * Math.floor(i / 3)) + 0.035 - 0.052 * (i % 3), 0.034)) },
  banana: { one: "banana pepper", many: "banana peppers", shape: 2, tall: 0.95, wide: 0.62, gap: 0.7, cols: 3, leaf: "#7fce5e", fruit: 2, color: "#ffdc6a", season: [4.5, 6.4, 6.6, 9.3, 9.8],
    at: (s) => ring(5, (i) => around(s * 8 + i * 1.9, 0.24, 0.46 + 0.085 * i, 0.04)) },
  bell: { one: "bell pepper", many: "bell peppers", shape: 2, tall: 0.9, wide: 0.62, gap: 0.72, cols: 3, leaf: "#70bf5c", fruit: 3, color: "#ff9450", season: [4.5, 6.6, 6.8, 9.3, 9.8],
    at: (s) => ring(4, (i) => around(s * 6 + i * 1.9, 0.23, 0.36 + 0.11 * i, 0.07)) },
  beet: { one: "beet", many: "beets", shape: 6, tall: 0.5, wide: 0.42, gap: 0.42, cols: 4, leaf: "#9a8f74", fruit: 10, color: "#e0608f", season: [3.5, 5.8, 6, 13, 13.6],
    at: () => [[0, 0.055, -0.05, 0.085]] },
  carrot: { one: "carrot", many: "carrots", shape: 7, tall: 0.55, wide: 0.36, gap: 0.36, cols: 5, leaf: "#a5e070", fruit: 10, color: "#ffa24f", season: [3.5, 6, 6.2, 13.5, 14],
    at: () => [[0, 0.05, -0.05, 0.062]] },
  zucchini: { one: "zucchini", many: "zucchini", shape: 40, tall: 0.7, wide: 0.95, gap: 1.35, cols: 1, leaf: "#80c96c", fruit: 7, color: "#6fb548", season: [4.4, 5.6, 5.8, 8.9, 9.5],
    at: (s) => ring(3, (i) => around(0.8 + i * 2.1 + s * 0.5, 0.42, 0.07 + 0.07 * i, 0.075)) },
  raspberry: { one: "black raspberry", many: "black raspberries", shape: 9, tall: 1.6, wide: 0.95, gap: 1.05, cols: 1, leaf: "#93cf7c", fruit: 4, color: "#b57cd0", unripe: "#d9707c", season: [2.5, 4.5, 5.2, 6.9, 14],
    at: (s) => ring(6, (i) => { // hung from the canes drawn in draw/fruiting.js
      const m = 0.7 + 0.12 * (i % 3), bow = (m * 1.02 - 0.62) / 0.62;
      return around(s * 37 + i * 1.35, 0.68 * m, 1.6 * (0.86 + 0.12 * Math.sin(s * 111 + i * 2.1)) * (1 - bow * bow * 1.5) - 0.085, 0.05);
    }) },
  strawberry: { one: "strawberry", many: "strawberries", shape: 10, tall: 0.32, wide: 0.42, gap: 0.5, cols: 4, leaf: "#8ad666", fruit: 5, color: "#ff6f78", season: [2, 4, 4.6, 6.2, 14],
    at: (s) => ring(4, (i) => around(-1.57 + (i - 1.5) * 0.75 + s, 0.27, 0.09 + 0.035 * (i % 2), 0.042)) },
  pea: { one: "pea pod", many: "pea pods", shape: 11, tall: 1.55, wide: 0.42, gap: 0.5, cols: 2, leaf: "#9fe0a0", fruit: 6, color: "#c3e38f", season: [2.5, 4.5, 4.7, 6.3, 6.8],
    at: (s) => ring(5, (i) => around(s * 6 + i * 2.4, 0.16, 0.42 + 0.22 * i, 0.055)) },
  corn: { one: "ear of corn", many: "ears of corn", shape: 0, tall: 2.35, wide: 1.0, gap: 0.72, cols: 3, leaf: "#a6db64", fruit: 11, color: "#f7da83", season: [4.4, 6.6, 6.7, 8.8, 11],
    at: (s) => ring(2, (i) => around(s * 40 + 0.7 + i * 2.9, 0.1, 1.0 + 0.32 * i, 0.075)) },
  cucumber: { one: "cucumber", many: "cucumbers", shape: 12, tall: 2.0, wide: 0.55, gap: 0.6, cols: 2, leaf: "#80d070", fruit: 14, color: "#83bd5c", season: [4.4, 5.8, 6, 8.9, 9.5],
    at: (s) => ring(4, (i) => around(s * 5 + i * 2.1, 0.17, 0.5 + 0.34 * i, 0.055)) },
  pumpkin: { one: "pumpkin", many: "pumpkins", shape: 42, tall: 0.62, wide: 1.1, gap: 1.6, cols: 1, leaf: "#7cbd5c", fruit: 8, color: "#ff9a48", season: [5, 7.6, 8.2, 10.9, 11.4],
    at: (s) => ring(2, (i) => around(0.8 + i * Math.PI + s * 0.4, 0.55, 0.18 + 0.045 * i, 0.2 + 0.05 * i)) },
  squash: { one: "squash", many: "squash", shape: 41, tall: 0.6, wide: 1.0, gap: 1.4, cols: 1, leaf: "#8ec160", fruit: 41, color: "#ecb572", season: [5, 7.4, 8, 10.9, 11.4],
    at: (s) => ring(3, (i) => around(0.8 + i * 2.1 + s * 0.4, 0.5, 0.15 + 0.03 * i, 0.105)) },
  garlic: { one: "head of garlic", many: "heads of garlic", shape: 4, tall: 0.55, wide: 0.32, gap: 0.36, cols: 5, leaf: "#a2dcae", fruit: 12, color: "#f4e8da", season: [9.3, 10.6, 10.8, 18.3, 18.6],
    at: () => [[0, 0.06, -0.05, 0.068]] },
  kale: { one: "bunch of kale", many: "bunches of kale", shape: 13, tall: 0.75, wide: 0.55, gap: 0.68, cols: 3, leaf: "#80cdb8", fruit: 13, color: "#c2e0c0", season: [6, 8, 8.5, 15, 16],
    at: (s) => ring(3, (i) => around(s * 7 + i * 2.1, 0.2, 0.42 + 0.09 * i, 0.095)) },
  basil: { one: "sprig of basil", many: "sprigs of basil", shape: 3, tall: 0.5, wide: 0.4, gap: 0.5, cols: 4, leaf: "#a0e66c", fruit: 13, color: "#d2ef9d", season: [4, 5, 5, 9.4, 9.9],
    at: (s) => ring(2, (i) => around(s * 7 + i * 2.6, 0.12, 0.36 + 0.08 * i, 0.07)) },
  rosemary: { one: "sprig of rosemary", many: "sprigs of rosemary", shape: 5, tall: 0.62, wide: 0.4, gap: 0.6, cols: 3, leaf: "#98cdb4", fruit: 13, color: "#cfdcf0", season: [0, 1, 0, 12, 13],
    at: (s) => ring(2, (i) => around(s * 7 + i * 2.6, 0.13, 0.45 + 0.08 * i, 0.055)) },
  sunflower: { one: "sunflower", many: "sunflowers", shape: 14, tall: 2.3, wide: 0.7, gap: 0.85, cols: 2, leaf: "#8fcb5c", fruit: 15, color: "#f8cc66", season: [4.5, 6.5, 6.6, 8.8, 9.9],
    at: (s) => [[0.04, 2.25 + 0.2 * (s - 0.5), -0.06, 0.26]] },
  zinnia: { one: "zinnia", many: "zinnias", shape: 15, tall: 0.7, wide: 0.48, gap: 0.5, cols: 4, leaf: "#86ca6c", fruit: 9, colors: ["#f47fae", "#ee6470", "#cf8df0", "#fbdfe6"], season: [4.5, 5.8, 5.8, 9.5, 10],
    at: (s) => ring(5, (i) => around(s * 7 + i * 2.4, 0.19 + 0.08 * (i % 2), 0.46 + 0.1 * (i % 4), 0.062)) },
  marigold: { one: "marigold", many: "marigolds", shape: 43, tall: 0.42, wide: 0.42, gap: 0.44, cols: 5, leaf: "#82c25e", fruit: 43, colors: ["#fba63c", "#f0803c", "#fbd850"], season: [4.5, 5.5, 5.5, 9.9, 10.4],
    at: (s) => ring(5, (i) => around(s * 7 + i * 2.4, 0.19, 0.28 + 0.06 * (i % 4), 0.046)) },
};
for (const crop of Object.values(CROPS)) crop.leaf ||= LEAF;

const ramp = (a, b, x) => Math.min(1, Math.max(0, (x - a) / (b - a || 1)));

// How a crop looks outdoors at a point in the year: size, ripeness, and how dried out it is.
export function outdoors(crop, month) {
  const [sprout, full, ripeFrom, ripeUntil, gone] = crop.season;
  const m = month < sprout && month + 12 <= gone ? month + 12 : month;
  if (m < sprout || m > gone) return { size: 0, ripe: 0, dry: 0 };
  return {
    size: 0.25 + 0.75 * ramp(sprout, full, m),
    ripe: m > ripeUntil ? 0 : ramp(ripeFrom - 0.9, ripeFrom, m),
    dry: ramp(ripeUntil, ripeUntil + 0.7, m),
  };
}
export { TAU };
