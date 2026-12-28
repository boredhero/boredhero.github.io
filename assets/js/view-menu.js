// The View row in the scene's settings: how wide the garden looks while playing. What is comfortable depends on the
// screen, how far away it is, and the person. Kept from one visit to the next.
import { VIEW } from "./ascii/renderer.js";

const KEEP = "garden-view";
export class ViewMenu {
  constructor(root, changed) {
    this.range = root.querySelector("input");
    this.label = root.querySelector("output");
    this.track = root.querySelector(".view-track");
    Object.assign(this.range, VIEW);
    let kept = null;
    try { kept = localStorage.getItem(KEEP); } catch { /* private mode: start with the usual view */ }
    this.range.value = kept ?? VIEW.usual; // the slider keeps it within its ends
    if (!Number.isFinite(Number(kept ?? VIEW.usual))) this.range.value = VIEW.usual;
    this.range.addEventListener("input", () => { this.show(); changed(this.degrees); });
    this.range.addEventListener("change", () => { try { localStorage.setItem(KEEP, this.degrees); } catch { /* see above */ } });
    this.range.addEventListener("dblclick", () => {
      this.range.value = VIEW.usual;
      for (const type of ["input", "change"]) this.range.dispatchEvent(new Event(type));
    });
    this.show();
  }
  get degrees() { return Number(this.range.value); }
  show() {
    this.label.textContent = `${this.degrees}°`;
    this.range.setAttribute("aria-valuetext", `${this.degrees} degrees`);
    this.track.style.setProperty("--along", (this.degrees - VIEW.min) / (VIEW.max - VIEW.min));
  }
}
