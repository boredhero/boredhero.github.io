// Walking controls for a playable scene: WASD or arrow keys, the wheel, and an on-screen pad.
const pad = document.querySelector("#pad");
const hint = document.querySelector("#roam-hint");
const KEYS = {
  KeyW: "forward", KeyS: "back", KeyA: "left", KeyD: "right",
  ArrowUp: "forward", ArrowDown: "back", ArrowLeft: "turnLeft", ArrowRight: "turnRight", KeyQ: "turnLeft", KeyE: "turnRight",
};
const held = new Set();
let active = false;
let glide = 0; // metres still owed from the wheel
let hintTimer = 0;
let hinted = false;

export const roamInput = {
  hurry: false,
  enable(value) {
    active = value;
    held.clear();
    glide = 0;
    pad.hidden = !value;
    clearTimeout(hintTimer);
    hint.hidden = !value || hinted;
    if (value && !hinted) { hinted = true; hintTimer = setTimeout(() => { hint.hidden = true; }, 6000); }
  },
  // [right, forward, turn], each from -1 to 1
  read(step) {
    const on = (name) => (held.has(name) ? 1 : 0);
    let forward = on("forward") - on("back");
    if (Math.abs(glide) > 0.02) {
      forward = Math.max(-1, Math.min(1, forward + Math.sign(glide)));
      glide -= Math.sign(glide) * Math.min(Math.abs(glide), step * 2.3);
    }
    return [on("right") - on("left"), forward, on("turnRight") - on("turnLeft")];
  },
};

addEventListener("keydown", (event) => {
  if (!active) return;
  roamInput.hurry = event.shiftKey;
  const move = KEYS[event.code];
  if (!move || event.ctrlKey || event.metaKey || event.altKey || event.target.matches("select")) return;
  event.preventDefault();
  held.add(move);
  hint.hidden = true;
});
addEventListener("keyup", (event) => { roamInput.hurry = event.shiftKey; held.delete(KEYS[event.code]); });
addEventListener("blur", () => held.clear());
addEventListener("wheel", (event) => {
  if (active && !event.ctrlKey) glide = Math.max(-3, Math.min(3, glide - Math.sign(event.deltaY) * 0.7));
}, { passive: true });

for (const button of pad.querySelectorAll("button")) {
  const move = button.dataset.walk;
  const stop = () => held.delete(move);
  button.addEventListener("pointerdown", (event) => { button.setPointerCapture(event.pointerId); held.add(move); });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) button.addEventListener(type, stop);
  button.addEventListener("contextmenu", (event) => event.preventDefault());
  // Keyboard and switch users: one press is one step.
  button.addEventListener("click", (event) => { if (event.detail === 0) { held.add(move); setTimeout(stop, 350); } });
}
