// Browsers do not say how fast a device is, so time real frames and adapt.
export const LEVELS = [
  { name: "light", fps: 30, maxDpr: 1, rich: false, cell: [8, 13], smallCell: [7, 11] },
  { name: "medium", fps: 60, maxDpr: 1.5, rich: true, cell: [5.4, 9.4], smallCell: [5, 8.7] },
  { name: "full", fps: 60, maxDpr: 2, rich: true, cell: [3.34, 6], smallCell: [3.3, 6] },
  { name: "ultra", fps: 60, maxDpr: 2, rich: true, cell: [3, 5.5], smallCell: [3, 5.5] },
];
const WINDOW = 75;

export class AutoQuality {
  constructor(allowUltra = false) {
    this.level = 1;
    this.ceiling = LEVELS.findIndex((level) => level.name === (allowUltra ? "ultra" : "full"));
    this.reset();
  }

  // Skip the first frames after any change: resizing and compiling are not typical.
  reset() {
    this.frames = [];
    this.skip = 12;
  }

  // gap: milliseconds between drawn frames. Returns true when the level changed.
  sample(gap) {
    if (this.skip-- > 0 || gap > 400) return false;
    this.frames.push(gap);
    if (this.frames.length < WINDOW) return false;
    const target = 1000 / LEVELS[this.level].fps;
    const slow = this.frames.filter((g) => g > target * 1.45).length / WINDOW;
    this.frames = [];
    if (slow > 0.25 && this.level > 0) {
      this.level--;
      this.ceiling = this.level; // do not bounce back up to a level that failed
    } else if (slow < 0.06 && this.level < this.ceiling) {
      this.level++;
    } else {
      return false;
    }
    this.reset();
    return true;
  }
}
