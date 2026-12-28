// Only the pointer that started a look gesture can move or release it.
// A second finger can use the walking pad at the same time.
export class LookDrag {
  pointerId = null;
  speed = 0;
  travelled = 0;

  get active() { return this.pointerId !== null; }

  start(event, checkTap) {
    if (this.active) return;
    this.pointerId = event.pointerId;
    this.tap = checkTap ? event : null;
    this.x = event.clientX;
    this.y = event.clientY;
    this.at = event.timeStamp;
    this.speed = this.travelled = 0;
  }

  nearStart(event) {
    return this.tap !== null && Math.hypot(event.clientX - this.tap.clientX, event.clientY - this.tap.clientY) <= 10;
  }

  move(event, radiansPerPixel, roaming) {
    if (event.pointerId !== this.pointerId || this.nearStart(event)) return;
    this.tap = null; // A swipe stays a swipe even if the finger comes back.
    const dx = event.clientX - this.x;
    // Vertical touch movement scrolls the page until the windows are hidden.
    const dy = event.pointerType === "touch" && !roaming ? 0 : event.clientY - this.y;
    const turn = -dx * radiansPerPixel;
    this.speed = turn / Math.max(0.008, (event.timeStamp - this.at) / 1000);
    this.travelled += Math.abs(dx) + Math.abs(dy);
    this.x = event.clientX;
    this.y = event.clientY;
    this.at = event.timeStamp;
    return { turn, pitch: dy * radiansPerPixel };
  }

  release(event, roaming) {
    if (event.pointerId !== this.pointerId) return;
    const up = event.type === "pointerup";
    const tap = up && this.nearStart(event) && event.timeStamp - this.tap.timeStamp < 500;
    // In play the view stops when you let go: one that turns by itself makes some people queasy. Reading keeps its flicks.
    if (!up || roaming || event.timeStamp - this.at > 80) this.speed = 0;
    this.pointerId = this.tap = null;
    return { tap };
  }

  cancel() {
    this.pointerId = this.tap = null;
    this.speed = 0;
  }
}

// A stationary mouse can cross the reach limit as the player walks. Clear
// the hint during motion and query the rendered cards once the view settles.
const HOVER_MS = 60;
export class GardenHover {
  next = 0;

  constructor(ask, show) {
    this.ask = ask;
    this.show = show;
  }

  move(x, y) {
    this.point ??= { after: 0 };
    this.point.x = x;
    this.point.y = y;
    this.refresh();
  }

  refresh() {
    if (this.point) this.point.dirty = true;
  }

  clear() {
    if (!this.point) return;
    this.point = undefined;
    this.show(false);
  }

  frame(now, position, yaw, pitch, height = 0) {
    const point = this.point;
    // Ignore the tiny tail of the walking and scrolling easing curves.
    if (point.position !== undefined && (Math.abs(position - point.position) > 0.0005 ||
        Math.abs(yaw - point.yaw) > 0.0001 || height !== point.height || Math.abs(pitch - point.pitch) > 0.0001)) {
      if (!point.after) this.show(false);
      point.dirty = true;
      point.after = now + HOVER_MS;
    }
    point.position = position;
    point.height = height;
    point.yaw = yaw;
    point.pitch = pitch;
    if (!point.dirty || now < point.after || now < this.next) return;
    const next = now + HOVER_MS;
    this.next = next;
    point.after = 0;
    point.dirty = false;
    this.ask(point.x, point.y, (found) => {
      if (this.point === point && this.next === next && !point.after) this.show(found.length > 0);
    });
  }
}
