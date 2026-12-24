// Every crop in the garden: how it looks, where its produce hangs, and when it grows.
// season: [sprouts, full size, ripe from, ripe until, gone], in months from January = 0.
// Values past 12 run into the next year. colors: one per plant, in turn; leaves goes with them.
// bears: the share of plants with fruit, for vines grown thickly enough to cover the bed. bySize: ripe when big, not when it changes colour. small: how many more little ones (ready: the share of them ripe when you arrive)
// (trails: how many to a truss. The lowest of each starts out green and ripens while you are here.)
// hang below, drawn and ripening in draw/fruiting.js. whole: a click anywhere takes the plant with
// all its produce, and a seedling follows. shape and fruit are drawn in scenes/garden.js.
const TAU = Math.PI * 2;
const ring = (n, fn) => Array.from({ length: n }, (_, i) => fn(i, i / n));
const around = (angle, reach, y, r) => [Math.cos(angle) * reach, y, Math.sin(angle) * reach, r];

// Blackberries: groups of three near the tips of three of the canes drawn in draw/fruiting.js
const berries = (size) => (s) => ring(9, (i) => {
  const cane = Math.floor(i / 3) * 2, side = (i % 3) - 1, m = 0.8 + 0.12 * side, bow = (m * 1.02 - 0.62) / 0.62;
  return around(s * 37 + cane * 1.35 + side * 0.05, 0.68 * m, 1.6 * (0.86 + 0.12 * Math.sin(s * 111 + cane * 2.1)) * (1 - bow * bow * 1.5) - 0.06 - 0.022 * (1 - Math.abs(side)), size);
});

// Melons, squashes and pumpkins lie beside the three vines drawn in draw/field.js, greens.js and market.js, a little to one side.
const onVine = (s, i, reach, y, r) => around(s * 37 + i * 2.0944 + 0.25, reach, y, r);

// Tomatoes hang in trusses, each: how many fruit on one. A truss always faces the viewer, so draw/cards.js moves its fruit
// to the left and right of the stem. drops and sizes: how far down each hangs, and how big it is.
const truss = (s, i, { first = 0.9, turn, reach, y, rise, drops, sizes }) => {
  const t = Math.floor(i / drops.length), j = i % drops.length;
  return around(s * 37 + first + t * turn, reach, y + rise * t - drops[j], sizes[j] * (0.93 + 0.14 * ((i * 0.618 + s * 3) % 1)));
};

const LEAF = "#9cc47c";
export const CROPS = {
  roma: { trails: 3, one: "Roma tomato", many: "Roma tomatoes", shape: 1, tall: 1.75, wide: 0.75, gap: 0.55, cols: 3, leaf: "#86d36a", fruit: 1, colors: ["#ff6a58", "#ffc04c", "#ff6a58", "#ff9446", "#b0606c"], season: [4.3, 6.3, 6.6, 9.3, 9.8],
    at: (s) => ring(9, (i) => truss(s, i, { turn: 2.3, reach: 0.17, y: 0.52, rise: 0.43, drops: [0, 0.05, 0.14], sizes: [0.054, 0.052, 0.045] })) },
  cherry: { small: 21, one: "cherry tomato", many: "cherry tomatoes", shape: 1, tall: 1.9, wide: 0.75, gap: 0.48, cols: 4, leaf: "#8fd662", fruit: 0, colors: ["#ff6450", "#ffa63c", "#ffe066", "#f27a98", "#a8607c", "#ff8452"], season: [4.3, 6.2, 6.3, 9.4, 9.9],
    at: (s) => ring(6, (i) => truss(s, i, { first: 1.8, turn: 2.6, reach: 0.18, y: 1.9 * 0.44 + 0.035, rise: 1.9 * 0.33, drops: [0, 0.044, 0.088], sizes: [0.034, 0.034, 0.033] })) },
  banana: { one: "banana pepper", many: "banana peppers", shape: 2, tall: 0.95, wide: 0.62, gap: 0.7, cols: 3, leaf: "#7fce5e", fruit: 2, colors: ["#ffdc6a", "#ffdc6a", "#ffac50", "#f0644c"], season: [4.5, 6.4, 6.6, 9.3, 9.8],
    at: (s) => ring(5, (i) => around(s * 8 + i * 1.9, 0.17, 0.4 + 0.085 * i, 0.04)) },
  bell: { one: "bell pepper", many: "bell peppers", shape: 2, tall: 0.9, wide: 0.62, gap: 0.72, cols: 3, leaf: "#70bf5c", fruit: 3, colors: ["#f05a4c", "#ff9450", "#ffd850", "#a070c0"], season: [4.5, 6.6, 6.8, 9.3, 9.8],
    at: (s) => ring(4, (i) => around(s * 8 + i * 1.9, 0.17, 0.33 + 0.105 * i, 0.066)) },
  beet: { whole: true, one: "beet", many: "beets", shape: 6, tall: 0.5, wide: 0.42, gap: 0.42, cols: 4, leaf: "#74b060", fruit: 10, colors: ["#e0608f", "#f6b44c", "#e0608f", "#f0a0b8"], season: [3.5, 5.8, 6, 13, 13.6],
    at: () => [[0, 0.006, 0, 0.078]] },
  carrot: { whole: true, one: "carrot", many: "carrots", shape: 7, tall: 0.55, wide: 0.36, gap: 0.36, cols: 5, leaf: "#a5e070", fruit: 10, colors: ["#ffa24f", "#b070c4", "#ffd95c", "#f06c58", "#f8ecd0", "#ffa24f"], season: [3.5, 6, 6.2, 13.5, 14],
    at: () => [[0, 0.03, 0, 0.05]] },
  zucchini: { bySize: true, one: "zucchini", many: "zucchini", shape: 40, tall: 0.7, wide: 0.95, gap: 0.8, cols: 2, leaf: "#80c96c", fruit: 7, colors: ["#6fb548", "#f4cc50"], season: [4.4, 5.6, 5.8, 8.9, 9.5],
    at: (s) => ring(3, (i) => around(s * 37 + i * 2.1 + 0.5 * Math.sin(s * 90 + i * 2), 0.25, [0.15, 0.09, 0.19][i], 0.075)) },
  // Black Jewel, as grown in western Pennsylvania: 24 tight clusters of five, drawn and picked in draw/fruiting.js
  raspberry: { small: 120, ready: 0.45, one: "black raspberry", many: "black raspberries", shape: 22, tall: 1.55, wide: 0.95, gap: 0.85, cols: 2, leaf: "#93cc66", fruit: 4, color: "#9468bc", unripe: "#d9707c", season: [2.5, 4.5, 5.2, 6.9, 14],
    at: () => [] },
  // A thicket of bristly canes with 28 loose sprays of four hanging berries, drawn and picked in draw/fruiting.js
  redraspberry: { small: 112, ready: 0.5, one: "red raspberry", many: "red raspberries", shape: 23, tall: 1.55, wide: 0.75, gap: 0.85, cols: 3, leaf: "#86c65c", fruit: 4, color: "#f2486c", season: [2.5, 4.5, 5.4, 9.2, 14],
    at: () => [] },
  // Weeping branches with 30 hanging groups of four round berries, drawn and picked in draw/fruiting.js
  goldraspberry: { small: 120, ready: 0.5, one: "golden raspberry", many: "golden raspberries", shape: 24, tall: 1.6, wide: 0.95, gap: 0.85, cols: 2, leaf: "#66ac56", fruit: 4, color: "#ffc850", season: [2.5, 4.5, 5.4, 9.2, 14],
    at: () => [] },
  blackberry: { one: "blackberry", many: "blackberries", shape: 20, tall: 1.6, wide: 0.95, gap: 0.58, cols: 3, leaf: "#7cbc64", fruit: 20, color: "#6e52a6", unripe: "#e8606c", season: [2.5, 4.5, 6.2, 8.9, 14],
    at: berries(0.045) },
  blueberry: { small: 96, ready: 0.62, one: "blueberry", many: "blueberries", shape: 21, tall: 1.3, wide: 0.8, gap: 0.86, cols: 2, leaf: "#74b87c", fruit: 21, color: "#6f90ee", unripe: "#e0a0b8", season: [2.3, 4.4, 5.5, 8, 14],
    at: () => [] }, // twelve clusters of eight, drawn and picked in draw/fruiting.js
  strawberry: { one: "strawberry", many: "strawberries", shape: 10, tall: 0.32, wide: 0.42, gap: 0.5, cols: 4, leaf: "#8ad666", fruit: 5, colors: ["#ff6f78", "#ff6f78", "#ff6f78", "#ffd6cc"], season: [2, 4, 4.6, 6.2, 14],
    at: (s) => ring(4, (i) => around(-1.57 + (i - 1.5) * 0.75 + s, 0.27, 0.09 + 0.035 * (i % 2), 0.042)) },
  pea: { one: "pea pod", many: "pea pods", shape: 11, tall: 1.55, wide: 0.42, gap: 0.5, cols: 2, leaf: "#9fe0a0", fruit: 6, colors: ["#c3e38f", "#a884d0"], season: [2.5, 4.5, 4.7, 6.3, 6.8],
    at: (s) => ring(5, (i) => around(s * 6 + i * 2.4, 0.16, 0.42 + 0.22 * i, 0.055)) },
  corn: { one: "ear of corn", many: "ears of corn", shape: 0, tall: 2.35, wide: 1.0, gap: 0.72, cols: 3, leaf: "#8ccb58", fruit: 11, colors: ["#f7da83", "#a8a0e8", "#fbf5dc", "#e07468"], season: [4.4, 6.6, 6.7, 8.8, 11],
    at: (s) => ring(2, (i) => around(s * 40 + 0.7 + i * 2.9, 0.03, 1.02 + 0.36 * i, 0.088)) },
  cucumber: { bySize: true, one: "cucumber", many: "cucumbers", shape: 12, tall: 2.0, wide: 0.55, gap: 0.6, cols: 2, leaf: "#80d070", fruit: 14, colors: ["#83bd5c", "#83bd5c", "#e8e08c"], season: [4.4, 5.8, 6, 8.9, 9.5],
    at: (s) => ring(4, (i) => around(s * 5 + i * 2.1, 0.11, 0.5 + 0.34 * i, 0.055)) },
  pumpkin: { one: "pumpkin", many: "pumpkins", shape: 42, tall: 0.62, wide: 1.1, gap: 0.6, cols: 3, bears: 0.3, leaf: "#7cbd5c", fruit: 8, colors: ["#ff9a48", "#f07850", "#a0c8c0"], season: [5, 7.6, 8.2, 10.9, 11.4],
    at: (s) => ring(2, (i) => onVine(s, i, 0.5, 0.18 + 0.045 * i, 0.2 + 0.05 * i)) },
  squash: { one: "squash", many: "squash", shape: 41, tall: 0.6, wide: 1.0, gap: 0.55, cols: 3, bears: 0.4, leaf: "#8ec160", fruit: 41, colors: ["#ecb572", "#ea9450"], season: [5, 7.4, 8, 10.9, 11.4],
    at: (s) => ring(3, (i) => onVine(s, i, 0.42 + 0.05 * i, 0.12, 0.105)) },
  garlic: { whole: true, one: "head of garlic", many: "heads of garlic", shape: 4, tall: 0.55, wide: 0.32, gap: 0.36, cols: 5, leaf: "#a2dcae", fruit: 12, colors: ["#f4e8da", "#f4e8da", "#e4c0dc"], season: [9.3, 10.6, 10.8, 18.3, 18.6],
    at: () => [[0, 0.004, 0, 0.06]] },
  kale: { one: "bunch of kale", many: "bunches of kale", shape: 13, tall: 0.75, wide: 0.55, gap: 0.68, cols: 3, leaves: ["#84c8a0", "#84c8a0", "#a478b4"], fruit: 13, colors: ["#c2e0c0", "#c2e0c0", "#c890d0"], season: [6, 8, 8.5, 15, 16],
    at: (s) => ring(3, (i) => around(s * 7 + i * 2.1, 0.15, 0.47 + 0.1 * i, 0.085)) },
  basil: { one: "sprig of basil", many: "sprigs of basil", shape: 3, tall: 0.5, wide: 0.4, gap: 0.5, cols: 4, leaves: ["#a0e66c", "#9a6ca8"], fruit: 13, colors: ["#d2ef9d", "#c088c4"], season: [4, 5, 5, 9.4, 9.9],
    at: (s) => ring(2, (i) => around(s * 7 + i * 2.6, 0.12, 0.36 + 0.08 * i, 0.07)) },
  rosemary: { one: "sprig of rosemary", many: "sprigs of rosemary", shape: 5, tall: 0.62, wide: 0.4, gap: 0.6, cols: 3, leaf: "#98cdb4", fruit: 13, color: "#cfdcf0", season: [0, 1, 0, 12, 13],
    at: (s) => ring(2, (i) => around(s * 7 + i * 2.6, 0.13, 0.45 + 0.08 * i, 0.055)) },
  sunflower: { one: "sunflower", many: "sunflowers", shape: 14, tall: 2.3, wide: 0.7, gap: 0.85, cols: 2, leaf: "#8fcb5c", fruit: 15, colors: ["#f8cc66", "#e07c50", "#fbec98"], season: [4.5, 6.5, 6.6, 8.8, 9.9],
    at: (s) => [[0.04, 2.25 + 0.2 * (s - 0.5), -0.06, 0.26]] },
  zinnia: { one: "zinnia", many: "zinnias", shape: 15, tall: 0.7, wide: 0.48, gap: 0.5, cols: 4, leaf: "#86ca6c", fruit: 9, colors: ["#f47fae", "#ff9c54", "#cf8df0", "#fbdfe6", "#ee6470", "#ffd85c"], season: [4.5, 5.8, 5.8, 9.5, 10],
    at: (s) => ring(5, (i) => around(s * 7 + i * 2.4, 0.19 + 0.08 * (i % 2), 0.46 + 0.1 * (i % 4), 0.062)) },
  heirloom: { trails: 4, one: "heirloom tomato", many: "heirloom tomatoes", shape: 50, tall: 1.8, wide: 0.8, gap: 0.62, cols: 3, leaf: "#86d36a", fruit: 50, colors: ["#ff9a34", "#ee6480", "#ffc04e", "#bccb52", "#a2566e", "#f8ecc4"], season: [4.3, 6.4, 6.8, 9.3, 9.8],
    at: (s) => ring(8, (i) => truss(s, i, { turn: 2.7, reach: 0.18, y: 0.68, rise: 0.6, drops: [0, 0.07, 0.165, 0.21], sizes: [0.1, 0.084, 0.078, 0.056] })) },
  polebean: { one: "purple pole bean", many: "purple pole beans", shape: 51, tall: 2.1, wide: 0.5, gap: 0.6, cols: 2, leaf: "#86c070", fruit: 51, color: "#a868c8", season: [4.5, 6, 6.2, 9.2, 9.8],
    at: (s) => ring(6, (i) => around(s * 6 + i * 2.4, 0.17, 0.45 + 0.27 * i, 0.055)) },
  greenbean: { bySize: true, one: "green bean", many: "green beans", shape: 52, tall: 0.55, wide: 0.5, gap: 0.5, cols: 4, leaf: "#84cc66", fruit: 52, colors: ["#a6dc6c", "#a6dc6c", "#f4dc6c"], season: [4.5, 5.8, 6, 9.2, 9.8],
    at: (s) => ring(5, (i) => around(s * 7 + i * 2.4, 0.18, 0.24 + 0.04 * i, 0.045)) },
  sweetpotato: { whole: true, one: "sweet potato", many: "sweet potatoes", shape: 53, tall: 0.35, wide: 0.7, gap: 0.45, cols: 4, leaf: "#9cd07a", fruit: 53, colors: ["#e8875a", "#b070b0", "#f0d8a8"], season: [5, 7.6, 8, 10.9, 11.3],
    at: (s) => [around(s * 37, 0.075, 0.03, 0.108), around(s * 37 + 2.1, 0.17, 0.03, 0.07)] },
  onion: { whole: true, one: "onion", many: "onions", shape: 54, tall: 0.6, wide: 0.32, gap: 0.36, cols: 5, leaf: "#7ccc78", fruit: 54, colors: ["#f0c070", "#c8709c", "#f4ecdc"], season: [2.2, 5, 5.6, 12.6, 13],
    at: () => [[0, 0.006, 0, 0.082]] },
  potato: { whole: true, one: "potato", many: "potatoes", shape: 55, tall: 0.62, wide: 0.55, gap: 0.58, cols: 3, leaf: "#7cbc62", fruit: 55, colors: ["#e4bd84", "#d88a86", "#a98ac8"], season: [3.3, 5.4, 6, 10.9, 11.4],
    at: (s) => [around(s * 37, 0.17, 0.05, 0.082), around(s * 37 + 2.3, 0.15, 0.036, 0.064), around(s * 37 + 4.0, 0.2, 0.03, 0.055)] },
  cabbage: { whole: true, one: "cabbage", many: "cabbages", shape: 56, tall: 0.45, wide: 0.6, gap: 0.85, cols: 3, leaf: "#8ec8a4", fruit: 56, colors: ["#b8e0a4", "#b8e0a4", "#c080c0"], season: [2.6, 5, 5.5, 13.6, 14],
    at: () => [[0, 0.225, 0, 0.17]] },
  romaine: { whole: true, one: "head of romaine", many: "heads of romaine", shape: 57, tall: 0.55, wide: 0.36, gap: 0.5, cols: 4, leaves: ["#98dc74", "#a85c86"], fruit: 57, colors: ["#d2f09c", "#e0a0a8"], season: [2.4, 4, 4.3, 12.8, 13.2],
    at: () => [[0, 0.29, 0, 0.1]] },
  jalapeno: { one: "jalapeño", many: "jalapeños", shape: 58, tall: 0.8, wide: 0.55, gap: 0.66, cols: 3, leaf: "#78c45c", fruit: 58, colors: ["#3fa24c", "#e8543c", "#3fa24c", "#3fa24c", "#3fa24c", "#3fa24c"], season: [4.5, 6.4, 6.5, 9.4, 9.9], bySize: true,
    at: (s) => ring(6, (i) => around(s * 8 + i * 1.9, 0.15, 0.27 + 0.07 * i, 0.034 + 0.011 * ((i * 0.618 + s * 5) % 1))) },
  leek: { whole: true, one: "leek", many: "leeks", shape: 59, tall: 0.75, wide: 0.42, gap: 0.42, cols: 4, leaf: "#86c4a8", fruit: 59, color: "#eef4dc", season: [3, 8, 8.4, 15.2, 16],
    at: () => [[0, 0.1, 0, 0.05]] },
  whitepumpkin: { one: "mini white pumpkin", many: "mini white pumpkins", shape: 60, tall: 0.45, wide: 0.8, gap: 0.48, cols: 4, bears: 0.32, leaf: "#80b868", fruit: 60, color: "#f6efe2", season: [5, 7.6, 8.2, 10.9, 11.4],
    at: (s) => ring(3, (i) => onVine(s, i, 0.3 + 0.06 * i, 0.09, 0.11)) },
  grape: { one: "bunch of grapes", many: "bunches of grapes", shape: 61, tall: 2.0, wide: 0.95, gap: 1.1, cols: 1, leaf: "#8cc068", fruit: 61, colors: ["#8f62b8", "#aedc58", "#dc6880"], season: [3, 5.5, 7.8, 9.8, 14],
    at: (s) => ring(5, (i) => [i % 2 ? 0.07 : -0.07, i % 2 ? 1.46 : 0.8, (i - 2) * 0.21 + 0.08 * (s - 0.5), 0.12]) }, // under the wires, which run along z
  thyme: { one: "sprig of thyme", many: "sprigs of thyme", shape: 70, tall: 0.26, wide: 0.36, gap: 0.46, cols: 4, leaf: "#a2c298", fruit: 70, color: "#bcdcaa", season: [2, 3, 3, 13.6, 14],
    at: (s) => ring(3, (i) => around(s * 7 + i * 2.1, 0.14, 0.15 + 0.035 * i, 0.04)) },
  oregano: { one: "sprig of oregano", many: "sprigs of oregano", shape: 71, tall: 0.42, wide: 0.38, gap: 0.46, cols: 4, leaf: "#90c274", fruit: 71, color: "#c8ec9c", season: [2.6, 4.4, 4.4, 10.4, 11],
    at: (s) => ring(2, (i) => around(s * 7 + i * 2.6, 0.13, 0.27 + 0.07 * i, 0.055)) },
  mint: { one: "sprig of mint", many: "sprigs of mint", shape: 72, tall: 0.5, wide: 0.42, gap: 0.46, cols: 4, leaf: "#78dc7c", fruit: 72, color: "#92e88e", season: [2.6, 4, 4, 10.4, 10.9],
    at: (s) => ring(2, (i) => around(s * 7 + i * 2.6, 0.14, 0.33 + 0.08 * i, 0.054)) },
  sage: { one: "sprig of sage", many: "sprigs of sage", shape: 73, tall: 0.5, wide: 0.42, gap: 0.46, cols: 4, leaf: "#98c6a2", fruit: 73, color: "#aad8ae", season: [2, 3.4, 3.4, 12.6, 14],
    at: (s) => ring(2, (i) => around(s * 7 + i * 2.6, 0.15, 0.32 + 0.08 * i, 0.052)) },
  parsley: { one: "bunch of parsley", many: "bunches of parsley", shape: 74, tall: 0.42, wide: 0.38, gap: 0.46, cols: 4, leaf: "#74cc62", fruit: 74, color: "#8cdc6a", season: [2.8, 4.4, 4.4, 12.4, 13],
    at: (s) => ring(2, (i) => around(s * 7 + i * 2.6, 0.13, 0.28 + 0.07 * i, 0.05)) },
  chives: { one: "bunch of chives", many: "bunches of chives", shape: 75, tall: 0.42, wide: 0.28, gap: 0.46, cols: 4, leaf: "#88cc80", fruit: 75, color: "#d49cec", season: [2, 3.6, 3.6, 10.8, 11.2],
    at: (s) => ring(4, (i) => around(s * 7 + i * 1.7, 0.1, 0.33 + 0.035 * i, 0.032)) },
  dill: { one: "sprig of dill", many: "sprigs of dill", shape: 76, tall: 0.85, wide: 0.4, gap: 0.46, cols: 4, leaf: "#8cd6a4", fruit: 76, color: "#f2e07c", season: [3.6, 5.4, 5.4, 9.2, 9.7],
    at: (s) => ring(2, (i) => around(s * 7 + i * 2.6, 0.1, 0.7 + 0.08 * i, 0.07)) },
  lavender: { one: "sprig of lavender", many: "sprigs of lavender", shape: 77, tall: 0.6, wide: 0.44, gap: 0.46, cols: 4, leaf: "#9cb09c", fruit: 77, color: "#b49cf0", season: [2, 5, 5, 8.6, 14],
    at: (s) => ring(4, (i) => around(s * 7 + i * 1.7, 0.11, 0.45 + 0.045 * i, 0.036)) },
  radish: { whole: true, one: "radish", many: "radishes", shape: 62, tall: 0.32, wide: 0.28, gap: 0.28, cols: 6, leaf: "#8ccc66", fruit: 62, colors: ["#f04a74", "#f8eef0", "#b478d8", "#f4485a"], season: [2.5, 3.5, 3.7, 12.9, 13.4],
    at: () => [[0, 0.004, 0, 0.056]] },
  broccoli: { whole: true, one: "head of broccoli", many: "heads of broccoli", shape: 80, tall: 0.6, wide: 0.62, gap: 0.8, cols: 3, leaf: "#8cbca0", fruit: 80, colors: ["#78b46c", "#78b46c", "#a884cc"], season: [2.6, 4.8, 5.2, 12.8, 13.4],
    at: () => [[0, 0.36, 0, 0.15]] },
  kohlrabi: { whole: true, one: "kohlrabi", many: "kohlrabi", shape: 81, tall: 0.45, wide: 0.42, gap: 0.5, cols: 4, leaf: "#8cc49c", fruit: 81, colors: ["#b8e09c", "#b070c0"], season: [2.6, 4.4, 4.7, 12.9, 13.5],
    at: () => [[0, 0.1, 0, 0.092]] },
  scallion: { whole: true, one: "bunch of green onions", many: "bunches of green onions", shape: 82, tall: 0.42, wide: 0.22, gap: 0.22, cols: 7, leaf: "#8cd884", fruit: 82, colors: ["#f4f6e4", "#f4f6e4", "#d878a4"], season: [2, 3.6, 3.8, 13.4, 14],
    at: () => [[0, 0.06, 0, 0.045]] },
  watermelon: { one: "watermelon", many: "watermelons", shape: 83, tall: 0.46, wide: 1.0, gap: 0.5, cols: 4, bears: 0.22, leaf: "#84b47c", fruit: 83, colors: ["#acd07c", "#5a9460", "#ccdcaa"], season: [4.6, 6.6, 7, 9.2, 9.8],
    at: (s) => ring(2, (i) => onVine(s, i, 0.4, 0.14, 0.18)) },
  melon: { one: "melon", many: "melons", shape: 84, tall: 0.4, wide: 0.9, gap: 0.45, cols: 4, bears: 0.32, leaf: "#90c078", fruit: 84, colors: ["#e8c888", "#d0e4a0", "#f4d860"], season: [4.6, 6.4, 6.7, 9.2, 9.8],
    at: (s) => ring(3, (i) => onVine(s, i, 0.3 + 0.06 * i, 0.1, 0.12)) },
  fava: { bySize: true, one: "fava bean", many: "fava beans", shape: 85, tall: 0.95, wide: 0.45, gap: 0.42, cols: 4, leaf: "#94c0a0", fruit: 85, colors: ["#bce870"], season: [1.8, 3.8, 4.2, 7.2, 7.8],
    at: (s) => ring(6, (i) => around(s * 7 + i * 2.4, 0.1, 0.22 + 0.075 * i, 0.06)) },
  dragonbean: { one: "dragon tongue bean", many: "dragon tongue beans", shape: 86, tall: 0.55, wide: 0.5, gap: 0.5, cols: 4, leaf: "#84c468", fruit: 86, colors: ["#fbeb9c"], season: [4.5, 5.8, 6, 9.2, 9.8],
    at: (s) => ring(5, (i) => around(s * 7 + i * 2.4, 0.19, 0.25 + 0.045 * i, 0.055)) },
  cranberrybean: { one: "cranberry bean", many: "cranberry beans", shape: 87, tall: 2.0, wide: 0.5, gap: 0.6, cols: 3, leaf: "#84bc68", fruit: 87, colors: ["#fbe6d0"], season: [4.5, 6, 6.3, 9.4, 9.9],
    at: (s) => ring(6, (i) => around(s * 6 + i * 2.4, 0.17, 0.45 + 0.25 * i, 0.06)) },
  runnerbean: { bySize: true, one: "scarlet runner bean", many: "scarlet runner beans", shape: 88, tall: 2.1, wide: 0.55, gap: 0.6, cols: 3, leaf: "#66ac58", fruit: 88, colors: ["#b8e47c"], season: [4.4, 6, 6.2, 9.2, 9.8],
    at: (s) => ring(6, (i) => around(s * 6 + i * 2.4, 0.18, 0.55 + 0.25 * i, 0.07)) },
  longbean: { one: "yardlong bean", many: "yardlong beans", shape: 89, tall: 2.0, wide: 0.55, gap: 0.7, cols: 3, leaf: "#5cb068", fruit: 89, colors: ["#d0f0a0", "#d0f0a0", "#ac3450"], season: [4.7, 6.3, 6.6, 9.2, 9.8],
    at: (s) => ring(5, (i) => around(s * 6 + i * 2.4, 0.18, 0.95 + 0.2 * i, 0.115)) },
  habanero: { one: "habanero", many: "habaneros", shape: 90, tall: 0.75, wide: 0.56, gap: 0.6, cols: 3, leaf: "#7cc45a", fruit: 90, colors: ["#ff9a38", "#f0503c", "#ffc890", "#9a5a48"], season: [4.5, 6.5, 6.7, 9.4, 9.9],
    at: (s) => ring(6, (i) => around(s * 8 + i * 1.9, 0.15, 0.27 + 0.065 * i, 0.044)) },
  cayenne: { one: "cayenne pepper", many: "cayenne peppers", shape: 91, tall: 0.85, wide: 0.56, gap: 0.6, cols: 3, leaf: "#68b45c", fruit: 91, colors: ["#ee4438", "#ee4438", "#ffc83c", "#9860b8"], season: [4.5, 6.5, 6.7, 9.4, 9.9],
    at: (s) => ring(6, (i) => around(s * 8 + i * 1.9, 0.17 - 0.04 * (i % 2), 0.3 + 0.075 * i, 0.041)) },
  shishito: { bySize: true, one: "shishito pepper", many: "shishito peppers", shape: 92, tall: 0.75, wide: 0.56, gap: 0.6, cols: 3, leaf: "#62b058", fruit: 92, colors: ["#9cdc54"], season: [4.5, 6.5, 6.7, 9.4, 9.9],
    at: (s) => ring(6, (i) => around(s * 8 + i * 1.9, 0.15, 0.26 + 0.067 * i, 0.036)) },
  poblano: { bySize: true, one: "poblano pepper", many: "poblano peppers", shape: 93, tall: 0.95, wide: 0.62, gap: 0.6, cols: 3, leaf: "#84c464", fruit: 93, colors: ["#2f6c3a", "#2f6c3a", "#a83438"], season: [4.5, 6.5, 6.7, 9.4, 9.9],
    at: (s) => ring(5, (i) => around(s * 8 + i * 2.1, 0.17, 0.31 + 0.09 * i, 0.066)) },
  thaichili: { one: "Thai chili", many: "Thai chilies", shape: 94, tall: 0.5, wide: 0.5, gap: 0.6, cols: 3, leaf: "#6cbc58", fruit: 94, colors: ["#f0443c", "#ff9a3c", "#9c62b8"], season: [4.5, 6.5, 6.7, 9.4, 9.9],
    at: (s) => ring(6, (i) => around(s * 8 + i * 1.9, 0.2 - 0.1 * (i % 2), 0.45 + 0.07 * (i % 2) + 0.01 * i, 0.038)) },
  marigold: { one: "marigold", many: "marigolds", shape: 43, tall: 0.42, wide: 0.42, gap: 0.44, cols: 5, leaf: "#82c25e", fruit: 43, colors: ["#fba63c", "#f0803c", "#fbd850", "#fdf0cc"], season: [4.5, 5.5, 5.5, 9.9, 10.4],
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
