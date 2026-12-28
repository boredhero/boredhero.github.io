// Browsers do not say how fast a device is, so time real frames and adapt.
export const LEVELS = [
  { name: "light", fps: 30, maxDpr: 1, rich: false, cell: [8, 13], smallCell: [7, 11] },
  { name: "medium", fps: 60, maxDpr: 1.5, rich: true, cell: [5.4, 9.4], smallCell: [5, 8.7] },
  { name: "high", fps: 60, maxDpr: 2, rich: true, cell: [3.34, 6], smallCell: [3.3, 6] },
  { name: "ultra", fps: 60, maxDpr: 2, rich: true, cell: [3, 5.5], smallCell: [3, 5.5], extras: { shapes: true, mirror: true, sway: true } },
];
// What only Ultra adds: characters that fit the shapes they draw, true reflections in puddles, and
// shadows that move with the plants. For testing, ?ultra=shapes,mirror,sway picks which to switch on, and ?ultra= switches them all off
export const EXTRAS = ["shapes", "mirror", "sway"];
const asked = new URLSearchParams(globalThis.location?.search).get("ultra")?.split(",").filter((name) => EXTRAS.includes(name));
if (asked) LEVELS.at(-1).extras = Object.fromEntries(asked.map((name) => [name, true]));
const MIN_FPS = 30;
const WALKING_FPS = 120;

// Measure browser callbacks, including the ones we skip. A late callback
// shouldn't make a fast display look like a slower one.
function walkingMinimum(samples) {
  samples.sort((a, b) => a - b);
  const median = samples[samples.length / 2];
  let total = 0;
  let count = 0;
  for (const gap of samples) {
    if (gap > median + Math.max(2, median / 2)) continue;
    total += gap;
    count++;
  }
  const interval = total / count;
  // Use the fewest whole refreshes that stay within the walking budget.
  // Allow 1% for timestamp rounding near 120 Hz and its multiples.
  const ticks = Math.ceil((1000 / WALKING_FPS) * 0.99 / interval);
  // Half a tick of slack tolerates jitter. Elapsed time includes missed callbacks.
  return ticks > 1 ? (ticks - 0.5) * interval : 0;
}

export class FramePacer {
  constructor(now, walking) {
    this.drawn = now;
    this.walking = walking;
    this.previous = null;
    this.samples = [];
    this.minimum = null;
  }

  // Return elapsed time since the last draw, or zero to skip this callback.
  next(now, fps) {
    const gap = now - this.drawn;
    let minimum = 1000 / fps - 4; // Original background and Light limiter.
    if (this.walking && fps === 60) {
      if (this.previous != null && now > this.previous) this.samples.push(now - this.previous);
      this.previous = now;
      if (this.samples.length === 36) {
        this.minimum = walkingMinimum(this.samples);
        this.samples.length = 0;
      }
      minimum = this.minimum ?? minimum;
    }
    if (gap <= 0 || gap < minimum) return 0;
    this.drawn = now;
    return gap;
  }
}

export class AutoQuality {
  constructor(allowUltra = false) {
    this.ceiling = LEVELS.findIndex((level) => level.name === (allowUltra ? "ultra" : "high"));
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
