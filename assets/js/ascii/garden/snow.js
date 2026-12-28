// Fresh snow sits on top of the garden's ordinary winter cover. Only today's
// garden keeps a checkpoint. The calendar and pinned test views are temporary.
const KEY = "garden-snow";
const params = new URLSearchParams(location.search);
const pinned = params.has("weather") || params.has("month");

function restore(day) {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved?.day !== day || !Number.isFinite(saved.depth) || saved.depth <= 0 || saved.depth > 1) return 0;
    const age = Date.now() - saved.time;
    // On return, a full cover melts away in an hour.
    if (Number.isFinite(saved.time) && age >= 0) return Math.max(0, saved.depth - age / 3600000);
  } catch { /* storage may be unavailable */ }
  return 0;
}

export class Snowpack {
  depth = 0;
  elapsed = 0;

  select(date, selected) {
    const day = date.getFullYear() * 10000 + 100 * (date.getMonth() + 1) + date.getDate();
    const keep = !selected;
    if (this.day === day && this.keep === keep) return false;
    const changed = this.day !== undefined;
    // Hold today's exact depth across previews, even between checkpoints
    // or with storage disabled. A different real day gets a fresh start.
    if (this.keep) this.today = { day: this.day, depth: this.depth };
    this.day = day;
    this.keep = keep;
    if (!keep) this.depth = 0;
    else if (this.today?.day === day) this.depth = this.today.depth;
    else {
      this.elapsed = 0;
      this.saved = this.depth = pinned ? 0 : restore(day);
    }
    return changed;
  }

  update({ step = 0, time }, { snow, rain }) {
    // Even paused, a roaming camera sends nonzero movement steps.
    this.step = time !== undefined && time === this.time ? 0 : step;
    this.time = time;
    if (this.step <= 0) return this.depth;

    // A heavy fall covers the walk in twelve seconds. Fair weather thaws it
    // over two minutes, while rain washes it away much sooner.
    const thaw = (1 - Math.min(1, snow / 0.08)) / 120 + rain / 15;
    const change = snow / 12 - thaw;
    this.depth = Math.min(1, Math.max(0, this.depth + this.step * change));
    if (!this.keep || pinned) return this.depth;
    this.elapsed += this.step;
    const changed = Math.abs(this.depth - this.saved) >= 0.025 || this.depth === 0 && this.saved > 0;
    if (this.elapsed >= 5 && changed || this.elapsed >= 300 && this.depth > 0) {
      this.elapsed = 0;
      this.saved = this.depth;
      try {
        if (this.depth > 0) localStorage.setItem(KEY, JSON.stringify({ day: this.day, depth: this.depth, time: Date.now() }));
        else localStorage.removeItem(KEY);
      } catch { /* keep playing in memory */ }
    }
    return this.depth;
  }
}

export const pack = new Snowpack();

export const POWDER = `
// Broken powder at the advancing edge of a drift. Use world coordinates so
// the snow stays attached to the bricks as the camera moves.
float powder(vec2 at, float pad, float depth, inout vec4 c) {
  float grain = noise(at * 8.0);
  float blot = 0.72 * noise(at * vec2(2.2, 1.7) + 3.0) + 0.28 * grain;
  float cover = smoothstep(0.76, 1.03, depth + 0.77 * blot);
  if (cover <= 0.0) return 2.0;
  vec4 old = dye, fresh = snowfield(at, pad);
  fresh.x += 0.08 * grain - 0.05 * depth;
  dye = mix(old, dye, cover);
  c.x = mix(c.x, fresh.x, cover);
  if (cover <= 0.5) return 2.0;
  c.yzw = fresh.yzw;
  // Minimum pack for this cell to have held an impression at the time.
  return (0.895 - 0.77 * blot) * uPack / depth;
}`;
