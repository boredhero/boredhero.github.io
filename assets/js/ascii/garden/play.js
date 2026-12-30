// Garden state: what is growing, what is ripe, and what a click does.
import { vineDrips } from "./drips.js";
import { bloomAt } from "./bloom.js";
import { createBrush } from "./brush.js";
import { outdoors } from "./crops.js";
import { FAMILIES, PERCY, PICK_AT, PICKS, SLOTS, family } from "./draw/cards.js";
import { gustTrack } from "./gust.js";
import { JOY, decorations, holiday, yearSeenIn } from "./holidays.js";
import { MARIGOLD_PARTS } from "./draw/marigold.js";
import { DISTANCE, PARTS } from "./draw/zinnia.js";
import { createDrawOrder } from "./order.js";
import { clearPetals, scatter } from "./petals.js";
import { pickTimes } from "./pick-times.js";
import { pollinators } from "./pollinators.js";
import * as percy from "./percy.js";
import { BED, BEDS, DOOR, FENCE, GATE, GLASS, PLANTS as GROWN, WALK } from "./plan.js";
import { pack } from "./snow.js";
import { Tracks } from "./tracks.js";
import { air } from "./weather.js";

export const FOCAL = 1.95;
const COLUMNS = PICK_AT + PICKS / 4; // texels per plant, see fill()
const STATE = 16; // where its size, dryness, last shake and ripeness are in that row
const PLANTS = [...GROWN, ...decorations]; // decorations are drawn and picked like plants
const CAT = PLANTS.length; // Percy's card number
const REACH = 2.5; // metres along the ground to a plant, decoration or Percy
const REGROW = 1800; // seconds from picked to ripe again: time to clear the garden, then a wait
const GREENHOUSE = { size: 1, ripe: 1, dry: 0 };
const NOTHING = { size: 0, ripe: 0, dry: 0 };

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const colors = new Map();
const color = (hex) => colors.get(hex) || colors.set(hex, rgb(hex)).get(hex);
const seconds = () => performance.now() / 1000;
const table = new Float32Array(PLANTS.length * COLUMNS * 4);
const dirty = new Set();
const order = createDrawOrder(PLANTS, (id) => table[id * COLUMNS * 4 + STATE] > 0);
const drips = vineDrips(GROWN, order, id => table[id * COLUMNS * 4 + STATE]);
const brush = createBrush(GROWN, order, id => GROWN[id].crop.tall * table[id * COLUMNS * 4 + STATE]);
let shadowRevision = 0; // growth and harvest change silhouettes, a passing rustle doesn't

// ?month=6.5 pins the season for testing (0 = January).
const pinned = new URLSearchParams(location.search).get("month");
let chosen = null; // a date picked from the calendar, or null for today
export const date = () => chosen ?? new Date();
export function month() {
  if (chosen === null && pinned !== null) return Number(pinned) % 12;
  const now = chosen ?? new Date();
  return now.getMonth() + (now.getDate() - 1) / 31;
}
// Weights for spring, summer, autumn and winter that sum to 1.
export function seasons() {
  const m = month();
  const near = (mid) => { const d = Math.abs(((m - mid + 18) % 12) - 6); return Math.max(0, 1 - Math.max(0, d - 0.9) / 1.2); };
  const w = [near(3.8), near(6.8), near(9.6), near(0.6)];
  const sum = w.reduce((a, b) => a + b, 0) || 1;
  return w.map((v) => v / sum);
}

const lookFrom = (eye, yaw, pitch) => {
  const target = [eye[0] + Math.sin(yaw) * 6, eye[1] + Math.tan(pitch - 0.073) * 6, eye[2] + Math.cos(yaw) * 6];
  return { eye, target, horizon: (FOCAL * (eye[1] - target[1])) / 6 };
};
// While walking the eyes stay level: a view that bobs with each step makes some people queasy
export function camera({ scroll, time, pointer, pointerOn, turn = 0, pitch = 0, halfWidth = 2, roam }) {
  if (roam) return lookFrom([roam.x, 1.42 + (roam.y ?? 0), roam.z], roam.yaw + turn, pitch);
  const z = WALK.from + (WALK.to - WALK.from) * scroll;
  const eye = [0.22 * Math.sin(z * 0.33), 1.42 + 0.01 * Math.sin(z * 3.2), z];
  const narrow = halfWidth < 1.4; // phones see less to each side, so face the beds a little more. Turning further than this while scrolling is dizzying
  const yaw = (narrow ? 0.17 : 0.13) * Math.sin(z * (narrow ? 0.67 : 0.27) + 0.9) + 0.012 * Math.sin(time * 0.11) + pointer[0] * 0.03 * pointerOn + turn;
  return lookFrom(eye, yaw, pitch);
}

// ---- Free roaming, once the page's windows are hidden ----
export function startRoam(state) {
  const { eye, target } = camera(state);
  return { x: eye[0], y: 0, vy: null, z: Math.max(eye[2], FENCE.from + 1), yaw: Math.atan2(target[0] - eye[0], target[2] - eye[2]), stride: 0, pace: [0, 0], spin: 0 };
}
const BODY = 0.28;
// Half a second in the air, 55 cm above takeoff. Null velocity means
// the player is standing on something, distinct from zero at the apex.
const GRAVITY = 17.6, JUMP = 4.4;
function overBed(x, z) {
  for (let i = 0; i < BEDS.length; i++) {
    const bed = BEDS[i];
    if (Math.abs(x - bed[0]) < BED.width + BODY && Math.abs(z - bed[1]) < BED.length + BODY) return true;
  }
  return false;
}
function blocked(x, z, y) {
  // Stop a pace short of the fence, so it stays in view
  if (Math.abs(x) > FENCE.half - 0.7 || z < FENCE.from + 0.9 || z > FENCE.to + 0.35) return true;
  if (z > FENCE.to - 0.9 && Math.abs(x) > GATE - BODY) return true; // only the gap leads to the cottage door
  if (y < BED.height && overBed(x, z)) return true;
  const beside = z > GLASS.from - BODY && z < GLASS.to + BODY;
  if (beside && Math.abs(Math.abs(x) - GLASS.half) < BODY) return true; // side walls
  const gable = Math.min(Math.abs(z - GLASS.from), Math.abs(z - GLASS.to)) < BODY;
  return gable && Math.abs(x) < GLASS.half && Math.abs(x) > DOOR - BODY * 0.6;
}
// A jump is a single press. Walking and steering work throughout the arc.
export function walk(roam, [right, forward, spin, jump], step, hurry) {
  if (jump && roam.vy === null) roam.vy = JUMP;
  const size = Math.max(1, Math.hypot(right, forward)), ease = 1 - Math.exp(-step * 9);
  roam.pace = [right, forward].map((v, i) => roam.pace[i] + ((v / size) * (hurry ? 4.2 : 2.3) - roam.pace[i]) * ease);
  roam.spin += (spin - roam.spin) * (1 - Math.exp(-step * 18)); // keys start and stop turning gently
  roam.yaw += roam.spin * step * 1.7;
  const s = Math.sin(roam.yaw), c = Math.cos(roam.yaw), [r, f] = roam.pace;
  const dx = (r * c + f * s) * step, dz = (f * c - r * s) * step;
  // At a run, 1/120 s moves 3.5 cm, just under the 4 cm clearance
  // between an inner bed and the greenhouse wall after body width.
  const steps = roam.vy === null && !roam.y ? 1 : Math.max(1, Math.ceil(step * 120));
  const dt = step / steps;
  for (let i = 0; i < steps; i++) {
    if (dx && !blocked(roam.x + dx / steps, roam.z, roam.y)) roam.x += dx / steps;
    if (dz && !blocked(roam.x, roam.z + dz / steps, roam.y)) roam.z += dz / steps;
    if (roam.vy === null) {
      if (!roam.y || overBed(roam.x, roam.z)) continue;
      roam.vy = 0; // walked off the edge
    }
    roam.y += (roam.vy - GRAVITY * dt / 2) * dt;
    roam.vy -= GRAVITY * dt;
    if (roam.vy < 0 && roam.y <= BED.height + 1e-9) {
      const floor = overBed(roam.x, roam.z) ? BED.height : 0;
      if (roam.y <= floor + 1e-9) {
        roam.y = floor;
        roam.vy = null;
      }
    }
  }
  // Pause the walking stride and footsteps in mid-air.
  if (roam.vy === null) roam.stride += Math.hypot(dx, dz) * 0.62;
}

const grown = new Map();
let grownFor = -1;
function growth(plant) {
  if (plant.crop.holiday) return [plant.crop.holiday].flat().includes(holiday(chosen)) ? GREENHOUSE : NOTHING;
  if (plant.inside) return GREENHOUSE;
  const m = month();
  if (Math.abs(m - grownFor) > 0.01) { grown.clear(); grownFor = m; }
  if (!grown.has(plant.name)) grown.set(plant.name, outdoors(plant.crop, m) || NOTHING);
  return grown.get(plant.name);
}
function ripeness(plant, slot, stage) {
  const since = plant.picked[slot] === undefined ? 1e9 : seconds() - plant.picked[slot];
  return stage.ripe * Math.min(1, since / REGROW);
}

// One row per plant, read by draw/cards.js. Geometry, colors and fruit positions
// stay fixed. Seed the pick times once, after restoring the tab's harvest.
function fill(plant, row) {
  const { crop, slots, picked } = plant, at = row * COLUMNS * 4;
  const count = Math.min(SLOTS, slots.length);
  table[at] = plant.x;
  table[at + 1] = plant.z;
  table[at + 2] = crop.tall;
  table[at + 3] = crop.wide;
  table[at + 4] = crop.shape;
  table[at + 5] = plant.seed;
  table[at + 6] = count;
  table[at + 7] = plant.inside ? 1 : 0;
  table.set(color(plant.leaf), at + 8);
  table[at + 11] = crop.fruit;
  table.set(color(plant.color), at + 12);
  table[at + 15] = crop.whole ? 3 : crop.bySize ? 2 : crop.unripe ? 1 : 0;
  for (let i = 0; i < count; i++) {
    const [x, y, z, r] = slots[i], pos = at + 20 + i * 4;
    table[pos] = x;
    table[pos + 1] = y;
    table[pos + 2] = z;
    table[pos + 3] = r * plant.scale;
  }
  const start = at + PICK_AT * 4;
  table.fill(-1e4, start, start + PICKS);
  for (let i = 0; i < Math.min(PICKS, picked.length); i++) table[start + i] = picked[i] ?? -1e4;
  updateState(plant, row);
}

// Only one texel changes with growth and shaking. The shader computes
// ripeness from the individual pick times, which survive season changes.
function updateState(plant, row) {
  const at = row * COLUMNS * 4 + STATE, stage = growth(plant);
  const wasActive = table[at] > 0;
  table[at] = plant.scale * stage.size;
  table[at + 1] = plant.y ?? stage.dry;
  table[at + 2] = plant.shaken;
  table[at + 3] = stage.ripe;
  if (wasActive !== (table[at] > 0)) order.invalidate();
}
// What has been picked is remembered, so neither reloading nor closing the garden regrows it
const { started, restore, remember } = pickTimes(PLANTS, REGROW);
// Little ones start out at every stage, the top of each bunch nearly ready, and ripen while you are here
for (const plant of PLANTS) for (let i = 0; i < (plant.crop.small || 0); i++) {
  const share = (plant.seed * 7 + i * 0.618034) % 1;
  if (share < (plant.crop.ready || 0)) continue; // already ripe
  if (plant.crop.ready) { plant.picked[plant.slots.length + i] = seconds() - (Date.now() - started) / 1000 - REGROW * (0.3 + 0.65 * ((share * 5) % 1)); continue; }
  plant.picked[plant.slots.length + i] = seconds() - (Date.now() - started) / 1000 - REGROW * (1.02 - 0.12 * (i % 7) - 0.1 * plant.seed);
}
for (const plant of PLANTS) if (plant.crop.trails) plant.slots.forEach((_, i) => {
  if (i % plant.crop.trails === plant.crop.trails - 1) plant.picked[i] = seconds() - (Date.now() - started) / 1000 - REGROW * (0.52 + 0.3 * ((plant.seed * 7 + i * 0.618) % 1));
});
restore(seconds());
PLANTS.forEach(fill);
export const today = () => holiday(chosen);
export function setDate(date) {
  chosen = date;
  clearPetals();
  grownFor = -1; // every day grows a little differently
  shadowRevision++;
  PLANTS.forEach((plant, row) => {
    if (plant.name === "year") table[row * COLUMNS * 4 + 5] = yearSeenIn(date); // the sign's seed is the year itself
    updateState(plant, row);
    dirty.add(row);
  });
}
export const sizes = () => GROWN.map((_, i) => table[i * COLUMNS * 4 + STATE]);

// The plants in view, nearest first, and any rows a click has changed.
function update(state) {
  const { eye, target } = camera(state);
  const tilt = Math.abs(state.pitch || 0); // looking up or down widens what fits in view
  const half = (state.halfWidth || 2.4) / FOCAL / Math.max(0.35, Math.cos(tilt) - 0.45 * Math.sin(tilt));
  const ids = order.visible(eye, target, half, percy.visible() ? percy.distance(eye) : undefined);
  brush.update(state, ids);
  state.drips = drips(state, ids, air.afterRain, flowerView);
  const changed = [...dirty];
  dirty.clear();
  return { ids, dirty: changed, shadowRevision, bend: brush.bend };
}
const families = [...PLANTS.map((p) => family(p.crop.shape)), PERCY];
const present = (groups = families) => [...new Set(groups.filter((_, id) => id === CAT || table[id * COLUMNS * 4 + STATE] > 0))];
// Reuse the distances recorded for the drawn cards, including Percy as he moves.
const inReach = id => order.distanceSquared(id) <= REACH * REACH;
const close = {
  family: family(15), parts: [PARTS, MARIGOLD_PARTS],
  group(id) {
    if (order.distanceSquared(id) >= DISTANCE * DISTANCE) return -1;
    const name = PLANTS[id].name;
    return name === "zinnia" ? 0 : name === "marigold" ? 1 : -1;
  },
};
export const cards = { close, inReach, forD3D11, families: FAMILIES, family: (id) => families[id], present, data: { array: table, width: COLUMNS, height: PLANTS.length }, focal: FOCAL, update, casters: order.casters, cat: CAT, regrow: REGROW, bed: BED.height };

// Each D3D11 program sees a constant crop shape, allowing the compiler to
// discard the other fruit drawings. All shapes use the same GLSL as before.
function forD3D11() {
  const fruit = family(1);
  const shapes = [...new Set(PLANTS.filter((_, id) => families[id] === fruit).map(p => p.crop.shape))];
  // Insert adjacent batches so all other families retain their relative draw order.
  const programs = Array.from({ length: FAMILIES + this.wildlife.length }, (_, family) => ({ family }));
  programs.splice(fruit, 1, ...shapes.map(shape => ({ family: fruit, shape })));
  const extra = shapes.length - 1;
  const groups = families.map((group, id) => group === fruit
    ? fruit + shapes.indexOf(PLANTS[id].crop.shape)
    : group > fruit ? group + extra : group);
  return {
    ...this, programs, families: FAMILIES + extra,
    family: id => groups[id], present: () => present(groups),
    close: { ...close, family: close.family + extra },
  };
}

let flowerView;
function shake(plant, t) {
  if (flowerView?.nearby && !plant.crop.holiday && growth(plant).size > 0) flowerView.nearby.leaves = plant;
  if (plant.name !== "zinnia" && plant.name !== "marigold" && plant.name !== "sunflower") {
    plant.shaken = t;
    return;
  }
  // Sample the head as last drawn, before restarting its shake.
  const stage = growth(plant), blooms = [];
  plant.slots.forEach((slot, i) => {
    const ripe = ripeness(plant, i, stage);
    if (ripe < 0.5) return;
    const radius = slot[3] * plant.scale * (0.35 + 0.65 * Math.min(1, 1.4 * ripe));
    blooms.push([...bloomAt(plant, slot, plant.scale * stage.size, flowerView), radius]);
  });
  plant.shaken = t;
  scatter(plant, color(plant.color), blooms);
}

// Plants stir as he pushes past
function rustle() {
  const at = percy.rustling(), t = seconds();
  if (at) GROWN.forEach((plant, id) => {
    if (Math.abs(plant.x - at[0]) > 0.5 || Math.abs(plant.z - at[1]) > 0.5 || t - plant.shaken < 1.4) return;
    shake(plant, t);
    updateState(plant, id);
    dirty.add(id);
  });
}

const trails = new Tracks();
const gust = gustTrack();

// Percy moves before anything is drawn, so every pass agrees on where he is.
export function uniforms(state, { eye, target }) {
  percy.observe(state);
  const flat = Math.hypot(target[0] - eye[0], target[2] - eye[2]);
  const fwd = [(target[0] - eye[0]) / flat, (target[2] - eye[2]) / flat];
  const uGust = gust(state, air);
  flowerView = { eye, nearby: state.nearby, gust: uGust, wind: air.wind, time: (state.time ?? 0) + (air.wind ? air.blown : 0), now: seconds(), lean: brush.lean };
  const { flights, butterflies } = pollinators(state, eye, fwd, air, growth, ripeness, flowerView);
  state.flights = flights;
  percy.update({ eye, fwd, side: [fwd[1], -fwd[0]] }, state.step || 0, { butterflies, pointer: state.pointer, pointerOn: state.pointerOn, night: state.sky[3], day: state.sky[1] * (1 - air.cover), rain: air.rain });
  rustle();
  const play = { uGust, uSeason: seasons(), uHoliday: [holiday(chosen)], ...percy.uniforms() };
  return { ...play, ...trails.update(state, { eye }, play, pack, air) };
}

// Plants that are pulled up whole can be taken by any part, leaves included
const slot = ({ id, part }) => (PLANTS[id].crop.whole ? 0 : part - 1);
const ripe = (f) => slot(f) >= 0 && ripeness(PLANTS[f.id], slot(f), growth(PLANTS[f.id])) >= 0.97;
// found: what the pointer is over, nearest first. Ripe produce wins, then Percy, then a plant.
export const choose = (found) => found.find((f) => f.id < CAT && ripe(f)) || found.find((f) => f.id === CAT) || found[0];

// Bother a rabbit six times in a row and it glares at you for a while. Twelve, and it is no ordinary rabbit.
// Then only the grenade helps: thou shalt count to three. Its color holds when that was thrown, and when each mood ends
const PATIENCE = 6, LIMIT = 12, GRUDGE = 9, COUNT = ["One!", "Two!", "Five!"], AWAY = 6.5;
function bother(rabbit, row) {
  const now = seconds(), at = row * COLUMNS * 4 + 12, hold = (mood, until) => { table[at + mood] = until; };
  if (now < (rabbit.away ?? 0)) return undefined; // there is no rabbit to bother
  if (now < table[at + 2]) {
    if (now - rabbit.turned < 1.5) return undefined; // first, take a good look at it
    hold(1, now + GRUDGE); hold(2, now + GRUDGE);
    const called = COUNT[rabbit.counted++];
    if (rabbit.counted === COUNT.length) {
      hold(0, now); hold(1, now + 2); hold(2, now + 2);
      rabbit.away = now + AWAY;
      rabbit.bothered = 0;
    }
    return called;
  }
  rabbit.bothered = now - (rabbit.shaken ?? -99) < 2.5 ? (rabbit.bothered || 0) + 1 : 1;
  if (rabbit.bothered >= PATIENCE) hold(1, now + GRUDGE);
  if (rabbit.bothered >= LIMIT) { hold(2, now + GRUDGE); rabbit.turned = now; rabbit.counted = 0; }
  return undefined;
}

// Shakes the plant, and picks the produce if it was ripe. Returns the crop picked, if any.
export function press(found) {
  const hit = choose(found);
  if (!hit) return undefined;
  if (hit.id === CAT) { return { petted: percy.pet() }; }
  const plant = PLANTS[hit.id], pick = ripe(hit), wished = plant.name === "cake";
  const joy = plant.crop.holiday && !plant.crop.whole && seconds() - (plant.picked[0] ?? -1e9) > REGROW; // then not again for a while
  const counted = plant.name === "bunny" ? bother(plant, hit.id) : undefined;
  shake(plant, seconds());
  if (pick || joy) {
    const which = joy ? 0 : slot(hit);
    plant.picked[which] = seconds();
    if (which < PICKS) table[hit.id * COLUMNS * 4 + PICK_AT * 4 + which] = plant.picked[which];
    remember(hit.id, which);
    shadowRevision++;
    percy.noticed([plant.x, plant.z]);
  }
  updateState(plant, hit.id);
  dirty.add(hit.id);
  if (joy) return { picked: "joy", crop: JOY, color: JOY.color, count: 1, wished, counted };
  return pick ? { picked: plant.name, crop: plant.crop, color: plant.color, count: plant.crop.whole ? plant.slots.length : 1 } : { shaken: true, wished, counted };
}
