// The garden's layout. You walk along +z; beds line both sides of the path.
import { CROPS } from "./crops.js";

export const BED = { width: 1.15, length: 1.95, height: 0.34 };
export const NEAR = 2.15; // bed centres either side of the path
export const FAR = 5.5;
export const GLASS = { from: 16.4, to: 32.4, half: 3.9 };
export const FENCE = { half: 8.4, from: -14.2, to: 51.4 };
export const DOOR = 0.95;
export const GATE = 1.05; // half the opening in the fence at the cottage door
export const WALK = { from: -1.6, to: 43.5 };

// centre z: [far left, near left, near right, far right]; "a/b" splits a bed between two crops,
// and "a+b+c" mixes several together in drifts, like a kitchen herb bed
const ROWS = [
  [3.4, "polebean/zinnia", "kale/marigold", "carrot/radish", "sunflower"],
  [8.1, "heirloom", "leek/strawberry", "beet/broccoli", "cherry"],
  [12.8, "blackberry/blueberry", "raspberry/redraspberry/goldraspberry", "strawberry/zinnia", "grape"],
  [19.3, "broccoli/kohlrabi", "cherry/oregano+basil+thyme+parsley+mint+basil+chives", "roma/heirloom", "watermelon"],
  [24.0, "scallion/fava", "banana/jalapeno/habanero/cayenne/potato", "zucchini/melon/blueberry", "melon"],
  [28.7, "cranberrybean/dragonbean", "raspberry/goldraspberry/redraspberry/blackberry", "cucumber/bell/sweetpotato", "runnerbean/longbean"],
  [35.8, "thyme+sage+rosemary+lavender+oregano+dill/zinnia", "potato", "pumpkin", "corn"],
  [40.5, "sweetpotato/onion", "carrot/squash", "marigold/kale", "whitepumpkin"],
  [45.2, "polebean/greenbean", "blueberry/bell", "cabbage/zinnia", "poblano/thaichili/sunflower"],
  // Beside and behind where you start
  [-1.3, "sunflower/zinnia", "strawberry/garlic", "beet/marigold", "corn"],
  [-6.0, "roma/cherry", "cabbage/mint+rosemary+chives+sage+parsley+lavender", "romaine/pea", "goldraspberry/redraspberry/squash"],
  [-10.7, "habanero/cayenne/shishito", "greenbean/bell", "onion/kale", "pumpkin"],
];

export const BEDS = [];
export const PLANTS = [];
let along = 0; // vines at the side of a bed so far
const planted = {}; // how many of each crop so far
const random = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

for (const [z, ...sides] of ROWS) {
  sides.forEach((names, side) => {
    if (!names) return;
    const x = [-FAR, -NEAR, NEAR, FAR][side];
    const inside = z > GLASS.from && z < GLASS.to && Math.abs(x) < GLASS.half; // the far beds here run along outside the glass
    BEDS.push([x, z]);
    const parts = names.split("/");
    parts.forEach((name, part) => {
      const mix = name.split("+"), { gap, cols } = mix.length > 1 ? { gap: 0.34, cols: 6 } : CROPS[name];
      const room = (2 * BED.length - 0.3) / parts.length;
      const start = z - BED.length + 0.15 + room * part;
      const rows = Math.max(1, Math.floor(room / gap));
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const seed = random();
        const across = cols === 1 ? 0 : (c / (cols - 1) - 0.5) * 2 * (BED.width - 0.24);
        const kind = mix[Math.floor((r * 1.7 + c) / 1.6) % mix.length], crop = CROPS[kind];
        const count = (planted[kind] = (planted[kind] ?? -1) + 1), tone = crop.colors ? Math.floor(((count * 0.618034) % 1) * crop.colors.length) : 0; // neighbours differ
        const rim = c === 0 || c === cols - 1; // vines fruit along the sides of the bed, where it can be seen and reached
        PLANTS.push({
          crop, name: kind, inside, seed,
          x: x + across + (random() - 0.5) * 0.1,
          z: start + ((r + 0.5) / rows) * room + (random() - 0.5) * 0.12,
          scale: 1.08 + 0.28 * random(),
          color: crop.colors?.[tone] ?? crop.color, leaf: crop.leaves?.[tone] ?? crop.leaf,
          slots: crop.bears && (!rim || (along++ * 0.618034) % 1 >= (crop.bears * cols) / 2) ? [] : crop.at(seed), picked: [], shaken: -99,
        });
      }
    });
  });
}
