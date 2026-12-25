// The Sound row in the scene's settings: mute, and a volume slider whose track is a level meter written in characters.
const ROWS = 5, CELL = 6; // rows of characters, and pixels across one. The stylesheet sets the same size
const EVERY = 80; // milliseconds between pictures

// Bars of characters, taller to the right, as lines from the top. heard: 0 to 1 for a column, or nothing for a still meter
export function bars(columns, heard) {
  const tall = Array.from({ length: columns }, (_, i) => {
    const full = 1 + ((ROWS - 1) * i) / Math.max(1, columns - 1);
    return Math.max(1, Math.round(heard ? Math.min(ROWS, full * (0.6 + 0.8 * heard(i / columns))) : full));
  });
  return Array.from({ length: ROWS }, (_, row) => tall.map((height) => (height >= ROWS - row ? "=" : " ")).join("")).join("\n");
}

export class SoundMenu {
  constructor(root, sound) {
    Object.assign(this, { root, sound, open: false, due: 0, kept: sound.volume, bins: new Uint8Array(256) });
    this.mute = root.querySelector("#sound-mute");
    this.range = root.querySelector("#sound-volume");
    this.label = root.querySelector("output");
    this.meter = root.querySelector(".sound-meter");
    this.layers = this.meter.querySelectorAll("span");
    this.heard = (along) => { // spread the pitches evenly to the ear
      const at = 1 + Math.floor(120 ** along);
      return Math.min(1, Math.max(this.bins[at], this.bins[at + 1]) / 210);
    };
    this.mute.addEventListener("click", () => { this.sound.set({ muted: !this.sound.muted }); this.sound.save(); this.show(); });
    this.range.addEventListener("input", () => {
      const volume = this.range.value / 100;
      // Dragged down to nothing is off, and turning it on again returns to where the drag began
      this.sound.set(volume ? { volume } : { volume: this.kept, muted: true });
      this.show();
    });
    this.range.addEventListener("change", () => { this.kept = this.sound.volume; this.sound.save(); });
    this.show();
  }
  show() {
    const { muted, volume } = this.sound, now = muted ? 0 : Math.round(volume * 100), text = now ? `${now}%` : "Off";
    this.mute.setAttribute("aria-pressed", muted);
    if (Number(this.range.value) !== now) this.range.value = now;
    this.range.setAttribute("aria-valuetext", text);
    this.label.textContent = text;
    this.meter.style.setProperty("--volume", now / 100);
    if (this.open) this.draw();
  }
  toggle(open) {
    this.open = open && !this.root.hidden;
    if (!this.open) return this.sound.listen(false);
    this.columns = Math.floor(this.meter.clientWidth / CELL);
    this.draw();
  }
  // Called for every frame drawn. It costs nothing while the menu is closed
  update(now, moving) {
    if (!this.open || now < this.due) return;
    this.due = now + EVERY;
    this.draw(moving && this.sound.hear(this.bins) ? this.heard : undefined);
  }
  draw(heard) {
    const text = bars(this.columns, heard);
    if (text === this.text) return;
    this.text = text;
    for (const layer of this.layers) layer.textContent = text;
  }
}
