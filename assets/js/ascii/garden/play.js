// Garden state: which plants are in view, what is ripe, and what a click does.
import { outdoors } from "./crops.js";
import * as percy from "./percy.js";
import { BED, BEDS, DOOR, FENCE, GLASS, PATCHES, WALK } from "./plan.js";

export const FOCAL = 1.95;
export const COLUMNS = 11; // texels per plant, see pack()
export const MOST = 110; // plants drawn in full
const STUBS = 64; // patches further off, drawn as rows of foliage
const CLOSE = 13; // metres
const REGROW = 240; // seconds from picked to ripe again
const GREENHOUSE = { size: 1, ripe: 1, dry: 0 };
const NOTHING = { size: 0, ripe: 0, dry: 0 };

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const colors = new Map();
const color = (hex) => colors.get(hex) || colors.set(hex, rgb(hex)).get(hex);
const seconds = () => performance.now() / 1000;
const table = new Float32Array((MOST + STUBS) * COLUMNS * 4);
let stubs = 0;
export const stubCount = () => stubs;
let visible = [];
let view;

// ?month=6.5 pins the season for testing (0 = January).
const pinned = new URLSearchParams(location.search).get("month");
export function month() {
  if (pinned !== null) return Number(pinned) % 12;
  const now = new Date();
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
export function camera({ scroll, time, pointer, pointerOn, turn = 0, pitch = 0, halfWidth = 2, roam }) {
  if (roam) return lookFrom([roam.x, 1.42 + 0.022 * Math.sin(roam.stride * 5), roam.z], roam.yaw + turn, pitch);
  const z = WALK.from + (WALK.to - WALK.from) * scroll;
  const eye = [0.22 * Math.sin(z * 0.33), 1.42 + 0.01 * Math.sin(z * 3.2), z];
  const narrow = halfWidth < 1.4; // phones see less to each side, so face the beds more
  const yaw = (narrow ? 0.5 : 0.13) * Math.sin(z * (narrow ? 0.67 : 0.27) + 0.9) + 0.012 * Math.sin(time * 0.11) + pointer[0] * 0.03 * pointerOn + turn;
  return lookFrom(eye, yaw, pitch);
}

// ---- Free roaming, once the page's windows are hidden ----
export function startRoam(state) {
  const { eye, target } = camera(state);
  return { x: eye[0], z: Math.max(eye[2], FENCE.from + 1), yaw: Math.atan2(target[0] - eye[0], target[2] - eye[2]), stride: 0, pace: [0, 0] };
}
const BODY = 0.28;
function blocked(x, z) {
  // Stop a pace short of the fence, so it stays in view
  if (Math.abs(x) > FENCE.half - 0.7 || z < FENCE.from + 0.9 || z > FENCE.to - 0.9) return true;
  if (BEDS.some(([bx, bz]) => Math.abs(x - bx) < BED.width + BODY && Math.abs(z - bz) < BED.length + BODY)) return true;
  const beside = z > GLASS.from - BODY && z < GLASS.to + BODY;
  if (beside && Math.abs(Math.abs(x) - GLASS.half) < BODY) return true; // side walls
  const gable = Math.min(Math.abs(z - GLASS.from), Math.abs(z - GLASS.to)) < BODY;
  return gable && Math.abs(x) < GLASS.half && Math.abs(x) > DOOR - BODY * 0.6;
}
// input: [right, forward, turn], each -1 to 1. Slides along whatever it bumps into.
export function walk(roam, [right, forward, spin], step, hurry) {
  const size = Math.max(1, Math.hypot(right, forward)), ease = 1 - Math.exp(-step * 9);
  roam.pace = [right, forward].map((v, i) => roam.pace[i] + ((v / size) * (hurry ? 4.2 : 2.3) - roam.pace[i]) * ease);
  roam.yaw += spin * step * 1.7;
  const s = Math.sin(roam.yaw), c = Math.cos(roam.yaw), [r, f] = roam.pace;
  const dx = (r * c + f * s) * step, dz = (f * c - r * s) * step;
  if (!blocked(roam.x + dx, roam.z)) roam.x += dx;
  if (!blocked(roam.x, roam.z + dz)) roam.z += dz;
  roam.stride += Math.hypot(dx, dz) * 0.62;
}

const grown = new Map();
let grownFor = -1;
function growth(plant) {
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

// Fills the table the shader reads: plants in view, nearest first.
export function pack(state, limit) {
  const { eye, target } = camera(state);
  const flat = Math.hypot(target[0] - eye[0], target[2] - eye[2]);
  const fwd = [(target[0] - eye[0]) / flat, (target[2] - eye[2]) / flat];
  const side = [fwd[1], -fwd[0]];
  const facing = Math.atan2(side[1], side[0]);
  const tilt = Math.abs(state.pitch || 0); // looking up or down widens what fits in view
  const half = (state.halfWidth || 2.4) / FOCAL / Math.max(0.35, Math.cos(tilt) - 0.45 * Math.sin(tilt));
  view = { eye, target };
  percy.update({ eye, fwd, side }, state.step || 0);
  visible = [];
  // Nearest patches get real plants until the budget runs out; the rest become stubs.
  const patches = PATCHES.map((patch) => {
    const dx = patch.x - eye[0], dz = patch.z - eye[2];
    return { patch, away: Math.hypot(dx, dz), depth: dx * fwd[0] + dz * fwd[1], across: Math.abs(dx * side[0] + dz * side[1]), stage: growth(patch) };
  }).filter(({ depth, across, stage }) => stage.size > 0 && depth > -2.2 && across < Math.max(depth, 0) * half + 3.2)
    .sort((p, q) => p.away - q.away);
  const distant = [];
  for (const item of patches) {
    if (item.away > CLOSE || distant.length || visible.length + item.patch.plants.length > Math.min(limit, MOST)) { distant.push(item); continue; }
    for (const plant of item.patch.plants) {
      const dx = plant.x - eye[0], dz = plant.z - eye[2];
      const depth = dx * fwd[0] + dz * fwd[1], across = dx * side[0] + dz * side[1];
      if (depth > 0.95 && Math.abs(across) < depth * half + 1) visible.push({ plant, depth, across, stage: item.stage });
    }
  }
  visible.sort((p, q) => p.depth - q.depth);
  const now = seconds();
  table.fill(0);
  visible.forEach((item, row) => {
    const { plant, depth, across, stage } = item, { crop } = plant;
    const size = plant.scale * stage.size, at = row * COLUMNS * 4;
    const age = now - plant.shaken;
    const shake = age < 2.5 ? Math.exp(-age * 2.4) * Math.sin(age * 15) * 0.22 : 0;
    table.set([across, depth, crop.tall * size, crop.wide * size], at);
    table.set([crop.shape, plant.seed, facing, plant.slots.length], at + 4);
    table.set([shake, size, BED.height, stage.dry], at + 8);
    table.set([...color(crop.leaf), crop.fruit], at + 12);
    table.set([...color(plant.color), crop.unripe ? 1 : 0], at + 16);
    item.size = size;
    item.fruit = plant.slots.slice(0, 6).map(([x, y, z, r], slot) => {
      const ripe = ripeness(plant, slot, stage);
      const c = Math.cos(facing), s = Math.sin(facing);
      const u = x * c + z * s, toward = x * s - z * c; // turn the plant to face the view
      const hidden = ripe <= 0.02 || (toward < -0.12 && crop.tall > 0.7);
      const fruit = { u: u * size, v: y * size, r: hidden ? 0 : r * plant.scale * (0.35 + 0.65 * Math.min(1, ripe * 1.4)), ripe, slot };
      table.set([fruit.u, fruit.v, fruit.r, ripe], at + 20 + slot * 4);
      return fruit;
    });
  });
  stubs = Math.min(distant.length, STUBS);
  distant.slice(0, STUBS).forEach(({ patch, stage }, i) => {
    const { crop } = patch, at = (MOST + i) * COLUMNS * 4;
    table.set([patch.x, patch.z, patch.half, crop.tall * stage.size * 1.2], at);
    table.set([...color(crop.leaf), stage.dry], at + 4);
    table.set([...color(crop.color || crop.colors[0]), stage.ripe], at + 8);
    table.set([...color(crop.color || crop.colors[1]), crop.shape], at + 12);
  });
  return { array: table, width: COLUMNS, height: MOST + STUBS, count: visible.length };
}

// Finds what is under a point given in scene units. reach is a forgiving radius in the same units.
export function find([px, py], reach) {
  if (!view) return undefined;
  const { eye, target } = view;
  let f = target.map((v, i) => v - eye[i]);
  const len = Math.hypot(...f);
  f = f.map((v) => v / len);
  const flat = Math.hypot(f[0], f[2]), r = [f[2] / flat, 0, -f[0] / flat];
  const up = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
  const rd = f.map((v, i) => r[i] * px + up[i] * py + v * FOCAL);
  const k = (rd[0] * f[0] + rd[2] * f[2]) / flat;
  if (k < 0.05) return undefined;
  const a = (rd[0] * r[0] + rd[2] * r[2]) / k, b = rd[1] / k;
  const cat = percy.hit(a, b, eye[1], reach / FOCAL);
  let body;
  for (const item of visible) {
    if (cat !== undefined && item.depth > cat) return { percy: true };
    const u = a * item.depth - item.across, v = eye[1] + b * item.depth - BED.height;
    const slack = (reach * item.depth) / FOCAL;
    let best;
    for (const fruit of item.fruit) {
      const d = Math.hypot(u - fruit.u, v - fruit.v);
      if (fruit.r > 0 && fruit.ripe >= 0.97 && d < fruit.r * 1.5 + slack && (!best || d < best.d)) best = { d, slot: fruit.slot };
    }
    if (best) return { plant: item.plant, slot: best.slot };
    const { crop } = item.plant;
    if (!body && Math.abs(u) < crop.wide * item.size * 0.6 && v > -0.05 && v < crop.tall * item.size) body = { plant: item.plant };
  }
  return cat !== undefined && !body ? { percy: true } : body;
}

// Shakes the plant, and picks the produce if it was ripe. Returns the crop picked, if any.
export function press(point, reach) {
  const hit = find(point, reach);
  if (!hit) return undefined;
  if (hit.percy) { percy.pet(); return { petted: true }; }
  hit.plant.shaken = seconds();
  if (hit.slot === undefined) return { shaken: true };
  hit.plant.picked[hit.slot] = seconds();
  return { shaken: true, picked: hit.plant.name, crop: hit.plant.crop, color: hit.plant.color };
}
