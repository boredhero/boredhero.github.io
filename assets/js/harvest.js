// The garden's scoreboard: what has been picked since this tab was opened.
import { CROPS as GROWN } from "./ascii/garden/crops.js";
import { DECOR, JOY } from "./ascii/garden/holidays.js";

const CROPS = { ...GROWN, egg: DECOR.egg, joy: JOY };
const KEY = "harvest";
const board = document.querySelector("#harvest");
const list = board.querySelector("ul");
const total = board.querySelector("#harvest-total");
let counts = {};
try { counts = JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch { /* private mode: count without saving */ }

export const picked = () => Object.values(counts).reduce((a, b) => a + b, 0);

export function showBoard(visible) {
  board.hidden = !visible || picked() === 0;
  if (board.hidden) return;
  total.textContent = picked();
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
}

export function add({ picked: id, crop, color, count }, x, y) {
  counts[id] = (counts[id] || 0) + count;
  try { sessionStorage.setItem(KEY, JSON.stringify(counts)); } catch { /* see above */ }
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
