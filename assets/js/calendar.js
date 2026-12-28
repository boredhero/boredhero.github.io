// The garden's calendar: a month of days, the holidays marked, and a way straight to each season.
// Keys follow the ARIA date picker pattern: arrows move by a day or a week, Home and End along the
// week, Page Up and Page Down by a month, or by a year with Shift. Enter picks.
import { dressing, feast } from "./ascii/garden/holidays.js";

// A little picture for each holiday, one letter to a square
const COLORS = { g: "#63c46c", r: "#ff5c62", y: "#ffd75e", o: "#ff9440", b: "#79b4ff", w: "#fff6e4", p: "#ff9cc8", v: "#b79cff", n: "#a8744e" };
const PICTURES = {
  halloween: "....g....|...gg....|.ooooooo.|ooooooooo|ooyoooyoo|oyyoooyyo|ooooooooo|oyoyyyoyo|.oyyoyyo.",
  christmas: "....y....|....g....|...ggr...|...ggg...|..ygggg..|..gggbg..|.grggggg.|.ggggygg.|....n....",
  easter: "...ppp...|..ppppp..|.ppppppp.|.ywywywy.|.wywywyw.|.bbbbbbb.|.vvvvvvv.|..vvvvv..|...vvv...",
  fourth: "r...w...b|.r..w..b.|..r.w.b..|...rwb...|wwwwywwww|...bwr...|..b.w.r..|.b..w..r.|b...w...r",
  newyear: "....y....|....y....|.y..w..y.|..y.w.y..|yywwwwwyy|..y.w.y..|.y..w..y.|....y....|....y....",
  valentine: ".........|.rrr.rrr.|rrwrrrrrr|rwrrrrrrr|rrrrrrrrr|.rrrrrrr.|..rrrrr..|...rrr...|....r....",
  patrick: "..gg.gg..|..ggggg..|...ggg...|.gg.g.gg.|gggggggg.|gggg.gggg|.gg.g.gg.|....g....|...gg....",
  earth: "...bbb...|.bgggbbb.|.ggggbbg.|bggggbggg|bbggbbggg|bbbgbbbgb|.bbggbbb.|.bbbgbbb.|...bbb...",
  thanks: "...oyo...|.o.nyn.o.|onyoooyno|.onobono.|yonwbwnoy|.onoyono.|..nnrnn..|..nnnnn..|...y.y...",
  lunar: "....y....|...yyy...|..rrrrr..|.rrryrrr.|.rryyyrr.|.rrryrrr.|..rrrrr..|...yyy...|....y....",
  birthday: "..y.y.y..|..r.b.r..|.wwwwwww.|.wpwpwpw.|.ppppppp.|wwwwwwwww|wvwvwvwvw|vvvvvvvvv|vvvvvvvvv",
};
const picture = (name) => {
  const squares = PICTURES[name].split("|").flatMap((row, y) => [...row].map((c, x) => (COLORS[c] ? `<path fill="${COLORS[c]}" d="M${x} ${y}h1v1h-1z"/>` : "")));
  return `<svg viewBox="0 0 9 9" aria-hidden="true" shape-rendering="crispEdges">${squares.join("")}</svg>`;
};

const day = (date, by = 0) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + by);
const key = (date) => date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
// Six weeks that take in the whole month. first: the day a week starts on, 0 for Sunday
export function weeksOf(year, month, first = 0) {
  const lead = (new Date(year, month, 1).getDay() - first + 7) % 7;
  return Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, d) => new Date(year, month, 1 - lead + w * 7 + d)));
}
// A month and day, in whichever year brings it closest to another date
export function closest(to, month, date) {
  const far = (year) => Math.abs(new Date(year, month, date) - to), year = to.getFullYear();
  return new Date([year, year + 1, year - 1].reduce((best, y) => (far(y) < far(best) ? y : best)), month, date);
}
// The same day some months away, or the last of a shorter month
export function turned(date, by) {
  const last = new Date(date.getFullYear(), date.getMonth() + by + 1, 0).getDate();
  return new Date(date.getFullYear(), date.getMonth() + by, Math.min(date.getDate(), last));
}
function firstDay() {
  try {
    const locale = new Intl.Locale(navigator.language);
    return (locale.getWeekInfo?.() ?? locale.weekInfo).firstDay % 7;
  } catch { return 0; }
}

const SEASONS = { spring: [4, 1], summer: [6, 25], autumn: [9, 12], winter: [0, 18] }; // each at its fullest, clear of the holidays

export class Calendar {
  // pick(date) is called with a date, or null for today
  constructor(root, pick) {
    Object.assign(this, { root, pick, chosen: null, first: firstDay() });
    this.title = root.querySelector("#calendar-title");
    this.body = root.querySelector("tbody");
    this.stops = root.querySelectorAll("[data-season]");
    const names = new Intl.DateTimeFormat([], { weekday: "short" }), full = new Intl.DateTimeFormat([], { weekday: "long" });
    root.querySelector("thead tr").append(...weeksOf(2026, 0, this.first)[0].map((date) => {
      const cell = document.createElement("th");
      cell.scope = "col";
      cell.abbr = full.format(date);
      cell.textContent = names.format(date).slice(0, 2);
      return cell;
    }));
    for (const button of root.querySelectorAll("[data-turn]")) button.addEventListener("click", () => this.turn(Number(button.dataset.turn)));
    for (const stop of this.stops) stop.addEventListener("click", () => this.choose(stop.dataset.season ? this.season(stop.dataset.season) : null));
    this.body.addEventListener("click", (event) => { const at = event.target.closest("button"); if (at) this.choose(this.days.get(at)); });
    this.body.addEventListener("keydown", (event) => this.press(event));
    this.open();
  }
  season(name) { return closest(this.at, ...SEASONS[name]); }
  // Shows the month with the chosen day in it
  open() {
    const today = day(new Date());
    if (this.today && key(this.today) === key(today)) return this.move(this.chosen ?? today);
    this.today = today;
    this.at = this.chosen ?? this.today;
    this.draw();
  }
  focus() { this.buttons[this.at.getDate()].focus(); }
  move(date) {
    const previous = this.at;
    this.at = date;
    if (date.getFullYear() !== previous.getFullYear() || date.getMonth() !== previous.getMonth()) return this.draw();

    // Within a month only the keyboard tab stop moves. Selection stays put until a pick.
    if (date.getDate() === previous.getDate()) return;
    this.buttons[previous.getDate()].tabIndex = -1;
    this.buttons[date.getDate()].tabIndex = 0;
  }
  turn(by) { this.move(turned(this.at, by)); }
  choose(date) {
    this.chosen = date && key(date) !== key(this.today) ? date : null;
    this.at = date ?? this.today;
    const inside = this.body.contains(document.activeElement);
    this.draw();
    if (inside) this.focus();
    this.pick(this.chosen);
  }
  press(event) {
    const { at } = this, along = (at.getDay() - this.first + 7) % 7;
    const to = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -along, End: 6 - along }[event.key];
    if (to === undefined && !event.key.startsWith("Page")) return;
    event.preventDefault();
    if (to === undefined) this.turn((event.key === "PageUp" ? -1 : 1) * (event.shiftKey ? 12 : 1));
    else this.move(day(at, to));
    this.focus();
  }
  draw() {
    const { at, today } = this, year = at.getFullYear(), month = at.getMonth(), chosen = key(this.chosen ?? today);
    const title = new Intl.DateTimeFormat([], { month: "long", year: "numeric" }).format(at), name = new Intl.DateTimeFormat([], { weekday: "long", month: "long", day: "numeric", year: "numeric" });
    if (this.title.textContent !== title) this.title.textContent = title;
    this.days = new Map();
    this.buttons = []; // indexed by day number, excluding dates from adjacent months
    this.body.replaceChildren(...weeksOf(year, month, this.first).map((week) => {
      const row = document.createElement("tr");
      row.append(...week.map((date) => {
        const cell = document.createElement("td"), button = document.createElement("button"), holiday = feast(date), id = key(date);
        button.type = "button";
        button.textContent = date.getDate();
        button.tabIndex = id === key(at) ? 0 : -1;
        button.setAttribute("aria-label", [name.format(date), holiday, id === key(today) && "today"].filter(Boolean).join(", "));
        if (id === chosen) cell.setAttribute("aria-selected", "true");
        if (id === key(today)) button.setAttribute("aria-current", "date");
        if (date.getMonth() !== month) button.classList.add("beyond");
        else this.buttons[date.getDate()] = button;
        const dressed = dressing(date); // the garden is decorated, so its days are too
        if (dressed) button.dataset.holiday = dressed;
        if (holiday) {
          button.classList.add("feast");
          button.title = holiday;
          button.insertAdjacentHTML("beforeend", picture(dressed));
        }
        this.days.set(button, date);
        cell.append(button);
        return cell;
      }));
      return row;
    }));
    for (const stop of this.stops) {
      const { season } = stop.dataset;
      stop.setAttribute("aria-pressed", season ? Boolean(this.chosen) && chosen % 10000 === (SEASONS[season][0] + 1) * 100 + SEASONS[season][1] : !this.chosen);
    }
  }
}
