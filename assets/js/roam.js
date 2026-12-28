// Walking controls for a playable scene: WASD or arrow keys, and an on-screen pad.
const pad = document.querySelector("#pad");
const hint = document.querySelector("#roam-hint");
const KEYS = {
  KeyW: "forward", KeyS: "back", KeyA: "left", KeyD: "right",
  ArrowUp: "forward", ArrowDown: "back", ArrowLeft: "turnLeft", ArrowRight: "turnRight", KeyQ: "turnLeft", KeyE: "turnRight",
};
const held = new Set();
let active = false;
let jump = false;
let hintTimer = 0;
let hinted = false;

export const roamInput = {
  hurry: false,
  enable(value) {
    active = value;
    reset();
    pad.hidden = !value;
    clearTimeout(hintTimer);
    hint.hidden = !value || hinted;
    if (value && !hinted) { hinted = true; hintTimer = setTimeout(() => { hint.hidden = true; }, 6000); }
  },
  // Consume one jump even if the press and release fell between frames.
  read() {
    const on = (name) => (held.has(name) ? 1 : 0);
    const hop = jump;
    jump = false;
    return [on("right") - on("left"), on("forward") - on("back"), on("turnRight") - on("turnLeft"), hop];
  },
};

addEventListener("keydown", (event) => {
  if (!active) return;
  roamInput.hurry = event.shiftKey;
  if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
  if (event.code === "Space" && event.target === document.body) {
    event.preventDefault();
    if (!event.repeat) jump = true;
    hint.hidden = true;
    return;
  }
  const move = KEYS[event.code];
  if (!move || event.target.matches("select, input") || event.code.startsWith("Arrow") && event.target.closest(".scene-calendar")) return;
  event.preventDefault();
  held.add(move);
  hint.hidden = true;
});
addEventListener("keyup", (event) => { roamInput.hurry = event.shiftKey; held.delete(KEYS[event.code]); });
function reset() {
  held.clear();
  jump = roamInput.hurry = false;
}
addEventListener("blur", reset);
document.addEventListener("visibilitychange", reset);

const jumpButton = pad.querySelector("#jump");
jumpButton.addEventListener("pointerdown", (event) => { if (event.button === 0) jump = true; });
jumpButton.addEventListener("click", (event) => { if (event.detail === 0) jump = true; });
jumpButton.addEventListener("contextmenu", (event) => event.preventDefault());

for (const button of pad.querySelectorAll("[data-walk]")) {
  const move = button.dataset.walk;
  const stop = () => held.delete(move);
  button.addEventListener("pointerdown", (event) => { button.setPointerCapture(event.pointerId); held.add(move); });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) button.addEventListener(type, stop);
  button.addEventListener("contextmenu", (event) => event.preventDefault());
  // Keyboard and switch users: one press is one step.
  button.addEventListener("click", (event) => { if (event.detail === 0) { held.add(move); setTimeout(stop, 350); } });
}
