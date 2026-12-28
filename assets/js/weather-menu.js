// The garden's weather controls: a kind to pick, and a pad to drag for its wind and strength.
// The weather in the pad is written in characters, like the garden's own.

const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const SPELLS = { cloudy: "#77717f", fog: "#b9b2be", rain: "#579ff2", storm: "#a672ff", snow: "#ffffff" }; // clear shows nothing

// The day's forecast as a strip of colour for the time slider, or "none" for a clear day
export function strip(forecast, date, spell = 3) {
  const colors = Array.from({ length: 24 / spell }, (_, i) => SPELLS[forecast(date, i * spell).kind] ?? "transparent");
  if (colors.every((color) => color === "transparent")) return "none";
  return `linear-gradient(90deg, ${colors.map((color, i) => `${color} ${(i * spell) / 0.24}% ${((i + 1) * spell) / 0.24}%`).join(", ")})`;
}

// Where a key takes the pad: { axis, value }, or nothing for a key that is not the pad's
export function step(key, shift, axis, { wind, strength }) {
  const by = shift ? 0.2 : 0.05;
  const [to, change] = { ArrowLeft: ["wind", -by], ArrowRight: ["wind", by], ArrowDown: ["strength", -by], ArrowUp: ["strength", by], PageDown: ["strength", -0.2], PageUp: ["strength", 0.2], Home: [axis, -1], End: [axis, 1] }[key] ?? [];
  return to && { axis: to, value: clamp(Math.round(((to === "wind" ? wind : strength) + change) * 20) / 20) };
}

// The weather after a button is pressed. The strength is kept through clear skies, where it does nothing.
export function pick(kind, now, auto) {
  if (kind === "auto") return null;
  if (!auto || kind === now.kind) return { ...now, kind };
  return { kind, strength: clamp(now.strength, 0.35, 0.75), wind: kind === "storm" ? Math.max(0.5, now.wind) : now.wind }; // from a forecast it should show
}

// Lightning, a row at a time. Each slash starts where the one above it ended.
export function bolt(seed, rows) {
  let column = 0, last;
  return Array.from({ length: rows }, (_, i) => {
    const char = chance(seed * 31 + i, 9) < 0.62 ? "/" : "\\";
    if (last === char) column += char === "/" ? -1 : 1;
    last = char;
    return { char, column };
  });
}

const chance = (i, n) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); }; // 0 to 1, always the same
const INK = { rain: "#8cc4ff", snow: "#fff6e4", fog: "#d8c5dc", cloud: "#d8c5dc", bolt: "#ffe78a", sun: "#ffd75e" };
const CLOUD = ["  .--~.  ", " (     )-.", "(  ~  -   )", " `~--~--~' "];
const SUN = [" \\ | / ", " -(~)- ", " / | \\ "];
const LINE = 14, EDGE = 14; // pixels a row, and how far things run past the edge before they come round

// Everything in the pad as { text, x, y, ink, alpha }. gone: how far it has fallen and blown, and the seconds so far
export function sprites({ kind, strength, wind }, gone, size, column = 7.8, night = false) {
  const all = [], span = size + 2 * EDGE, wrap = (v, room = span) => ((v % room) + room) % room;
  const put = (text, x, y, ink, alpha = 1) => all.push({ text, x, y, ink, alpha });
  const art = (lines, x, y, ink, alpha) => lines.forEach((line, i) => put(line, x, y + i * LINE, ink, alpha));
  if (kind === "clear" && !night) art(SUN, size - 7 * column - 12, 20, INK.sun);
  if (kind === "clear" && night) for (let i = 0; i < 14; i++) put("·+*"[i % 3], chance(i, 1) * size, 10 + chance(i, 2) * size * 0.7, INK.snow, 0.5 + 0.5 * Math.sin(gone.time * 1.3 + i * 2) ** 2);
  if (kind === "cloudy") {
    const room = size + 12 * column;
    for (let i = 0; i < Math.round(2 + 5 * strength); i++) art(CLOUD, wrap([0.85, 0.35, 0.6, 0.1, 0.95, 0.45, 0.2][i] * room - gone.blown * (0.3 + 0.1 * chance(i, 3)), room) - 11 * column, 18 + [0, 38, 80, 74, 112, 122, 8][i], INK.cloud, 0.65 + 0.35 * chance(i, 4));
  }
  if (kind === "rain" || kind === "storm") {
    const char = wind < 0.2 ? "|" : "/";
    for (let i = 0; i < Math.round(12 + 88 * strength); i++) {
      const pace = 0.75 + 0.5 * chance(i, 3); // nearer drops are quicker, and brighter
      put(char, wrap(chance(i, 1) * span - gone.slid * pace) - EDGE, wrap(chance(i, 2) * span + gone.fallen * pace) - EDGE, INK.rain, 0.15 + pace * 0.6);
    }
  }
  if (kind === "storm") {
    const beat = 5.5 - 2.5 * strength, strike = Math.floor(gone.time / beat), since = gone.time - strike * beat;
    if (since < 0.9) bolt(strike + 1, 9).forEach(({ char, column: at }, row) => put(char, size * (0.35 + 0.4 * chance(strike, 5)) + at * column, 12 + row * LINE, INK.bolt, 1 - since / 0.9));
  }
  if (kind === "snow") for (let i = 0; i < Math.round(10 + 74 * strength); i++) {
    const pace = 0.6 + 0.8 * chance(i, 3), sway = 5 * Math.sin(gone.time * (0.6 + chance(i, 4)) + i);
    put("*+·"[i % 3], wrap(chance(i, 1) * span - gone.slid * pace + sway) - EDGE, wrap(chance(i, 2) * span + gone.fallen * pace) - EDGE, INK.snow, 0.35 + pace * 0.45);
  }
  if (kind === "fog") for (let i = 0; i < Math.round(10 + 44 * strength); i++) {
    const room = size + 8 * column, row = (i * 5) % 12;
    put(["~~-~", "-~~", "~-~~~-", "~~"][i % 4], wrap(chance(i, 1) * room - gone.blown * (0.35 + 0.06 * (row % 5)), room) - 7 * column, 14 + row * LINE + 2 * Math.sin(gone.time * 0.5 + row), INK.fog, 0.25 + 0.5 * chance(i, 2));
  }
  if (kind !== "fog") for (let i = 0; i < Math.round(9 * wind - 1); i++) { // the wind itself
    const room = size + 8 * column;
    put(["-~~-", "~-", "~~~--"][i % 3], wrap(chance(i, 6) * room - gone.blown * (1.2 + chance(i, 7)), room) - 6 * column, 14 + chance(i, 8) * (size - 20), INK.cloud, 0.5);
  }
  return all;
}

// How fast it falls and blows, in pixels a second
export function pace({ kind, strength, wind }) {
  const falls = kind === "snow" ? 16 + 22 * strength : 130 + 70 * strength + 110 * wind;
  return { fallen: falls, slid: kind === "snow" ? 3 + 110 * wind ** 1.5 : wind < 0.2 ? 0 : falls * (0.2 + 0.4 * wind), blown: 5 + 90 * wind ** 1.4 };
}

export class WeatherMenu {
  // button opens it on small screens, clock is the slider with the forecast under it. changed() is called after a choice
  constructor(root, { button, clock, changed }) {
    Object.assign(this, { root, button, clock, changed, shown: false, playing: false, request: 0 });
    this.label = root.querySelector("#weather-label");
    this.kinds = root.querySelectorAll("[data-kind]");
    this.pad = root.querySelector("#weather-pad");
    this.canvas = this.pad.querySelector("canvas");
    this.inputs = { wind: root.querySelector("#weather-wind"), strength: root.querySelector("#weather-strength") };
    this.words = Object.fromEntries(["name", "strength", "wind"].map((name) => [name, root.querySelector(`[data-word="${name}"]`)]));
    this.gone = { fallen: 0, slid: 0, blown: 0, time: 0 };
    for (const kind of this.kinds) kind.addEventListener("click", () => this.choose(pick(kind.dataset.kind, this.now, this.auto)));
    for (const axis in this.inputs) this.inputs[axis].addEventListener("input", () => this.move({ [axis]: this.inputs[axis].value / 100 })); // from a screen reader
    this.pad.addEventListener("keydown", (event) => this.press(event));
    this.pad.addEventListener("mousedown", (event) => event.preventDefault()); // would take the focus from the slider again
    this.pad.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || !event.isPrimary) return;
      this.pointer = event.pointerId;
      this.pad.setPointerCapture(event.pointerId);
      this.inputs.wind.focus({ preventScroll: true });
      this.drag(event);
    });
    this.pad.addEventListener("pointermove", (event) => { if (event.pointerId === this.pointer) this.drag(event); });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) this.pad.addEventListener(type, (event) => { if (event.pointerId === this.pointer) this.pointer = undefined; });
  }
  drag(event) {
    const box = this.canvas.getBoundingClientRect(), inset = parseFloat(getComputedStyle(this.pad).getPropertyValue("--inset"));
    const along = (at, size) => Math.round(clamp((at - inset) / (size - 2 * inset)) * 100) / 100;
    this.move({ wind: along(event.clientX - box.left, box.width), strength: along(box.bottom - event.clientY, box.height) });
  }
  press(event) {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const to = step(event.key, event.shiftKey, event.target === this.inputs.strength ? "strength" : "wind", this.now);
    if (!to) return;
    event.preventDefault();
    if (this.inputs[to.axis].disabled) return;
    this.inputs[to.axis].focus();
    this.move({ [to.axis]: to.value });
  }
  move({ wind = this.now.wind, strength = this.now.strength }) {
    this.choose({ ...this.now, wind, strength: this.now.kind === "clear" ? this.now.strength : strength });
  }
  choose(weather) {
    this.weather.choose(weather);
    this.refresh(this.weather, this.date, this.hour);
    this.changed();
  }
  // weather: the scene's own, if it has any
  refresh(weather, date, hour) {
    // Fresh Date objects for Today still describe the same local day. The
    // strip spans that whole day, while the controls follow one spell.
    const day = date.toDateString(), choice = weather?.chosen();
    const auto = Boolean(weather && !choice);
    const spell = auto ? Math.floor(hour / weather.SPELL) : null;
    const sameStrip = weather === this.weather && day === this.day && auto === this.auto;
    const sameControls = sameStrip && spell === this.spell && choice === this.choice;
    Object.assign(this, { weather, date, hour, day, choice, auto, spell });
    if (!sameStrip) {
      this.root.hidden = this.button.hidden = !weather;
      this.clock.style.setProperty("--forecast", auto ? strip(weather.forecast, date, weather.SPELL) : "none");
    }
    if (!weather) return;
    if (!sameControls) this.updateControls();
    // The pad can switch from sun to stars within a spell, even while paused.
    if (this.shown && !this.request) this.draw();
  }
  updateControls() {
    const { weather, date, hour } = this;
    this.now = { ...weather.weatherAt(date, hour) };
    const { auto, now, inputs } = this, words = weather.describe(now), clear = now.kind === "clear", strength = clear ? 0 : now.strength;
    const text = auto ? `Auto, ${words.name.toLowerCase()}` : `${words.name}, ${words.wind.toLowerCase()}`;
    if (this.label.textContent !== text) this.label.textContent = this.button.textContent = text;
    this.button.setAttribute("aria-label", `Weather: ${text}`);
    for (const name in this.words) this.words[name].textContent = words[name];
    for (const kind of this.kinds) kind.setAttribute("aria-pressed", kind.dataset.kind === (auto ? "auto" : now.kind));
    inputs.wind.value = now.wind * 100;
    inputs.strength.value = strength * 100;
    inputs.strength.disabled = clear;
    inputs.wind.setAttribute("aria-valuetext", `${words.wind}, ${Math.round(now.wind * 100)}%`);
    inputs.strength.setAttribute("aria-valuetext", clear ? words.strength : `${words.strength}, ${Math.round(strength * 100)}%`);
    this.pad.style.setProperty("--wind", now.wind);
    this.pad.style.setProperty("--strength", strength);
  }
  focus() { this.root.querySelector('[data-kind][aria-pressed="true"]').focus(); }
  // The pad moves only while it can be seen and the scene is playing
  show(shown) { this.shown = shown && !this.root.hidden; this.run(); }
  play(playing) { this.playing = playing; this.run(); }
  run() {
    cancelAnimationFrame(this.request);
    this.request = 0;
    if (!this.shown) return;
    this.draw();
    if (!this.playing) return;
    let last = performance.now(), due = last;
    const frame = (now) => {
      this.request = requestAnimationFrame(frame);
      if (now < due - 2) return; // 30 a second is plenty
      const seconds = clamp((now - last) / 1000, 0, 0.1), speed = pace(this.now);
      due = Math.max(due + 1000 / 30, now);
      last = now;
      for (const way in speed) this.gone[way] += speed[way] * seconds;
      this.gone.time += seconds;
      this.draw();
    };
    this.request = requestAnimationFrame(frame);
  }
  draw() {
    const { canvas } = this, size = canvas.clientWidth, dpr = Math.min(2, devicePixelRatio), pixels = Math.round(size * dpr);
    const ink = this.ink ??= canvas.getContext("2d");
    if (!size || !ink) return;
    if (canvas.width !== pixels) canvas.width = canvas.height = pixels;
    ink.setTransform(dpr, 0, 0, dpr, 0, 0);
    ink.clearRect(0, 0, size, size);
    ink.font = this.font ??= `600 13px ${getComputedStyle(this.pad).fontFamily}`;
    for (const { text, x, y, ink: color, alpha } of sprites(this.now, this.gone, size, 7.8, this.hour < 6 || this.hour >= 20)) {
      ink.globalAlpha = clamp(alpha);
      ink.fillStyle = color;
      ink.fillText(text, x, y);
    }
  }
}
