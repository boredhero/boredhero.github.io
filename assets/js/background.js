import { Renderer } from "./ascii/renderer.js";
import { GLYPHS, MARKS, START_TIME } from "./ascii/shaders.js";
import { AutoQuality, FramePacer, LEVELS } from "./ascii/quality.js";
import scenes from "./ascii/scenes/index.js";
import { add, note, showBoard } from "./harvest.js";
import { Calendar } from "./calendar.js";
import { app, arrive, canInstall, installMenu, installRow, watchOffers } from "./install.js";
import { LookDrag, GardenHover } from "./look.js";
import { roamInput } from "./roam.js";
import { Sound } from "./sound.js";
import { SoundMenu } from "./sound-menu.js";
import { ViewMenu } from "./view-menu.js";
import { WeatherMenu } from "./weather-menu.js";

const SWITCH_SECONDS = 1.1;
const root = document.documentElement;
const canvas = document.querySelector("#ascii");
const controls = document.querySelector("#scene-controls");
const nameLabel = document.querySelector("#scene-name");
const switchButton = document.querySelector("#scene-switch"); // the garden app has neither this nor the next one
const nameButton = document.createElement("button"); // on wide windows the name itself switches the animation
nameButton.type = "button";
nameButton.className = "scene-next";
nameButton.title = "Switch animation";
const clearButton = document.querySelector("#scene-clear");
const pauseButton = document.querySelector("#scene-pause");
const supportRow = document.querySelector("#scene-support"); // only while playing
const soundRow = document.querySelector("#scene-sound"); // likewise
const viewRow = document.querySelector("#scene-view"); // and this
const qualitySelect = document.querySelector("#scene-quality");
const qualityLabel = document.createElement("span"); // lies under the list, whose own text is see-through
qualityLabel.className = "scene-value";
qualityLabel.setAttribute("aria-hidden", "true");
const ultraOption = qualitySelect.querySelector('[value="ultra"]');
const dateButton = document.querySelector("#scene-date");
const calendarMenu = document.querySelector("#scene-calendar");
const timeButton = document.querySelector("#scene-time");
const whenMenu = document.querySelector("#scene-when");
const clock = document.querySelector("#scene-clock");
const clockRange = document.querySelector("#clock-range");
const clockLabel = document.querySelector("#clock-label");
const clockStops = clock.querySelectorAll("[data-hour]");
const forecastButton = document.querySelector("#scene-forecast"); // only in the sheet
const weatherBox = document.querySelector("#scene-weather");
const sheet = document.querySelector("#scene-sheet");
const moreButton = document.querySelector("#scene-more");
const showFps = document.querySelector("#show-fps");
const fpsRow = showFps.closest("label");
const speedLabel = document.querySelector("#scene-speed");
const compact = matchMedia("(max-width: 600px), (pointer: coarse) and (max-height: 500px)");
const roomy = matchMedia("(min-width: 800px)"); // the bar has space for the quality and its speed
const ultraDisplay = matchMedia("(min-resolution: 2dppx), (pointer: fine) and (min-resolution: 1.5dppx)");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
// ?scene=garden&hour=19 pins the scene and clock.
const params = new URLSearchParams(location.search);
const speed = { elapsed: 0, frames: 0 };

const state = {
  time: START_TIME, scroll: 0, pointer: [0, 0], pointerOn: 0, dream: Number(params.get("dream") ?? 2), hour: 22, sky: [0, 0, 0, 1], step: 0, turn: 0, pitch: 0, calm: reducedMotion.matches, ripples: new Float32Array(12).fill(-1),
};
let auto;
let renderer;
let current = app ? -1 : scenes.findIndex((s) => s.id === params.get("scene"));
if (current < 0) current = scenes.findIndex((s) => s.id === "garden");
let playing = !reducedMotion.matches;
let silenced = false; // by the pause button. Asking for less motion is not asking for silence
let pointerGoal = [0, 0];
let pointerWanted = 0;
let nextRipple = 0;
let pacer;
let request = 0;

const level = () => {
  const chosen = LEVELS.findIndex((l) => l.name === qualitySelect.value);
  return LEVELS[chosen < 0 ? auto.level : chosen];
};

// Recheck when zooming or moving the window between displays.
function configureQuality() {
  const allowUltra = ultraDisplay.matches;
  if (!allowUltra && qualitySelect.value === "ultra") qualitySelect.value = "high";
  ultraOption.hidden = ultraOption.disabled = !allowUltra;
  auto = new AutoQuality(allowUltra);
  resetSpeed();
  if (renderer && !playing) paint();
}
configureQuality();
ultraDisplay.addEventListener("change", configureQuality);

// The hour to show: the one picked, or the visitor's own clock.
let chosenHour = null; // null follows the clock
function hourNow() {
  if (chosenHour !== null) return chosenHour;
  const now = new Date();
  return params.has("hour") ? Number(params.get("hour")) : now.getHours() + now.getMinutes() / 60;
}
const sound = new Sound();
const soundMenu = new SoundMenu(soundRow, sound);
const viewMenu = new ViewMenu(viewRow, (degrees) => {
  if (!renderer || renderer.degrees === degrees) return;
  renderer.look(degrees);
  auto.reset();
  if (!request) paint();
});
// How far the clock has to turn to reach the hour wanted, the short way round. The light follows smoothly.
let hourGoal = state.hour;
function turnClock(step) {
  if (state.hour === hourGoal) return;
  const left = ((hourGoal - state.hour + 36) % 24) - 12;
  state.hour = Math.abs(left) < 0.01 ? hourGoal : (state.hour + left * (1 - Math.exp(-step * 2.5)) + 24) % 24;
  state.sky = skyFor(state.hour);
}
function setHour(hour, glide) {
  chosenHour = hour;
  hourGoal = hourNow();
  const still = !request;
  if (!glide || still || reducedMotion.matches) turnClock(Infinity);
  auto.reset();
  showHour();
  if (renderer && still) paint();
}
// A choice shows at once, even in a still picture
const weatherMenu = new WeatherMenu(weatherBox, { button: forecastButton, clock: clockRange, changed: () => {
  auto.reset();
  if (renderer && !request) paint();
} });
// One button for both: "Today, now" until something is picked
function labelWhen(time) {
  const date = scenes[current].play?.setDate ? `${dateButton.textContent}, ` : "", text = date + time;
  timeButton.textContent = text[0].toUpperCase() + text.slice(1);
  timeButton.setAttribute("aria-label", `Date and time: ${text}`);
}
const clockFormat = new Intl.DateTimeFormat([], { hour: "numeric", minute: "2-digit" });
function showHour() {
  const hour = hourNow(), now = chosenHour === null;
  const time = clockFormat.format(new Date(2026, 0, 1, Math.floor(hour), Math.floor((hour % 1) * 60 + 0.01)));
  labelWhen(now ? "now" : time);
  clockLabel.textContent = now ? `Now, ${time}` : time;
  if (Number(clockRange.value) % 24 !== hour) clockRange.value = hour; // both ends of the slider are midnight
  clockRange.setAttribute("aria-valuetext", now ? `Now, ${time}` : time);
  for (const stop of clockStops) stop.setAttribute("aria-pressed", stop.dataset.hour === String(chosenHour ?? ""));
  weatherMenu.refresh(scenes[current].play?.weather, state.date ?? new Date(), hour);
}
// Weights for dawn, day, dusk and night.
function skyFor(hour) {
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
  renderer.resize(level(), root.classList.contains("bare"));
  state.nearby = sound.running ? sound.nearby : undefined;
  renderer.draw(state, level());
}

function frame(now) {
  request = requestAnimationFrame(frame);
  const gap = pacer.next(now, level().fps);
  if (!gap) return;
  const step = Math.min(gap, 100) / 1000;
  if (state.roam) scenes[current].play.move(state.roam, roamInput.read(), step, roamInput.hurry);
  if (qualitySelect.value === "auto" && auto.sample(gap)) resetSpeed();
  else showSpeed(gap);
  state.step = step;
  if (playing) state.time += step;
  turnClock(step);
  const ease = 1 - Math.exp(-step * 5);
  const moved = (scrollGoal() - state.scroll) * (1 - Math.exp(-step * 2.5));
  state.scroll += moved;
  look(step, moved);
  if (hover.point) {
    const { roam, scroll, turn, pitch } = state;
    hover.frame(now, roam?.stride ?? scroll * scenes[current].play.walk, roam?.yaw ?? turn, pitch, roam?.y);
  }
  state.pointerOn += (pointerWanted - state.pointerOn) * ease;
  state.pointer = state.pointer.map((v, i) => v + (pointerGoal[i] - v) * ease);
  for (let i = 2; i < 12; i += 3) {
    if (state.ripples[i] >= 0) state.ripples[i] = state.ripples[i] > 4 ? -1 : state.ripples[i] + step;
  }
  if (renderer.mix < 1) renderer.mix = Math.min(1, renderer.mix + step / SWITCH_SECONDS);
  paint();
  if (state.roam) sound.update(now, state, scenes[current].play);
  soundMenu.update(now, playing && !state.calm);
}

// The row says what you are getting. The list under it says what was asked for, which may be Auto.
function labelSpeed(fps) {
  const name = level().name, initial = name[0].toUpperCase();
  const counted = fps != null && (!compact.matches || showFps.checked);
  const text = `${initial}${name.slice(1)}${counted ? ` ${fps} fps` : ""}`;
  if (qualityLabel.textContent !== text) qualityLabel.textContent = text;
  if (!speedLabel.hidden) speedLabel.textContent = `${initial}${fps == null ? "" : ` ${fps}`}`;
}

function resetSpeed() {
  speedLabel.hidden = !compact.matches || !showFps.checked || !state.roam;
  speed.elapsed = 0;
  speed.frames = 0;
  labelSpeed();
}

// Count only frames that passed the renderer's timing check.
function showSpeed(gap) {
  speed.frames++;
  speed.elapsed += gap;
  if (speed.elapsed < 1000) return;
  labelSpeed(Math.round((speed.frames * 1000) / speed.elapsed));
  speed.elapsed = 0;
  speed.frames = 0;
}

function run() {
  cancelAnimationFrame(request);
  request = 0;
  resetSpeed();
  sound.play(Boolean(renderer && state.roam) && !silenced, document.hidden);
  if (!renderer || document.hidden) return;
  if (playing || state.roam) {
    pacer = new FramePacer(performance.now(), Boolean(state.roam));
    auto.reset();
    request = requestAnimationFrame(frame);
  } else {
    renderer.mix = 1;
    state.step = 0;
    paint();
  }
}

function setPlaying(value) {
  playing = value;
  pauseButton.setAttribute("aria-label", playing ? "Pause animation" : "Play animation");
  pauseButton.dataset.playing = playing;
  weatherMenu.play(playing && !state.calm);
  run();
}

// Fullscreen the whole page so the walking pad and controls stay with the canvas.
let gardenFullscreen = false;
async function enterGardenFullscreen() {
  if (!document.fullscreenEnabled || document.fullscreenElement) return;
  try {
    await root.requestFullscreen({ navigationUI: "hide" });
  } catch { return; } // The garden also works in a normal tab.
  gardenFullscreen = document.fullscreenElement === root;
  if (!state.roam) exitGardenFullscreen(); // Show windows may have won the race.
}

async function exitGardenFullscreen() {
  if (!gardenFullscreen || document.fullscreenElement !== root) return;
  gardenFullscreen = false;
  try { await document.exitFullscreen(); } catch { /* the browser may have already exited */ }
}

document.addEventListener("fullscreenchange", () => {
  if (document.fullscreenElement !== root) gardenFullscreen = false;
});

const panels = [whenMenu, calendarMenu, weatherBox, installMenu].filter(Boolean); // each opens over its button
const menuOpen = () => [sheet, ...panels].some((menu) => menu.matches(":popover-open"));
function closeMenus() {
  for (const menu of [...panels, sheet]) if (menu.matches(":popover-open")) menu.hidePopover();
  backToSheet = false; // everything goes
}

// Hides the page's windows so the whole scene can be played with.
function setBare(value, event) {
  if (app && !value && renderer) return; // the app has no page to go back to
  closeMenus();
  root.classList.toggle("bare", value);
  clearButton?.setAttribute("aria-pressed", value);
  if (clearButton) clearButton.textContent = value ? "Show windows" : "Hide windows";
  const { play } = scenes[current];
  if (value && play?.startRoam && renderer) {
    state.roam = play.startRoam({ ...state, turn: 0 });
    state.roam.yaw += state.turn;
    // A pointer click on Hide windows should leave Space free to jump.
    if (event?.detail && document.activeElement === clearButton) clearButton?.blur();
    // Installed, the app already fills the screen. In a tab, the browser's menu has to stay in reach.
    if (!app && (event?.pointerType === "touch" || matchMedia("(pointer: coarse)").matches)) enterGardenFullscreen();
  } else {
    state.roam = undefined;
    state.pitch = 0;
    exitGardenFullscreen();
  }
  state.turn = 0;
  cancelLook();
  roamInput.enable(Boolean(state.roam));
  label();
  run();
}

function label() {
  const { play } = scenes[current];
  if (!app) document.querySelector("#map-credit").hidden = scenes[current].id !== "pittsburgh"; // their licence asks for it
  dateButton.hidden = calendarMenu.hidden = !play?.setDate;
  showHour();
  if (dateRow) dateRow.hidden = dateButton.hidden;
  if (weatherRow) weatherRow.hidden = forecastButton.hidden;
  soundRow.hidden = viewRow.hidden = supportRow.hidden = !state.roam;
  if (installRow) installRow.hidden = !canInstall() || !(play || app);
  root.classList.toggle("playable", Boolean(play));
  if (!play) state.turn = state.pitch = 0;
  if (!play) hover.clear();
  nameButton.setAttribute("aria-label", `${scenes[current].name}. Switch animation`);
  labelHarvest();
  root.style.setProperty("--accent", scenes[current].colors.accent);
}

// A pick only changes the board and the count beside the scene name on small screens.
function labelHarvest() {
  const { name, play } = scenes[current];
  const mobile = compact.matches;
  const small = mobile || innerWidth < 1000;
  const visible = play && (!small || (mobile && root.classList.contains("bare")));
  const count = showBoard(visible, mobile);
  const text = play && small && count ? `${name}: ${count} picked` : name;
  if (nameLabel.textContent !== text) nameLabel.textContent = text;
}

function removeMeadow() {
  const meadow = document.querySelector("#meadow");
  meadow?.takeTap?.();
  meadow?.remove();
}

function fail(error) {
  console.warn("ASCII background unavailable:", error);
  cancelAnimationFrame(request);
  renderer = undefined;
  if (root.classList.contains("bare")) setBare(false);
  canvas.hidden = true;
  controls.hidden = true;
  root.classList.add("no-ascii");
  removeMeadow();
}

async function begin(benchmark) {
  const made = renderer || new Renderer(canvas);
  made.look(viewMenu.degrees);
  if (renderer) { renderer = undefined; made.start(); } // the graphics card was reset: nothing may draw until it is ready again
  // Let the GPU compile while the two font subsets load.
  const fonts = Promise.race([
    document.fonts.load('600 16px "IBM Plex Mono"', GLYPHS.join("") + MARKS.join("")),
    new Promise((resolve) => setTimeout(resolve, 1500)),
  ]);
  made.resize(level());
  const scene = scenes[current];
  // The worker has its own version. Embedders without the attribute use the sibling module.
  const worker = document.querySelector("script[data-foliage]")?.dataset.foliage;
  const prepared = scene.prepareLight?.(worker ? new URL(worker, document.baseURI) : new URL("./foliage-worker.js", import.meta.url));
  try {
    await Promise.all([made.ready(scene, benchmark), fonts]);
    renderer = made;
    renderer.resize(level());
    renderer.scene = undefined;
    renderer.show(scenes[current], true, scene === scenes[current] ? prepared : undefined);
  } finally {
    prepared?.stop();
  }
}

for (const button of [switchButton, nameButton]) button?.addEventListener("click", (event) => {
  current = (current + 1) % scenes.length;
  if (root.classList.contains("bare")) setBare(true, event);
  else { cancelLook(); label(); }
  bringOn(scenes[current]);
});
// The old scene plays on until the new one is ready
async function bringOn(scene) {
  if (!renderer) return;
  try {
    await renderer.ready(scene);
    if (scene !== scenes[current] || renderer.scene === scene) return; // switched again meanwhile
    renderer.show(scene, !playing);
    auto.restart();
    resetSpeed();
    if (!playing) paint();
  } catch (error) { fail(error); }
}
watchOffers(() => { if (renderer) label(); });
pauseButton.addEventListener("click", () => { silenced = playing; setPlaying(!playing); });
showFps.addEventListener("change", () => resetSpeed());
qualitySelect.addEventListener("change", () => {
  auto.restart();
  resetSpeed();
  if (!playing) paint();
});
const calendar = new Calendar(calendarMenu, async (date) => {
  const scene = scenes[current];
  state.date = date ?? undefined;
  const text = date ? new Intl.DateTimeFormat([], { month: "short", day: "numeric" }).format(date) : "Today";
  dateButton.textContent = text;
  dateButton.setAttribute("aria-label", `Date in the garden: ${date ? text : "today"}`);
  showHour();
  if (!renderer || !scene.play?.setDate) return;
  scene.play.setDate(date);
  try {
    await renderer.ready(scene); // other plants may be growing now
    if (scene !== scenes[current] || (state.date ?? null) !== date) return; // another day was picked meanwhile
    renderer.show(scene, !playing); // scrambles from one season into the next
    auto.reset();
    if (!playing) paint();
  } catch (error) { fail(error); }
});
// Dragging follows the finger. The buttons turn the clock smoothly instead.
clockRange.addEventListener("input", () => setHour(Number(clockRange.value) % 24, false));
for (const stop of clockStops) stop.addEventListener("click", () => setHour(stop.dataset.hour === "" ? null : Number(stop.dataset.hour), true));
// Menus open over their button and clear of the controls, which may have wrapped.
// On small screens the calendar and the weather take the place of the sheet they were opened from.
for (const [menu, button] of [[calendarMenu, dateButton], [weatherBox, forecastButton], [sheet, moreButton], [whenMenu, timeButton], [installMenu, moreButton]]) menu?.addEventListener("beforetoggle", (event) => {
  if (event.newState !== "open") return;
  if (menu === sheet && compact.matches) { sheet.style.cssText = ""; return; } // the stylesheet places it on small screens
  const at = (compact.matches ? sheet : button).getBoundingClientRect(), right = root.clientWidth - at.right;
  if (compact.matches && root.classList.contains("bare")) menu.style.cssText = `right:${right}px;top:${at.top}px;bottom:auto;max-height:${innerHeight - at.top - 8}px`;
  else {
    const above = compact.matches ? at.bottom : controls.getBoundingClientRect().top - 8;
    menu.style.cssText = `right:${Math.max(compact.matches ? 0 : 16, right)}px;top:auto;bottom:${innerHeight - above}px;max-height:${above - 8}px`;
  }
  if (menu === calendarMenu || menu === whenMenu) calendar.open();
});
for (const menu of [calendarMenu, whenMenu]) menu.addEventListener("toggle", (event) => { if (event.newState === "open") calendar.focus(); });
for (const menu of [weatherBox, whenMenu]) menu.addEventListener("toggle", (event) => {
  weatherMenu.show(event.newState === "open");
  if (menu === weatherBox && event.newState === "open") weatherMenu.focus();
});
// Leaving the calendar or the weather leads back to the sheet, which hides behind them. A tap outside would close both.
let backToSheet = false;
for (const menu of [calendarMenu, weatherBox]) {
  menu.addEventListener("beforetoggle", (event) => { backToSheet = event.newState === "closed" && compact.matches && sheet.matches(":popover-open"); });
  menu.addEventListener("toggle", (event) => {
    if (event.newState === "closed" && backToSheet && compact.matches && !sheet.matches(":popover-open")) sheet.showPopover();
    if (event.newState === "closed" && sheet.matches(":popover-open") && (document.activeElement === document.body || menu.contains(document.activeElement))) (menu === calendarMenu ? dateButton : forecastButton).focus({ preventScroll: true });
    backToSheet = false;
  });
}
sheet.addEventListener("toggle", (event) => soundMenu.toggle(event.newState === "open"));
reducedMotion.addEventListener("change", () => { state.calm = reducedMotion.matches; silenced = false; setPlaying(!state.calm); });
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
  if (scenes[current].play) return;
  state.ripples.set([...pointerGoal, 0], nextRipple * 3);
  nextRipple = (nextRipple + 1) % 4;
}, { passive: true });
// Drag or swipe sideways to look around. Vertical swipes are left to the browser.
const onScene = (target) => !target.closest?.("a, button, select, .window, .bar, .scene-controls, #pad, footer");
// iPhone Safari can report a tap's click as a mouse click (WebKit 282988).
// Match Safari's Version token here since Chrome on iOS also ends in Safari/.
const iphoneSafari = /\(iPhone;.*\) Version\/[\d.]+ Mobile\/\S+ Safari\/[\d.]+$/.test(navigator.userAgent);
let safariTouch = false;
const drag = new LookDrag();
function cancelLook() {
  drag.cancel();
  root.classList.remove("looking");
}
addEventListener("blur", cancelLook);
document.addEventListener("visibilitychange", cancelLook);
const widest = () => scenes[current].play?.widest || 0;
const swing = (by) => { if (state.roam) state.roam.yaw += by; else state.turn = Math.max(-widest(), Math.min(widest(), state.turn + by)); };
addEventListener("pointerdown", (event) => {
  if (drag.active) return;
  safariTouch = iphoneSafari && event.pointerType === "touch" && scenes[current].id === "garden";
  drag.travelled = 0;
  if (!renderer || !widest() || event.button !== 0 || !onScene(event.target)) return;
  drag.start(event, safariTouch && event.isPrimary && !closing);
}, { passive: true });
addEventListener("pointermove", (event) => {
  if (!drag.active || !renderer) return;
  const { focal, highest } = scenes[current].play;
  const delta = drag.move(event, renderer.dpr / renderer.scale / focal, state.roam);
  if (!delta) return;
  state.pitch = Math.max(-highest, Math.min(highest, state.pitch + delta.pitch));
  root.classList.toggle("looking", drag.travelled > 6);
  swing(delta.turn);
  if (!playing) paint();
}, { passive: true });
const letGo = (event) => {
  const released = drag.release(event, state.roam);
  if (!released) return;
  root.classList.remove("looking");
  if (released.tap) pressScene(event);
};
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  addEventListener(type, letGo, { passive: true });
}
// Glide after a flick, and face forward again as you walk on.
function look(step, moved) {
  if (drag.active) return;
  if (Math.abs(drag.speed) > 0.01) { swing(Math.max(-3, Math.min(3, drag.speed)) * step); drag.speed *= Math.exp(-step * 4); }
  const settle = Math.exp(-Math.abs(moved) * (scenes[current].play?.walk || 0) * 0.45);
  state.turn *= settle;
  if (!state.roam) state.pitch *= settle;
}

// Playing in a scene.
const REACH = { mouse: 8, touch: 20 }; // forgiveness in pixels
const aim = (event) => [event.clientX, event.clientY, event.pointerType === "touch" ? REACH.touch : REACH.mouse];
addEventListener("click", (event) => {
  // Safari touch was handled or ruled out on release. Keep keyboard clicks.
  if ((safariTouch && event.detail !== 0) || drag.travelled > 6) return;
  pressScene(event);
});
function pressScene(event) {
  const { play } = scenes[current];
  if (!renderer || closing || !onScene(event.target)) return;
  if (!play) { setBare(!root.classList.contains("bare")); return; } // nothing to pick here: a tap clears the view, another brings the page back
  const result = play.press(renderer.under(...aim(event)));
  if (result?.petted) note(`Percy ${result.petted}`, "#ffb072", event.clientX, event.clientY);
  if (result?.counted) note(result.counted, "#ffd878", event.clientX, event.clientY - 26);
  if (result?.wished) note("Make a wish", "#ffd878", event.clientX, event.clientY - 26);
  if (result?.picked) {
    add(result, event.clientX, event.clientY);
    sound.pluck();
    hover.refresh();
  }
  // The way into the game: press anywhere in the garden while reading, and the page falls away.
  // A stray click in the garden shouldn't bring the page back.
  if (play.startRoam && !root.classList.contains("bare")) setBare(true, event);
  else if (result?.picked) labelHarvest();
  if (result && !playing) paint();
}
const hover = new GardenHover(
  (x, y, done) => renderer.under(x, y, REACH.mouse, done),
  (active) => root.classList.toggle("can-pick", active),
);
addEventListener("pointermove", (event) => {
  if (!renderer || !scenes[current].play || event.pointerType === "touch") return;
  if (onScene(event.target)) hover.move(event.clientX, event.clientY);
  else hover.clear();
}, { passive: true });
// Small screens keep only the essentials out; the rest moves into a sheet.
let dateRow, weatherRow;
function arrange() {
  closeMenus();
  const fill = (...rows) => sheet.replaceChildren(...rows.filter(Boolean)); // some pages have fewer
  const row = document.createElement("label");
  const onBar = roomy.matches && !compact.matches;
  row.className = onBar ? "scene-speeds" : "";
  controls.querySelector(":scope > .scene-speeds")?.remove();
  row.append(...(onBar ? [] : ["Quality"]), qualityLabel, qualitySelect);
  timeButton.hidden = compact.matches;
  for (const part of [calendarMenu, clock, weatherBox]) part.removeAttribute("style");
  if (compact.matches) {
    nameButton.remove();
    dateRow = document.createElement("label");
    dateRow.append("Date", dateButton);
    weatherRow = document.createElement("label");
    weatherRow.append("Weather", forecastButton);
    calendarMenu.popover = weatherBox.popover = "auto"; // too tall to share the sheet, so they open over it
    controls.prepend(timeButton);
    if (clearButton) pauseButton.before(clearButton);
    moreButton.before(weatherBox, calendarMenu);
    fill(nameLabel, switchButton, clock, dateRow, weatherRow, row, fpsRow, viewRow, soundRow, installRow, supportRow); // you can watch the sky while you drag
  } else {
    dateRow = weatherRow = undefined;
    for (const button of [dateButton, forecastButton, switchButton]) button?.remove(); // the name and one button for both do their work here
    for (const part of [calendarMenu, weatherBox]) part.removeAttribute("popover");
    whenMenu.replaceChildren(calendarMenu, clock, weatherBox);
    nameButton.replaceChildren(nameLabel);
    controls.prepend(app ? nameLabel : nameButton); // the app has nothing to switch to
    moreButton.before(timeButton, ...(onBar ? [row] : []));
    fill(clearButton, onBar ? undefined : row, viewRow, soundRow, installRow, supportRow);
  }
}
arrange();
for (const size of [compact, roomy]) size.addEventListener("change", () => { arrange(); label(); resetSpeed(); });
// A tap that only closes the sheet must not also pick something.
let closing = false;
addEventListener("pointerdown", () => { closing = menuOpen(); }, { capture: true, passive: true });

addEventListener("click", (event) => { if (event.target.closest?.('a[href^="#"]') && root.classList.contains("bare")) setBare(false); }); // includes the skip link
clearButton?.addEventListener("click", (event) => setBare(!root.classList.contains("bare"), event));
addEventListener("keydown", (event) => { if (event.key === "Escape" && !menuOpen() && root.classList.contains("bare")) setBare(false); });
addEventListener("resize", () => { for (const menu of compact.matches ? panels : [...panels, sheet]) if (menu.matches(":popover-open")) menu.hidePopover(); viewMenu.follow(); if (renderer) label(); });

for (const type of ["pointerup", "pointercancel"]) {
  addEventListener(type, (event) => { if (event.pointerType !== "mouse") pointerWanted = 0; }, { passive: true });
}
for (const type of ["pointerup", "click", "keydown"]) addEventListener(type, () => sound.gesture(), { passive: true }); // after everything that may start play
root.addEventListener("pointerleave", () => { pointerWanted = 0; hover.clear(); });

canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); cancelLook(); cancelAnimationFrame(request); });
canvas.addEventListener("webglcontextrestored", async () => { try { await begin(); run(); } catch (error) { fail(error); } });

async function boot() {
  let benchmark;
  if (params.get("benchmark") === "1") {
    try {
      const url = document.querySelector("script[data-benchmark]").dataset.benchmark;
      const { startBenchmark } = await import(new URL(url, document.baseURI).href);
      benchmark = startBenchmark(canvas, level().name, qualitySelect.value === "auto", import.meta.url);
    } catch {
      console.warn("Garden benchmark unavailable");
    }
  }
  try {
    await begin(benchmark);
    hourGoal = hourNow();
    turnClock(Infinity);
    showHour();
    setInterval(() => { hourGoal = hourNow(); if (!request) turnClock(Infinity); showHour(); }, 60_000);
    state.scroll = scrollGoal();
    label();
    benchmark?.drawing();
    paint();
    benchmark?.sample(renderer, level(), playing);
    new ResizeObserver(() => { if (renderer && !playing) paint(); }).observe(canvas);
    controls.hidden = false;
    nameButton.disabled = scenes.length < 2;
    if (switchButton) switchButton.hidden = nameButton.disabled;
    canvas.classList.add("ready");
    const tap = document.querySelector("#meadow")?.takeTap?.();
    if (app) {
      setBare(true);
      arrive(() => {
        if (compact.matches) sheet.showPopover(); // the menu takes its place
        installMenu.showPopover();
      });
    } else if (tap && !document.hidden && scenes[current].play?.startRoam && onScene(tap.target)) {
      setBare(true, tap);
    }
    // Let the canvas fade over the meadow. With reduced motion there is no transition.
    Promise.allSettled(canvas.getAnimations().map((animation) => animation.finished)).then(removeMeadow);
    setPlaying(playing);
  } catch (error) {
    benchmark?.failed();
    fail(error);
  }
}
// Let the text paint first; shader compilation can wait a frame.
requestAnimationFrame(() => setTimeout(boot, 0));
