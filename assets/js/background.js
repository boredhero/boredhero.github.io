import { Renderer } from "./ascii/renderer.js";
import { AutoQuality, LEVELS } from "./ascii/quality.js";
import scenes from "./ascii/scenes/index.js";

const SWITCH_SECONDS = 1.1;
const root = document.documentElement;
const canvas = document.querySelector("#ascii");
const controls = document.querySelector("#scene-controls");
const nameLabel = document.querySelector("#scene-name");
const switchButton = document.querySelector("#scene-switch");
const pauseButton = document.querySelector("#scene-pause");
const qualitySelect = document.querySelector("#scene-quality");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
// ?scene=garden&hour=19 pins the scene and clock; ?debug shows the measured frame rate.
const params = new URLSearchParams(location.search);

const state = {
  time: 40, scroll: 0, pointer: [0, 0], pointerOn: 0, sky: [0, 0, 0, 1], ripples: new Float32Array(12).fill(-1),
};
const auto = new AutoQuality();
let renderer;
let current = scenes.findIndex((s) => s.id === params.get("scene"));
if (current < 0) current = Math.floor(Math.random() * scenes.length);
let playing = !reducedMotion.matches;
let pointerGoal = [0, 0];
let pointerWanted = 0;
let nextRipple = 0;
let lastDrawn = 0;
let request = 0;

const level = () => {
  const chosen = LEVELS.findIndex((l) => l.name === qualitySelect.value);
  return LEVELS[chosen < 0 ? auto.level : chosen];
};

// Weights for dawn, day, dusk and night from the visitor's own clock.
function skyNow() {
  const now = new Date();
  const hour = params.has("hour") ? Number(params.get("hour")) : now.getHours() + now.getMinutes() / 60;
  const bump = (mid, half) => Math.max(0, 1 - Math.abs(hour - mid) / half);
  const dawn = Math.min(1, bump(6.5, 1.75) * 1.6);
  const dusk = Math.min(1, bump(18.75, 2.25) * 1.6);
  const day = hour > 6.5 && hour < 18.75 ? 1 - Math.max(dawn, dusk) : 0;
  return [dawn, day, dusk, Math.max(0, 1 - dawn - day - dusk)];
}

const scrollGoal = () => {
  const room = root.scrollHeight - innerHeight;
  return room > 0 ? Math.min(1, Math.max(0, scrollY / room)) : 0;
};

function paint() {
  renderer.resize(level());
  renderer.draw(state, level());
}

function frame(now) {
  request = requestAnimationFrame(frame);
  const gap = now - lastDrawn;
  if (gap < 1000 / level().fps - 4) return;
  lastDrawn = now;
  const step = Math.min(gap, 100) / 1000;
  if (qualitySelect.value === "auto") auto.sample(gap);
  state.time += step;
  const ease = 1 - Math.exp(-step * 5);
  state.scroll += (scrollGoal() - state.scroll) * (1 - Math.exp(-step * 2.5));
  state.pointerOn += (pointerWanted - state.pointerOn) * ease;
  state.pointer = state.pointer.map((v, i) => v + (pointerGoal[i] - v) * ease);
  for (let i = 2; i < 12; i += 3) {
    if (state.ripples[i] >= 0) state.ripples[i] = state.ripples[i] > 4 ? -1 : state.ripples[i] + step;
  }
  if (params.has("debug")) showSpeed(now);
  if (renderer.mix < 1) renderer.mix = Math.min(1, renderer.mix + step / SWITCH_SECONDS);
  paint();
}

const speed = { since: 0, frames: 0 };
function showSpeed(now) {
  speed.frames++;
  if (now - speed.since < 1000) return;
  const fps = Math.round((speed.frames * 1000) / (now - speed.since));
  nameLabel.textContent = `${fps} fps ${level().name}`;
  speed.since = now;
  speed.frames = 0;
}

function run() {
  cancelAnimationFrame(request);
  request = 0;
  if (!renderer || document.hidden) return;
  if (playing) {
    lastDrawn = performance.now();
    auto.reset();
    request = requestAnimationFrame(frame);
  } else {
    renderer.mix = 1;
    paint();
  }
}

function setPlaying(value) {
  playing = value;
  pauseButton.setAttribute("aria-label", playing ? "Pause animation" : "Play animation");
  pauseButton.dataset.playing = playing;
  run();
}

function label() {
  nameLabel.textContent = scenes[current].name;
  root.style.setProperty("--accent", scenes[current].colors.accent);
}

function fail(error) {
  console.warn("ASCII background unavailable:", error);
  cancelAnimationFrame(request);
  renderer = undefined;
  canvas.hidden = true;
  controls.hidden = true;
  root.classList.add("no-ascii");
}

function begin() {
  if (renderer) renderer.start();
  else renderer = new Renderer(canvas);
  renderer.resize(level());
  renderer.scene = undefined;
  renderer.show(scenes[current], true);
}

switchButton.addEventListener("click", () => {
  current = (current + 1) % scenes.length;
  label();
  try {
    renderer.show(scenes[current], !playing);
    auto.reset();
    if (!playing) paint();
  } catch (error) { fail(error); }
});
pauseButton.addEventListener("click", () => setPlaying(!playing));
qualitySelect.addEventListener("change", () => { auto.reset(); if (!playing) paint(); });
reducedMotion.addEventListener("change", () => setPlaying(!reducedMotion.matches));
document.addEventListener("visibilitychange", run);

// Passive listeners only: touch must never fight scrolling.
const moveTo = (event) => {
  if (!renderer) return;
  pointerGoal = renderer.toScene(event.clientX, event.clientY);
  if (pointerWanted === 0 && state.pointerOn < 0.05) state.pointer = pointerGoal;
  pointerWanted = 1;
};
addEventListener("pointermove", moveTo, { passive: true });
addEventListener("pointerdown", (event) => {
  if (!renderer || controls.contains(event.target)) return;
  moveTo(event);
  state.ripples.set([...pointerGoal, 0], nextRipple * 3);
  nextRipple = (nextRipple + 1) % 4;
}, { passive: true });
for (const type of ["pointerup", "pointercancel"]) {
  addEventListener(type, (event) => { if (event.pointerType !== "mouse") pointerWanted = 0; }, { passive: true });
}
root.addEventListener("pointerleave", () => { pointerWanted = 0; });

canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); cancelAnimationFrame(request); });
canvas.addEventListener("webglcontextrestored", () => { try { begin(); run(); } catch (error) { fail(error); } });

async function boot() {
  try {
    await Promise.race([document.fonts.load('600 16px "IBM Plex Mono"'), new Promise((r) => setTimeout(r, 1500))]);
    state.sky = skyNow();
    setInterval(() => { state.sky = skyNow(); }, 60_000);
    state.scroll = scrollGoal();
    begin();
    label();
    paint();
    new ResizeObserver(() => { if (renderer && !playing) paint(); }).observe(canvas);
    controls.hidden = false;
    switchButton.hidden = scenes.length < 2;
    canvas.classList.add("ready");
    setPlaying(playing);
  } catch (error) { fail(error); }
}
// Let the text paint first; shader compilation can wait a frame.
requestAnimationFrame(() => setTimeout(boot, 0));
