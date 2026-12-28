// The garden's scoreboard: everything picked so far, kept from one visit to the next.
import { CROPS as GROWN } from "./ascii/garden/crops.js";
import { DECOR, JOY } from "./ascii/garden/holidays.js";

const CROPS = { ...GROWN, egg: DECOR.egg, joy: JOY };
const KEY = "harvest";
const board = document.querySelector("#harvest");
const list = board.querySelector("ul");
const total = board.querySelector("#harvest-total");
const toggle = board.querySelector("#harvest-toggle");
function load() {
  const saved = JSON.parse(localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY)); // it used to last only as long as the tab
  return Object.fromEntries(Object.entries(saved ?? {}).filter(([, n]) => Number.isSafeInteger(n) && n > 0));
}
let counts = {};
try { counts = load(); } catch { /* private mode: count without saving */ }

// Phones start folded on each visit to the garden, independent of the desktop preference.
let mobile = false, desktopFolded = false;
try { desktopFolded = sessionStorage.getItem("harvest-folded") === "1"; } catch { /* see above */ }
toggle.addEventListener("click", () => {
  const folded = board.classList.toggle("folded");
  updateList();
  if (mobile) return;
  desktopFolded = folded;
  try { sessionStorage.setItem("harvest-folded", folded ? "1" : "0"); } catch { /* see above */ }
});

export function showBoard(visible, compact) {
  const count = Object.values(counts).reduce((a, b) => a + b, 0);
  if (board.hidden || mobile !== compact) board.classList.toggle("folded", compact || desktopFolded);
  mobile = compact;
  board.hidden = !visible || count === 0;
  if (board.hidden) return count; // the scene name can still show the total
  const text = mobile ? `${count} picked` : String(count);
  if (total.textContent !== text) total.textContent = text;
  toggle.disabled = !document.documentElement.classList.contains("bare"); // only the total shows while reading
  updateList();
  return count;
}

// Picks update the total immediately. Sort and build rows only when the
// list can be seen, keeping the existing rows across resizes and toggles.
let dirty = true;
function updateList() {
  const expanded = !toggle.disabled && !board.classList.contains("folded");
  toggle.setAttribute("aria-expanded", expanded);
  if (!expanded || !dirty) return;
  list.replaceChildren(...Object.entries(counts).filter(([id]) => CROPS[id]).sort((a, b) => b[1] - a[1]).map(([id, n]) => {
    const row = document.createElement("li");
    row.style.setProperty("--crop", CROPS[id].color || CROPS[id].colors[0]);
    const name = document.createElement("span");
    name.textContent = n === 1 ? CROPS[id].one : CROPS[id].many;
    const count = document.createElement("b");
    count.textContent = n;
    row.append(name, count);
    return row;
  }));
  dirty = false;
}

export function add({ picked: id, crop, color, count }, x, y) {
  dirty = true;
  try { // another tab may have picked something since. If saving fails, our own count is the larger one
    for (const [crop, n] of Object.entries(load())) counts[crop] = Math.max(n, counts[crop] || 0);
  } catch { /* see above */ }
  counts[id] = (counts[id] || 0) + count;
  try { localStorage.setItem(KEY, JSON.stringify(counts)); } catch { /* see above */ }
  note(`+${count} ${count === 1 ? crop.one : crop.many}`, color, x, y);
}

// A small label that floats up from where the visitor clicked
export function note(text, color, x, y) {
  const label = document.createElement("span");
  label.className = "picked-note";
  label.textContent = text;
  label.style.cssText = `left:${Math.min(innerWidth - 90, Math.max(90, x))}px;top:${y}px;--crop:${color}`;
  label.setAttribute("aria-hidden", "true");
  document.body.append(label);
  setTimeout(() => label.remove(), 1400);
}
