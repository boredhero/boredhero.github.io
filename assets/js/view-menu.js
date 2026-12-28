// The field of view row in the scene's settings, shown while playing. It starts with what suits the screen, and follows it
// when the window or phone turns, until the visitor picks something. That is kept from one visit to the next.
import { VIEW, usualView } from "./ascii/renderer.js";

const KEEP = "garden-view";
export class ViewMenu {
  constructor(root, changed) {
    this.range = root.querySelector("input");
    this.label = root.querySelector("output");
    this.track = root.querySelector(".view-track");
    this.changed = changed;
    Object.assign(this.range, VIEW);
    this.chosen = this.kept();
    this.range.addEventListener("input", () => this.pick(Number(this.range.value)));
    this.range.addEventListener("change", () => this.save());
    this.range.addEventListener("dblclick", () => { this.pick(null); this.save(); }); // back to what suits the screen
    addEventListener("storage", ({ key }) => { if (key === KEEP) this.pick(this.kept()); }); // picked in another tab
    this.show();
  }
  kept() {
    try {
      const degrees = Number(localStorage.getItem(KEEP));
      return degrees >= VIEW.min && degrees <= VIEW.max ? degrees : null;
    } catch { return null; } // private mode: start with the usual view
  }
  get degrees() { return this.chosen ?? usualView(innerWidth, innerHeight); }
  pick(degrees) {
    this.chosen = degrees;
    this.follow();
  }
  follow() { // the window may have changed shape
    this.show();
    this.changed(this.degrees);
  }
  save() {
    try {
      if (this.chosen === null) localStorage.removeItem(KEEP);
      else localStorage.setItem(KEEP, this.chosen);
    } catch { /* see above */ }
  }
  show() {
    const { degrees } = this;
    if (Number(this.range.value) !== degrees) this.range.value = degrees;
    this.label.textContent = `${degrees}°`;
    this.range.setAttribute("aria-valuetext", `${degrees} degrees`);
    this.track.style.setProperty("--along", (degrees - VIEW.min) / (VIEW.max - VIEW.min));
  }
}
