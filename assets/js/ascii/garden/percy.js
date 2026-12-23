// Where Percy is and what he is up to. He keeps loosely to wherever the visitor is.
import { BED } from "./plan.js";

const SIZE = 1.18; // a little larger than life, so he reads as himself from across the garden
const SIT = 0, STRETCH = 1, SLEEP = 2, PASSING = 3, AWAY = 4, TOWARDS = 5;
const SPOTS = [ // x, z, height, pose
  [0.42, 2.9, 0, SIT], [1.03, 5.12, BED.height, SIT], [-0.4, 5.75, 0, STRETCH], [-1.03, 9.8, BED.height, SIT], [0.4, 10.45, 0, STRETCH],
  [-0.62, 15.6, 0, SIT], [0.66, 21.65, 0, SLEEP], [-0.66, 26.35, 0, SLEEP], [1.03, 22.4, BED.height, SIT],
  [0.6, 33.2, 0, SIT], [-0.4, 38.15, 0, STRETCH], [1.03, 37.5, BED.height, SIT], [0.4, 42.85, 0, STRETCH], [0.55, 49.6, 0, SIT],
];
const PACE = 0.62, TROT = 1.7; // metres a second
const params = new URLSearchParams(location.search);
const now = () => performance.now() / 1000;

const cat = { x: SPOTS[0][0], z: SPOTS[0][1], y: SPOTS[0][2], pose: SIT, stride: 0, facing: 1, heading: [0, 0], until: 0, route: [], spot: 0, petted: -99, pets: 0, blinkAt: 5 };
let place; // where he is on screen, for clicks

function settle(index) {
  const [x, z, y, pose] = SPOTS[index];
  Object.assign(cat, { x, z, y, pose, spot: index, route: [], facing: x > 0 ? -1 : 1, until: now() + (pose === SLEEP ? 40 : 16) + Math.random() * 14 });
}
// A spot a few steps ahead of the visitor, other than the one he is on; failing that, the nearest
function choose(eye, fwd) {
  const options = SPOTS.map(([x, z], i) => ({ i, ahead: (x - eye[0]) * fwd[0] + (z - eye[2]) * fwd[1], away: Math.hypot(x - eye[0], z - eye[2]) })).filter(({ i }) => i !== cat.spot);
  const good = options.filter(({ ahead }) => ahead > 2.5 && ahead < 11);
  return good.length ? good[Math.floor(Math.random() * good.length)].i : options.sort((a, b) => a.away - b.away)[0].i;
}
function setOff(index) {
  const [x, z] = SPOTS[index], lane = Math.sign(cat.x || 1) * 0.5;
  cat.spot = index;
  cat.route = [[lane, cat.z], [lane, z], [x, z]];
}

export function update({ eye, fwd, side }, step) {
  if (!cat.until) settle(0);
  const dx = cat.x - eye[0], dz = cat.z - eye[2];
  const depth = dx * fwd[0] + dz * fwd[1], away = Math.hypot(dx, dz), t = now();
  // Left behind and out of sight: he trots up from behind. He never appears or vanishes in view.
  const unseen = !place;
  if (step > 0 && unseen && away > 9) {
    const back = fwd[1] < 0 ? 1 : -1;
    Object.assign(cat, { x: (cat.x < 0 ? -1 : 1) * 0.5, z: Math.min(50, Math.max(-3.4, eye[2] + back * 3.2)), y: 0 });
    if ((cat.x - eye[0]) * fwd[0] + (cat.z - eye[2]) * fwd[1] < 0.5) setOff(choose(eye, fwd));
  }
  if (cat.route.length) {
    const [tx, tz] = cat.route[0], gx = tx - cat.x, gz = tz - cat.z, left = Math.hypot(gx, gz), go = Math.min(left, (depth < 2.5 || depth > 9 ? TROT : PACE) * step);
    if (left < 0.03) {
      cat.route.shift();
      if (!cat.route.length) settle(cat.spot);
    } else {
      cat.x += (gx / left) * go; cat.z += (gz / left) * go; cat.stride += go * 2.1;
      const across = (gx * side[0] + gz * side[1]) / left, along = (gx * fwd[0] + gz * fwd[1]) / left;
      cat.pose = Math.abs(across) > 0.45 ? PASSING : along > 0 ? AWAY : TOWARDS;
      if (cat.pose === PASSING) cat.facing = Math.sign(across);
      const perch = SPOTS[cat.spot][2]; // hop down at the start, up at the end
      cat.y += ((cat.route.length === 1 && left < 0.3 ? perch : 0) - cat.y) * Math.min(1, step * 9);
    }
  } else if (step > 0 && t > cat.until && t - cat.petted > 6) {
    setOff(choose(eye, fwd));
  }
  if (params.has("percy")) Object.assign(cat, { x: 0.35, z: eye[2] + Number(params.get("far") || 2.6), y: 0, pose: Number(params.get("percy")), facing: 1, route: [], stride: 0.12 }); // ?percy=0..5 holds a pose for testing
  if (t > cat.blinkAt + 0.35) cat.blinkAt = t + 2.5 + Math.random() * 4;
  place = undefined;
  const d = (cat.x - eye[0]) * fwd[0] + (cat.z - eye[2]) * fwd[1];
  if (d > 0.7 && d < 26) place = { across: (cat.x - eye[0]) * side[0] + (cat.z - eye[2]) * side[1], depth: d };
}

export function uniforms() {
  const t = now(), purr = Math.max(0, 1 - (t - cat.petted) / 5);
  const slow = t > cat.blinkAt ? Math.sin(Math.min(1, (t - cat.blinkAt) / 0.35) * Math.PI) : 0;
  return {
    uPercy: place ? [place.across, place.depth, cat.y, cat.pose] : [0, -1, 0, 0],
    uPercyState: [cat.facing, Math.max(slow, Math.min(1, purr * 3)), cat.stride, purr],
    uPercySize: [SIZE],
  };
}

// a, b: the clicked ray in the ground frame used by play.js. Returns his depth if he was hit.
export function hit(a, b, eyeY, slack) {
  if (!place) return undefined;
  const u = (a * place.depth - place.across) / SIZE * cat.facing, v = (eyeY + b * place.depth - cat.y) / SIZE, s = slack * place.depth;
  const [w, h, at] = cat.pose === STRETCH ? [0.4, 0.44, 0] : cat.pose === SLEEP ? [0.26, 0.24, 0] : cat.pose === PASSING ? [0.33, 0.5, 0] : [0.2, 0.52, 0];
  return Math.abs(u - at) < w + s && v > -s && v < h + s ? place.depth : undefined;
}
export function pet() {
  const t = now();
  cat.pets = t - cat.petted < 12 ? cat.pets + 1 : 1;
  cat.petted = t;
  if (cat.route.length) { cat.route = []; cat.y = 0; cat.pose = SIT; cat.facing = 1; }
  if (cat.pets >= 3 && cat.pose === SIT && cat.y === 0) cat.pose = STRETCH; // enough petting and he flops over
  cat.until = Math.max(cat.until, t + 12);
}
