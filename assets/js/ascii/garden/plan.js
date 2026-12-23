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

// centre z: [far left, near left, near right, far right]; "a/b" splits a bed between two crops
const ROWS = [
  [3.4, "pea/zinnia", "kale/marigold", "carrot/kale", "sunflower"],
  [8.1, "roma", "garlic/strawberry", "beet/garlic", "cherry"],
  [12.8, "corn", "raspberry", "strawberry/zinnia", "raspberry"],
  [19.3, null, "cherry/basil", "roma/marigold", null],
  [24.0, null, "banana/carrot", "zucchini/strawberry", null],
  [28.7, null, "raspberry/beet", "cucumber/bell", null],
  [35.8, "sunflower", "rosemary/zinnia", "pumpkin", "corn"],
  [40.5, "corn", "carrot/squash", "marigold/kale", "pumpkin"],
  [45.2, "pumpkin", "kale/bell", "garlic/zinnia", "sunflower"],
  // Beside and behind where you start
  [-1.3, "sunflower/zinnia", "strawberry/garlic", "beet/marigold", "corn"],
  [-6.0, "roma/cherry", "kale/rosemary", "carrot/pea", "raspberry/squash"],
  [-10.7, "corn", "zinnia/bell", "banana/kale", "pumpkin"],
];

export const BEDS = [];
export const PLANTS = [];
const random = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

for (const [z, ...sides] of ROWS) {
  sides.forEach((names, side) => {
    if (!names) return;
    const x = [-FAR, -NEAR, NEAR, FAR][side];
    const inside = z > GLASS.from && z < GLASS.to;
    BEDS.push([x, z]);
    const parts = names.split("/");
    parts.forEach((name, part) => {
      const crop = CROPS[name];
      const room = (2 * BED.length - 0.3) / parts.length;
      const start = z - BED.length + 0.15 + room * part;
      const rows = Math.max(1, Math.floor(room / crop.gap));
      for (let r = 0; r < rows; r++) for (let c = 0; c < crop.cols; c++) {
        const seed = random();
        const across = crop.cols === 1 ? 0 : (c / (crop.cols - 1) - 0.5) * 2 * (BED.width - 0.24);
        PLANTS.push({
          crop, name, inside, seed,
          x: x + across + (random() - 0.5) * 0.1,
          z: start + ((r + 0.5) / rows) * room + (random() - 0.5) * 0.12,
          scale: 1.08 + 0.28 * random(),
          color: crop.colors ? crop.colors[Math.floor(random() * crop.colors.length)] : crop.color,
          slots: crop.at(seed), picked: [], shaken: -99,
        });
      }
    });
  });
}
