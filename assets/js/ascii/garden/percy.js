// Where Percy is and what he is up to. He keeps loosely to wherever the visitor is.
import { BED, BEDS, FENCE, GLASS } from "./plan.js";

const SIZE = 1.18; // a little larger than life, so he reads as himself from across the garden
const SIT = 0, STRETCH = 1, SLEEP = 2, PASSING = 3, AWAY = 4, TOWARDS = 5, SUNNING = 6;
const SPOTS = [ // x, z, height, pose
  [0.42, 2.9, 0, SIT], [1.03, 5.12, BED.height, SIT], [-0.4, 5.75, 0, STRETCH], [-1.03, 9.8, BED.height, SIT], [0.4, 10.45, 0, STRETCH],
  [-0.62, 15.6, 0, SIT], [0.66, 21.65, 0, SLEEP], [-0.66, 26.35, 0, SLEEP], [1.03, 22.4, BED.height, SIT],
  [0.6, 33.2, 0, SIT], [-0.4, 38.15, 0, STRETCH], [1.03, 37.5, BED.height, SIT], [0.4, 42.85, 0, STRETCH], [0.62, 50.9, 0, SIT],
  [-0.42, -3.9, 0, STRETCH], [1.03, -4.4, BED.height, SIT], [-0.5, -8.4, 0, SIT], [0.42, -12.6, 0, SLEEP],
  // In among the plants
  [1.75, 4.3, BED.height, SIT], [-1.8, 2.4, BED.height, SIT], [1.8, 13.7, BED.height, SIT], [-1.75, 7.4, BED.height, SLEEP], [1.7, 23.2, BED.height, SIT],
  [-1.7, 29.6, BED.height, SIT], [1.75, 36.6, BED.height, SLEEP], [-1.8, 41.4, BED.height, SIT], [1.75, 44.4, BED.height, SIT], [-1.75, -1.9, BED.height, SIT],
];
export const SUNBEAMS = [[-0.42, 4.2], [0.4, 11.6], [-0.4, 20.4], [0.42, 28.1], [-0.4, 36.2], [0.4, 44.1], [0.4, -2.6]]; // x, z: only by day
SUNBEAMS.forEach(([x, z]) => SPOTS.push([x, z, 0, SUNNING]));
// Quiet perches on the inner lip of the marigold beds.
SPOTS.push([-1.03, 4.15, BED.height, SIT], [1.03, 39.55, BED.height, SIT], [1.03, -0.35, BED.height, SIT]);
const inBed = (x, z) => BEDS.some(([bx, bz]) => Math.abs(x - bx) < BED.width && Math.abs(z - bz) < BED.length);
const indoors = (x, z) => z > GLASS.from && z < GLASS.to && Math.abs(x) < GLASS.half;
const DRY = new Set(SPOTS.flatMap(([x, z], i) => (indoors(x, z) ? [i] : []))); // where to sit out the rain
const PACE = 0.62, TROT = 1.7, RUN = 2.6; // metres a second
const params = new URLSearchParams(location.search);
const now = () => performance.now() / 1000;

const cat = { x: SPOTS[0][0], z: SPOTS[0][1], y: SPOTS[0][2], pose: SIT, stride: 0, facing: 1, heading: [0, 0], until: 0, route: [], spot: 0, petted: -99, pets: 0, blinkAt: 5 };
// How he feels. Each eases towards what the moment calls for.
const mood = { happy: 0, cross: 0, keen: 0, yawn: 0, wash: 0, tilt: 0, look: [0, 0], pupil: 0, swing: 0 };
const next = { walk: 0, watch: 0, swat: 0, yawn: 14, wash: 24, ear: 4, glance: 2 }; // when each happens again
const act = {
  yawn: -99, wash: -99, ear: -99, side: 1, glance: [0, 0], tilt: 0,
  crossUntil: 0, keenUntil: 0, peekUntil: 0, playUntil: 0, boredUntil: 0, metUntil: 0, met: false, seen: null,
  watchUntil: 0, swat: -99, paw: 0, inspect: false,
};
const YAWN = 2.4, WASH = 5.5, EAR = 0.45;
const clamp = (v, most) => Math.max(-most, Math.min(most, v));
const FOCAL = 1.95; // as in play.js
let place; // where he is on screen, if anywhere

function settle(index) {
  const [x, z, y, pose] = SPOTS[index];
  Object.assign(cat, { x, z, y, pose, spot: index, route: [], facing: x > 0 ? -1 : 1, until: now() + (pose === SLEEP || pose === SUNNING ? 40 : 16) + Math.random() * 14 });
}
const allowed = (i) => (sunny || SPOTS[i][3] !== SUNNING) && (!raining || DRY.has(i));
// A spot a few steps ahead of the visitor, other than the one he is on; failing that, the nearest
let sunny = false, raining = false, kept = 0; // kept: since when a visitor has kept him out in the rain
function choose(eye, fwd) {
  const options = SPOTS.map(([x, z], i) => ({ i, ahead: (x - eye[0]) * fwd[0] + (z - eye[2]) * fwd[1], away: Math.hypot(x - eye[0], z - eye[2]) })).filter(({ i }) => i !== cat.spot && allowed(i));
  const good = options.filter(({ ahead }) => ahead > 2.5 && ahead < 11);
  const warm = good.filter(({ i }) => SPOTS[i][3] === SUNNING);
  if (warm.length && Math.random() < 0.35) return warm[Math.floor(Math.random() * warm.length)].i;
  return good.length ? good[Math.floor(Math.random() * good.length)].i : options.sort((a, b) => a.away - b.away)[0].i;
}
function setOff(index) {
  const [x, z] = SPOTS[index], lane = Math.sign(cat.x || 1) * 0.5;
  cat.spot = index;
  cat.route = [[lane, cat.z], [lane, z], [x, z]];
}

// The visitor's jump belongs to the animation clock. A falling step off a
// bed has no upward velocity, and holding a jump mustn't keep startling him.
const visitor = { time: 0, rising: false, jumpUntil: 0, walking: false, calm: false, paused: false };
export function observe({ time = 0, roam, calm }) {
  visitor.paused = time === visitor.time;
  const rising = roam?.vy > 0;
  if (rising && !visitor.rising && !calm && !visitor.paused) visitor.jumpUntil = time + 0.95;
  visitor.rising = rising;
  visitor.walking = roam?.pace && (Math.abs(roam.pace[0]) > 0.2 || Math.abs(roam.pace[1]) > 0.2);
  visitor.calm = calm;
  visitor.time = time;
}

// Sometimes he follows a departing visitor or investigates a harvest.
// Use the same safe path and resting spots as his ordinary walks.
function investigate(x, z) {
  if (visitor.time < next.walk || Math.random() >= 0.5) return;
  let best = Math.min(2.5, Math.hypot(x - cat.x, z - cat.z) - 0.5), spot = -1;
  SPOTS.forEach(([px, pz, , pose], i) => {
    if (pose !== SIT || !allowed(i)) return;
    const distance = Math.hypot(px - x, pz - z);
    if (distance < best) { best = distance; spot = i; }
  });
  if (spot < 0) return;
  setOff(spot);
  next.walk = visitor.time + 18;
}

// Give the nearest butterfly a few seconds of attention, then lose interest.
// At close range, try a single swat with the nearer paw.
function watch(butterflies, side) {
  if (visitor.time < next.watch && visitor.time >= act.watchUntil) return;
  let nearest, best = 2.5 ** 2;
  for (const point of butterflies) {
    const [x, y, z] = point;
    const distance = (x - cat.x) ** 2 + (y - cat.y - 0.48) ** 2 + (z - cat.z) ** 2;
    if (distance < best && indoors(x, z) === indoors(cat.x, cat.z)) { nearest = point; best = distance; }
  }
  if (!nearest) return;
  if (visitor.time >= next.watch) {
    act.watchUntil = visitor.time + 5;
    next.watch = act.watchUntil + 8;
  }
  const dx = nearest[0] - cat.x, dz = nearest[2] - cat.z;
  const across = dx * side[0] + dz * side[1], high = nearest[1] - cat.y - 0.48;
  if (cat.pose === SIT && best < 0.85 ** 2 && high < 0.55 && Math.abs(across) > 0.12 && visitor.time >= next.swat && mood.wash < 0.05) {
    act.paw = Math.sign(across);
    act.swat = visitor.time;
    next.swat = visitor.time + 6;
  }
  return [clamp(across * 2.2, 1.25), clamp(high * 2.5, 1)];
}

export function update({ eye, fwd, side }, step, { butterflies = [], pointer = [0, 0], pointerOn = 0, night = 0, day = 0, rain = 0 } = {}) {
  sunny = day > 0.6;
  raining = rain > (raining ? 0.06 : 0.12);
  if (!cat.until) settle(Number(params.get("percyspot") || (raining ? choose(eye, fwd) : 0)));
  const dx = cat.x - eye[0], dz = cat.z - eye[2];
  const depth = dx * fwd[0] + dz * fwd[1], away = Math.hypot(dx, dz), t = now();
  const inFront = (x, z) => { const d = (x - eye[0]) * fwd[0] + (z - eye[2]) * fwd[1]; return d > 0.3 && d < 45; };
  const unseen = !place && !inFront(cat.x, cat.z), inside = indoors(cat.x, cat.z);
  if (inside || !raining) kept = 0;
  // Left behind and out of sight: he trots up from behind. He never appears or vanishes in view.
  const catchUp = () => {
    const x = (cat.x < 0 ? -1 : 1) * 0.5, z = Math.min(50, Math.max(FENCE.from + 1.2, eye[2] + (fwd[1] < 0 ? 3.2 : -3.2)));
    if (inFront(x, z)) return;
    Object.assign(cat, { x, z, y: 0 });
    setOff(choose(eye, fwd));
  };
  if (step > 0 && raining && !inside) { // he hates getting wet
    const hidden = unseen && [...DRY].filter((i) => allowed(i) && !inFront(SPOTS[i][0], SPOTS[i][1]));
    if (hidden.length) settle(hidden[Math.floor(Math.random() * hidden.length)]); // nobody saw him go
    else if (cat.route.length) { if (!DRY.has(cat.spot)) setOff(choose(eye, fwd)); }
    else {
      kept ||= t; // he puts up with a little petting first
      if (t - cat.petted > 3 || t - kept > 6) setOff(choose(eye, fwd));
    }
    const middle = (GLASS.from + GLASS.to) / 2;
    if (unseen && !hidden.length && away > 9 && Math.abs(eye[2] - middle) < Math.abs(cat.z - middle)) catchUp();
  } else if (step > 0 && raining) {
    if (cat.route.length && !DRY.has(cat.spot)) setOff(choose(eye, fwd));
  } else if (step > 0 && unseen && away > 9) catchUp();
  if (!sunny && cat.pose === SUNNING) cat.until = Math.min(cat.until, t + 5); // the sunbeam is gone
  if (cat.route.length) {
    const [tx, tz] = cat.route[0], gx = tx - cat.x, gz = tz - cat.z, left = Math.hypot(gx, gz), go = Math.min(left, (raining && !inside ? RUN : depth < 2.5 || depth > 9 ? TROT : PACE) * step);
    if (left < 0.03) {
      cat.route.shift();
      if (!cat.route.length) settle(cat.spot);
    } else {
      cat.x += (gx / left) * go; cat.z += (gz / left) * go; cat.stride += go * 2.1;
      const across = (gx * side[0] + gz * side[1]) / left, along = (gx * fwd[0] + gz * fwd[1]) / left;
      cat.pose = Math.abs(across) > 0.45 ? PASSING : along > 0 ? AWAY : TOWARDS;
      if (cat.pose === PASSING) cat.facing = Math.sign(across);
      const ahead = 0.12; // he hops up as he reaches a bed, and down as he leaves it
      cat.y += ((inBed(cat.x + (gx / left) * ahead, cat.z + (gz / left) * ahead) ? BED.height : 0) - cat.y) * Math.min(1, step * 9);
    }
  } else if (step > 0 && t > cat.until && t - cat.petted > 6) {
    setOff(choose(eye, fwd));
  }
  if (params.has("percy")) Object.assign(cat, { x: 0.35, z: eye[2] + Number(params.get("far") || 2.6), y: 0, pose: Number(params.get("percy")), facing: 1, route: [], stride: 0.12 }); // ?percy=0..5 holds a pose for testing
  if (t > cat.blinkAt + 0.35) cat.blinkAt = t + 2.5 + Math.random() * 4;
  place = undefined;
  const d = (cat.x - eye[0]) * fwd[0] + (cat.z - eye[2]) * fwd[1];
  if (d > 0.3 && d < 45) place = { across: (cat.x - eye[0]) * side[0] + (cat.z - eye[2]) * side[1], depth: d };
  feel({ away, night, pointer, pointerOn, side, eye, butterflies }, step);
}

function feel({ away, night, pointer, pointerOn, side, eye, butterflies }, step) {
  const t = now(), asleep = cat.pose === SLEEP || cat.pose === SUNNING, still = !cat.route.length, cross = t < act.crossUntil, happy = !cross && t - cat.petted < 5;
  // Where he is on screen, to tell what the pointer is doing from his side
  const at = place && [(place.across * FOCAL) / place.depth, ((cat.y + (asleep ? 0.12 : 0.48) - eye[1]) * FOCAL) / place.depth + 0.14];
  const to = at && [pointer[0] - at[0], pointer[1] - at[1]];
  // A pointer close by catches his eye, but not for long, and then he has better things to do
  const close = Boolean(to) && pointerOn > 0.5 && Math.hypot(...to) < 0.34;
  if (close && t > act.boredUntil) { act.playUntil = t + 1.8 + Math.random() * 2.6; act.boredUntil = act.playUntil + 7 + Math.random() * 12; }
  if (away < 1.7 && !act.met && still) act.metUntil = t + 3; // someone has come up to him
  const interested = still && !asleep && !cross && t - cat.petted > 6 && !raining && !visitor.calm;
  const leaving = act.met && away >= 2.6 && visitor.walking;
  act.met = away < (act.met ? 2.6 : 1.7);
  const pointed = close && t < act.playUntil;
  const jumping = interested && away < 3.5 && visitor.time < visitor.jumpUntil;
  const picked = t < act.keenUntil;
  const butterfly = interested && !jumping && !picked && !pointed && butterflies.length > 0 && watch(butterflies, side);
  const keen = !asleep && !cross && !happy && (pointed || picked || jumping || butterfly || t < act.metUntil);
  if (keen && mood.keen < 0.1) act.tilt = Math.random() < 0.7 ? (Math.random() < 0.5 ? -1 : 1) * 0.2 : 0;

  const calm = still && !keen && !cross && !happy, free = calm && t > act.yawn + YAWN && t > act.wash + WASH;
  if (free && !asleep && t > next.yawn) { act.yawn = t; next.yawn = t + 28 + Math.random() * 30; }
  else if (free && cat.pose === SIT && t > next.wash) { act.wash = t; next.wash = t + 26 + Math.random() * 26; }
  if (!calm) act.wash = -99;
  if (t > next.ear) { act.ear = t; act.side = Math.random() < 0.5 ? -1 : 1; next.ear = t + 3 + Math.random() * 7; }
  if (t > next.glance) { act.glance = [[0, 0], [0, 0], [0.8, 0], [-0.8, 0.1], [0.4, 0.6]][Math.floor(Math.random() * 5)]; next.glance = t + 1.4 + Math.random() * 3; }

  let look = still ? act.glance : [cat.pose === PASSING ? 0.6 * cat.facing : 0, 0];
  if (jumping) look = [clamp((eye[0] - cat.x) * side[0] + (eye[2] - cat.z) * side[1], 1), 1];
  else if (picked) look = [clamp(((act.seen[0] - cat.x) * side[0] + (act.seen[1] - cat.z) * side[1]) * 1.2, 1), -0.3];
  else if (pointed) look = [clamp(to[0] * 2.4, 1), clamp(to[1] * 2.4, 1)];
  else if (butterfly) look = butterfly;
  if (interested && (jumping || picked || butterfly)) act.tilt = -0.26 * look[0];
  if (!interested || jumping || picked || pointed) act.swat = -99;
  const lift = (visitor.time - act.swat) / 0.62;
  mood.paw = lift > 0 && lift < 1 ? act.paw * Math.sin(Math.PI * lift) ** 2 : 0;
  const ease = (from, goal, rate) => from + (goal - from) * (step > 0 ? 1 - Math.exp(-step * rate) : 1);
  mood.happy = ease(mood.happy, happy ? 1 : 0, 9);
  mood.cross = ease(mood.cross, cross ? 1 : 0, 10);
  mood.keen = ease(mood.keen, keen ? 1 : 0, 8);
  mood.wash = ease(mood.wash, t - act.wash < WASH ? 1 : 0, 6);
  mood.tilt = ease(mood.tilt, keen ? act.tilt : happy ? 0.09 * Math.sin(t * 2.2) : 0, 7);
  mood.look = mood.look.map((v, i) => ease(v, look[i], 12));
  mood.pupil = ease(mood.pupil, Math.min(1, 0.1 + 0.45 * night + (keen ? 0.5 : 0) - (cross ? 0.4 : 0)), 5);
  const gape = (t - act.yawn) / YAWN;
  mood.yawn = gape < 1 ? Math.sin(gape * Math.PI) ** 0.7 : 0;
  // His tail says it all: a slow sway, a lively one, or an angry thump
  const [wide, fast] = cross ? [0.075, 11] : keen ? [0.05, 3.2] : happy ? [0.045, 2.2] : asleep ? [0.006, 0.7] : [0.03, 0.9];
  mood.swing += fast * step;
  mood.reach = ease(mood.reach ?? wide, wide, 4);

  if (!interested || !picked) act.inspect = false;
  if (step > 0 && interested && !visitor.paused && !jumping) {
    if (act.inspect && act.keenUntil - t < 2) {
      act.inspect = false; // look first, then decide whether to go over
      investigate(...act.seen);
    } else if (leaving && !picked) investigate(eye[0], eye[2]);
  }
}
// Something was picked nearby. at: x, z
export function noticed(at) {
  if (cat.pose === SLEEP || cat.pose === SUNNING || Math.hypot(at[0] - cat.x, at[1] - cat.z) > 5) return;
  Object.assign(act, { seen: at, inspect: true, keenUntil: now() + 2.6 });
}
// ?percyspot=N sends him straight to a spot. ?percymood=happy, cross, curious, yawn, wash or peek holds one for testing
const calm_ = { happy: 0, cross: 0, keen: 0, yawn: 0, wash: 0, tilt: 0, look: [0, 0], pupil: 0.1 };
const held = { calm: {}, happy: { happy: 1 }, cross: { cross: 1, swing: 1.2, reach: 0.07 }, curious: { keen: 1, tilt: 0.2, pupil: 0.8, look: [0.7, 0.3] }, yawn: { yawn: 1 }, wash: { wash: 1 }, peek: { peek: 1 } }[params.get("percymood")];

export function uniforms() {
  const t = now(), purr = Math.max(0, 1 - (t - cat.petted) / 5);
  const m = held ? { ...mood, ...calm_, ...held } : mood, ear = (t - act.ear) / EAR;
  const slow = t > cat.blinkAt ? Math.sin(Math.min(1, (t - cat.blinkAt) / 0.35) * Math.PI) : 0;
  return {
    uPercy: [cat.x, cat.y, cat.z, cat.pose],
    uPercyState: [cat.facing, slow, cat.stride, purr],
    uPercySize: [SIZE],
    uPercyPaw: [held ? 0 : (m.paw || 0) * cat.facing],
    uPercyLook: [m.look[0] * cat.facing, m.look[1], m.pupil, m.tilt * cat.facing],
    uPercyMood: [m.happy, m.cross, m.keen, m.yawn],
    uPercyMore: [m.wash, ear < 1 ? act.side * Math.sin(ear * Math.PI * 4) * (1 - ear) : 0, Math.sin(m.swing) * (m.reach ?? 0.03), (m.peek ?? 0) || (t < act.peekUntil ? 1 : 0)],
  };
}

export const visible = () => Boolean(place);
// Where he is pushing through plants, if he is
export const rustling = () => (cat.route.length && cat.y > 0.15 ? [cat.x, cat.z] : undefined);
export const distance = (eye) => Math.hypot(cat.x - eye[0], cat.z - eye[2]);
// Returns how he took it
export function pet() {
  const t = now();
  cat.pets = t - cat.petted < 12 ? cat.pets + 1 : 1;
  if (t < act.crossUntil) { // he did warn you
    act.crossUntil = t + 5;
    if (++act.ignored < 3 || cat.route.length) return "is not amused";
    cat.pets = 0;
    let to = cat.spot;
    do to = (to + 1) % SPOTS.length; while (!allowed(to));
    setOff(to);
    return "has had enough";
  }
  if ((cat.pose === SLEEP || cat.pose === SUNNING) && !cat.route.length && cat.pets < 3) {
    Object.assign(cat, { petted: cat.pets === 1 ? -99 : t, until: Math.max(cat.until, t + 12) });
    if (cat.pets === 1) { cat.petted = t - 5.1; act.peekUntil = t + 2.2; return "opens one eye"; }
    return "purrs";
  }
  cat.petted = t;
  if (cat.pets > 7) { Object.assign(act, { crossUntil: t + 6, ignored: 0 }); return "is not amused"; }
  if (cat.route.length) { cat.route = []; cat.y = inBed(cat.x, cat.z) ? BED.height : 0; cat.pose = SIT; cat.facing = 1; }
  if (cat.pets >= 3 && cat.pose === SIT && cat.y === 0) cat.pose = STRETCH; // enough petting and he flops over
  cat.until = Math.max(cat.until, t + 12);
  return "purrs";
}
