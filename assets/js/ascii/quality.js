// Browsers do not say how fast a device is, so time real frames and adapt.
export const LEVELS = [
  { name: "light", fps: 30, maxDpr: 1, rich: false, cell: [8, 13], smallCell: [7, 11] },
  { name: "medium", fps: 60, maxDpr: 1.5, rich: true, cell: [5.4, 9.4], smallCell: [5, 8.7] },
  { name: "full", fps: 60, maxDpr: 2, rich: true, cell: [3.34, 6], smallCell: [3.3, 6] },
  { name: "ultra", fps: 60, maxDpr: 2, rich: true, cell: [3, 5.5], smallCell: [3, 5.5] },
];
const MIN_FPS = 30;

export class AutoQuality {
  constructor(allowUltra = false) {
    this.ceiling = LEVELS.findIndex((level) => level.name === (allowUltra ? "ultra" : "full"));
    this.restart();
  }

  // Give each new scene the best available quality. Avoid bouncing between levels during play.
  restart() {
    this.level = this.ceiling;
    this.reset();
  }

  // Skip the first frames after any change: resizing and compiling are not typical.
  reset() {
    this.frames = 0;
    this.elapsed = 0;
    this.slowWindows = 0;
    this.skip = 12;
  }

  // gap: milliseconds between drawn frames. Returns true when the level changed.
  sample(gap) {
    if (this.level === 0 || this.skip-- > 0) return false;
    this.frames++;
    this.elapsed += gap;
    if (this.elapsed < 1000) return false;

    // Require two consecutive slow seconds. Allow 1 ms for rounding at exactly 30 fps.
    const slow = this.elapsed > this.frames * 1000 / MIN_FPS + 1;
    this.slowWindows = slow ? this.slowWindows + 1 : 0;
    this.frames = 0;
    this.elapsed = 0;
    if (this.slowWindows < 2) return false;

    this.level--;
    this.reset();
    return true;
  }
}
