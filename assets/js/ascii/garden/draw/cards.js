// Every plant in the garden, and Percy, as cards. See ../../cards.js for how they are used.
import { MARIGOLD_PARTS, ruffles, stalks } from "./marigold.js";
import { DISTANCE, PARTS, petals, stems } from "./zinnia.js";
import { GLASS } from "../plan.js";
import { GUST } from "../gust.js";
import decor, { holiday, hats } from "./decor.js";
import beans from "./beans.js";
import { canopy } from "./canopy.js";
import field, { vines } from "./field.js";
import fruiting, { line, blade, tomato, bloom } from "./fruiting.js";
import greens from "./greens.js";
import herbs from "./herbs.js";
import kit from "./kit.js";
import leafy, { leaves } from "./leafy.js";
import market, { podShapes } from "./market.js";
import peppers from "./peppers.js";
import percy, { outlines } from "./percy.js";

// Which program draws a crop, by its shape number. Its plant and produce must be in the same file.
const FILES = { 3: 4, 4: 0, 5: 4, 6: 0, 7: 0, 13: 0, 1: 1, 2: 7, 58: 7, 10: 1, 20: 1, 21: 1, 22: 1, 23: 1, 24: 1, 62: 5, 11: 6, 51: 6, 52: 6 };

// Each fragment gets only its own artwork and the helpers it borrows,
// in declaration order. The first eight names also select the Plant/Fruit pair.
const drawings = [
  ["leafy", leaves, leafy],
  ["fruiting", line, blade, tomato, bloom, fruiting],
  ["field", line, vines, field],
  ["market", line, blade, tomato, bloom, vines, podShapes, market],
  ["herbs", herbs],
  ["greens", line, leaves, vines, podShapes, greens],
  ["beans", line, podShapes, beans],
  ["peppers", line, blade, bloom, peppers],
  ["decor", outlines, holiday, decor],
  ["percy", outlines, percy, holiday, hats],
];
export const FAMILIES = drawings.length, PERCY = 9;
export const SLOTS = 10, PICKS = 120; // the most fruit hung by crops.js on one plant, and the most it can bear in all
export const PICK_AT = 5 + SLOTS; // where the picks start in a plant's row, after its fruit places. See fill() in ../play.js
export const family = (shape) => (shape > 99 ? 8 : FILES[shape] ?? (shape > 89 ? 7 : shape > 84 ? 6 : shape > 79 ? 5 : shape > 69 ? 4 : shape > 49 ? 3 : 2));

// The card and its contact shadow use the same regrowth and fruit scaling.
export const GROWTH = `
float seedling(float pull, float age) {
  return smoothstep(1.0, 3.0, pull) * mix(0.2, 1.0, clamp(age, 0.0, 1.0));
}
float fruitScale(float ripe, bool bySize) {
  return bySize ? 0.25 + 0.75 * ripe : 0.35 + 0.65 * min(1.0, ripe * 1.4);
}`;

const shared = /* glsl */ `
uniform vec4 uSeason, uPercy, uPercyState; // uPercy: x, height off the ground, z, pose
uniform float uPack, uPercySize, uHoliday, uBlown;
uniform vec4 uGale; // rain, wind, and the lightning's place and shape
uniform vec3 uExtras; // see storm.js
SHARED vec3 vShoot; // piece (-1 for a single card), coverage, height on the stem
SHARED vec4 vFruit[${SLOTS}]; // across, up, size, ripeness
SHARED vec4 vHow; // size, dryness, sideways bend, direction faced
SHARED float vGust; // how much of the pale underside of a leaf shows
SHARED float vFace; // how squashed a sunflower's head looks from here: 1 is not at all
`;

const placement = ({ cat, regrow, bed }) => /* glsl */ `
${GROWTH}
${GUST}
${canopy}
// Pivot around the base when seen from above. Shallow views stay upright.
vec3 tiltedUp(vec3 foot, vec2 way, float amount, float limit) {
  float angle = atan(uEye.y - foot.y, max(0.001, length(foot.xz - uEye.xz)));
  float lean = min(limit, amount * max(angle - 0.21, 0.0));
  return vec3(way.x * sin(lean), cos(lean), way.y * sin(lean));
}

// Select by shape, not current height: a young tomato still grows upright.
bool lowCrop(int shape) {
  return (shape >= 40 && shape <= 43) || shape == 60 || shape == 83 || shape == 84 // zucchini, squash, pumpkins, marigolds and melons
      || shape == 56 || shape == 57 || shape == 80 || shape == 81 // cabbage, romaine, broccoli and kohlrabi
      || shape == 10 || shape == 62 // strawberries and radishes
      || shape == 100 || (shape >= 106 && shape <= 108) || shape == 114 // pumpkin lanterns, eggs, baskets, rabbits and cakes
      || (shape >= 116 && shape <= 119) || (shape >= 121 && shape <= 124) // hearts, roses, shamrocks, gold, saplings, globes, horns and turkeys
      || shape == 3 || (shape >= 70 && shape <= 75); // basil and low herbs from thyme through chives
}

// How far to the left or right of its truss a tomato hangs. See truss in crops.js.
float aside(int shape, float tall, int i, float seed) {
  if (shape == 0) return (i == 0) == (fract(seed * 13.0) > 0.5) ? 0.12 : -0.12; // ears of corn lean out to either side
  if (shape != 1 && shape != 50) return 0.0;
  bool big = shape == 50, cherry = tall > 1.85;
  int each = big ? 4 : 3, j = i % each;
  float s = cherry || fract(seed * 13.0 + float(i / each) * 0.5) > 0.5 ? 1.0 : -1.0;
  return s * (big ? (j == 0 ? -0.088 : j == 1 ? 0.08 : j == 2 ? -0.066 : 0.05) : cherry ? (j == 1 ? 0.04 : -0.04) : j == 0 ? -0.042 : j == 1 ? 0.042 : -0.012);
}
${stems(PICK_AT, regrow)}
${stalks(PICK_AT, regrow)}
void place(int id, vec2 corner, out vec3 world, out vec2 q) {
  vShoot = vec3(-1, 0, 0);
  vFace = 1.0;
  vGust = 0.0;
  vec3 foot = uPercy.xyz;
  if (id < ${cat}) { vec4 at = texelFetch(uCards, ivec2(0, id), 0); foot = vec3(at.x, ${bed.toFixed(3)}, at.y); }
  vec2 way = normalize(foot.xz - uEye.xz + 1e-4), side = vec2(way.y, -way.x); // square to the viewer
  if (id >= ${cat}) {
    q = vec2(corner.x * 1.16 - 0.58, corner.y * 0.8 - 0.03);
    vec3 up = tiltedUp(foot, way, 0.62, 0.55);
    world = foot + (vec3(side.x, 0, side.y) * q.x + up * q.y) * uPercySize;
    vHow = vec4(0);
    for (int i = 0; i < ${SLOTS}; i++) vFruit[i] = vec4(0);
    return;
  }
  vec4 body = texelFetch(uCards, ivec2(0, id), 0), it = texelFetch(uCards, ivec2(1, id), 0), how = texelFetch(uCards, ivec2(4, id), 0);
  float ready = texelFetch(uCards, ivec2(3, id), 0).w, lift = 0.0, young = 1.0;
  bool bySize = ready > 1.5, whole = ready > 2.5; // see crops.js
  bool shadow = uShadowBounds.z > 0.0;
  if (whole) { // pulled up and gone, then a seedling grows in its place
    float since = uNow - texelFetch(uCards, ivec2(${PICK_AT}, id), 0).x, pull = since / 0.5;
    if (shadow) pull = max(3.0, pull); // cache the seedling, never the brief lift into the air
    young = pull < 1.0 ? 1.0 - pull * pull * pull : seedling(pull, since / ${regrow.toFixed(1)});
    lift = pull < 1.0 ? 0.45 * pull * pull : 0.0;
  }
  if (it.x > 99.5) { foot.y = how.y; how.y = 0.0; } // a decoration: this is its height
  float size = how.x * young, tall = body.z * size, age = uNow - how.z;
  // A nudge when touched, small and short, so the next berry stays under your finger. Decorations wobble more
  float shake = shadow || age > 2.5 ? 0.0 : it.x > 99.5 ? exp(-age * 2.4) * sin(age * 15.0) * 0.165 : exp(-age * 5.0) * sin(age * 15.0) * 0.04;
  // Low foliage keeps its existing tilt. Bend it and individual flower
  // stems along the same curve used for a shake.
  float bend = aId - float(id);
  bool low = lowCrop(int(it.x));
  if (it.x == 15.0 || low) {
    shake += bend * 0.65;
    bend = 0.0;
  }
  float blow = foot.z > ${GLASS.from.toFixed(1)} && foot.z < ${GLASS.to.toFixed(1)} && abs(foot.x) < ${GLASS.half.toFixed(1)} ? 0.0 : uGale.y * uGale.y; // no wind under glass
  float gust = (noise(vec2((uTime + (blow > 0.0 ? uBlown : 0.0)) * 0.45 + it.y * 40.0, it.y * 9.0)) - 0.5) * (0.034 + 0.13 * blow) - 0.1 * blow * side.x;
  // Short plants can bow within the card. Tall crops need the whole
  // card to pivot or the tips would disappear off its edge.
  vec2 lean = vec2(0);
  if (blow > 0.0 && uGust.w > 0.0 && it.x < 99.5 && !shadow) {
    float wave = gustAt(foot.xz);
    vec2 slope = gustSlope(wave, tall);
    float pivot = smoothstep(1.0, 1.4, tall);
    gust += dot(slope, side) * (1.0 - pivot);
    lean = slope * pivot;
    vGust = max(wave, 0.0);
  }
  if (it.x > 99.5 || shadow && uExtras.z > 0.5) gust = 0.0; // swayingSun bends the stored shadows itself
  vHow = vec4(size, how.y, (gust + shake) * min(max(tall, 0.05), 1.2), atan(side.y, side.x));
  if (gl_VertexID >= 4) {
    bool bush = it.x == 43.0;
    int piece = gl_InstanceID % (bush ? ${MARIGOLD_PARTS} : ${PARTS}) - 1;
    float coverage = 1.0 - smoothstep(2.5, ${DISTANCE}, length(foot.xz - uEye.xz));
    if (bush) {
      vShoot.x = piece < 0 ? -2.0 : float(piece); // -2 keeps just the leaves and buds
    } else {
      vShoot.xy = vec2(float(piece), coverage);
      if (piece < 0 ? coverage == 1.0 : coverage == 0.0) { world = foot; q = vec2(0); return; }
    }
    if (piece >= 0) {
      q = corner * 2.0 - 1.0;
      if (bush) world = marigoldPiece(id, piece, foot, way, side, how.w, body.z, coverage, q);
      else {
        world = zinniaPiece(id, piece, foot, side, how.w, body.z, q);
        vShoot.z = (world.y - foot.y) / max(tall, 0.05);
      }
      vHow.z = 0.0; // the geometry has already bent with the wind
      return;
    }
  }
  for (int i = 0; i < ${SLOTS}; i++) {
    vec4 slot = texelFetch(uCards, ivec2(5 + i, id), 0);
    int when = whole ? 0 : i;
    float picked = texelFetch(uCards, ivec2(${PICK_AT} + when / 4, id), 0)[when % 4], ripe = how.w * clamp((uNow - picked) / ${regrow.toFixed(1)}, 0.0, 1.0);
    float front = body.z > 0.7 ? smoothstep(-0.19, -0.06, -dot(slot.xz, way)) : 1.0; // fades as it goes round the back
    vFruit[i] = vec4((dot(slot.xz, side) + aside(int(it.x), body.z, i, it.y)) * size, slot.y * size, (ripe > 0.02 || whole) && float(i) < it.z ? slot.w * front * (whole ? young : fruitScale(ripe, bySize)) : 0.0, ripe);
  }
  q = vec2((corner.x * 2.0 - 1.0) * body.w * size * 1.15, mix(it.x == 4.0 || it.x == 54.0 || it.x == 6.0 || it.x == 62.0 ? -0.16 : it.x == 53.0 || it.x == 7.0 || it.x == 59.0 || it.x == 82.0 ? -0.24 : it.x == 81.0 ? -0.1 : -0.04, tall + 0.42, corner.y));
  if (it.x == 14.0) { // too tall to tilt, so only its head turns to face you
    float away = length(foot.xz - uEye.xz), above = foot.y + tall - uEye.y;
    vFace = max(away / length(vec2(away, above)), 0.72);
  }
  // Rotate the art and all its fruit about the root. The small extra
  // curve bends the upper stem more than the base, on top of any wind.
  if (bend != 0.0) {
    float c = cos(bend), s = sin(bend);
    vec2 delta = vec2(c * q.x + s * q.y, c * q.y - s * q.x);
    world = foot + vec3(side.x * delta.x, delta.y + lift, side.y * delta.x);
    vHow.z += 0.155 * s * tall;
  } else if (low) {
    // Tilt the whole plant together, keeping the harvest lift vertical.
    vec3 up = tiltedUp(foot, way, 0.45, 0.35);
    world = foot + vec3(side.x * q.x, lift, side.y * q.x) + up * q.y;
  } else {
    world = foot + vec3(side.x * q.x, q.y + lift, side.y * q.x);
  }
  // The sun pass keeps the upright silhouettes independent of the viewer.
  if (!shadow && !low) openCanopy(int(it.x), foot, way, lift, world);
  // Rotate the visible card and its pick IDs together about the root.
  if (dot(lean, lean) > 0.0) {
    vec3 up = normalize(vec3(lean.x, 1.0, lean.y));
    vec3 across = normalize(vec3(side.x, -dot(lean, side), side.y));
    world += (up - vec3(0, 1, 0)) * q.y + (across - vec3(side.x, 0, side.y)) * q.x;
  }
}`;

const paint = ({ regrow }) => /* glsl */ `
vec3 own; // the colour of this plant's produce
float ripeness(int i) { // of one fruit, straight from when it was picked
  float picked = texelFetch(uCards, ivec2(${PICK_AT} + i / 4, vId), 0)[i % 4];
  return texelFetch(uCards, ivec2(4, vId), 0).w * clamp((uNow - picked) / ${regrow.toFixed(1)}, 0.0, 1.0);
}
float turn; // the way the plant faces, for leaves
float askew; // how far an onion or a head of garlic leans over
// On its way out of the ground, just after a click
bool pulled() { return uNow - texelFetch(uCards, ivec2(${PICK_AT}, vId), 0).x < 0.7; }
// How far q is above the soil round a stem or root this wide: a crumbly line that curves round the front.
float outOfSoil(vec2 q, float wide) {
  if (pulled()) return 1.0;
  float v = clamp(q.x / wide, -1.0, 1.0);
  return q.y + 0.4 * wide * sqrt(1.0 - v * v) - 0.007 * (noise(vec2(q.x * 130.0, float(vId))) - 0.4);
}
// Potatoes and sweet potatoes stay under the soil until they are ready, then push up out of it: seeing one means it is ripe.
// 0 buried, 1 showing. Pulled up, they show too.
float surfaced() { return pulled() ? 1.0 : smoothstep(0.86, 0.97, ripeness(0)); }
// Onions, garlic, beets and radishes stay down too. Only their leaves show until the whole plant is lifted by the
// swelling root. How deep each starts, in metres:
float buried(int shape, vec3 tone) { return shape == 54 ? 0.13 : shape == 4 ? 0.11 : shape == 6 ? 0.1 : shape == 62 ? (tone.r > 0.9 && tone.b < 0.4 ? 0.11 : 0.09) : 0.0; }
float sunk = 0.0, sunkFruit = 0.0; // how far down this one is, and the same in units of its root
// Onions, garlic, beets and radishes sit in the soil with only their shoulders showing. How far k is above it, in units of the bulb.
// level: where the soil comes to. It curves round the front, as you look down on it. Pulled up, the whole bulb shows.
float aboveSoil(vec2 k, float level) {
  if (pulled()) return 9.0;
  level += sunkFruit;
  k = vec2(k.x * cos(askew) + k.y * sin(askew), k.y * cos(askew) - k.x * sin(askew)); // the soil stays level
  return k.y - level + 0.55 * sqrt(max(1.0 - k.x * k.x, 0.0)) - 0.09 * (noise(vec2(k.x * 6.0, float(vId))) - 0.5);
}
${kit}`;

const crop = (name) => /* glsl */ `
Ink plant(vec2 q, int kind, float h, float seed, float pad, vec3 rgb, float dry) {
  Ink ink = Ink(vec4(0), rgb, -2.0);
  float row = seed * 37.0;
  ${name}Plant(q, kind, h, row, pad, rgb, dry, ink);
  return ink;
}
// d is relative to the fruit's centre, r its size, both in metres.
bool produce(vec2 d, float r, int kind, float ripe, vec3 ripeRgb, vec3 rawRgb, float pad, inout Ink ink) {
  r = max(r, pad * 1.1);
  vec2 k = d / r;
  k.y *= vFace;
  sunkFruit = sunk / r;
  if (abs(k.x) > 3.2 || abs(k.y) > 3.6) return false;
  vec3 rgb = mix(rawRgb, ripeRgb, smoothstep(0.55, 0.97, ripe)), green = vec3(0.6, 0.76, 0.48);
  float inside = 9.0, lum = 0.0, skin = SKIN, thin = pad / r, shine = smoothstep(1.3, 0.1, length(k - vec2(-0.35, 0.4)));
  if (kind == 9 || kind == 15) skin = PETAL;
  else if (kind == 4 || kind == 20) skin = BERRY;
  else if (kind == 5 || kind == 11) skin = SEED;
  ${name}Fruit(k, kind, thin, shine, green, inside, lum, rgb, skin);
  // Some kinds shade themselves. Only their own family defines the extra state.
  bool shaded = skin == PETAL || kind == 11 || kind == 62 || kind == 53 || kind == 55;
#if FAMILY == 0
  shaded = shaded || (kind == 10 && leafyKind == 6);
#elif FAMILY == 2
  shaded = shaded || fieldAngle != 0.0;
#elif FAMILY == 4 || FAMILY == 6
  shaded = true;
#endif
  bool hit = finish(kind, k, r, ripe, pad, inside, lum, rgb, skin, kind == 13, shaded, ink);
#if FAMILY == 2
  if (hit && inside < 1.0 && fieldAngle != 0.0) ink.c.w = fieldAngle;
#endif
#if FAMILY == 4
  if (hit && inside < 1.0 && herbsAngle != 0.0) ink.c.w = herbsAngle;
  if (herbsGap && ink.c.y > 0.5) return true;
#endif
  return hit;
}`;

// Only D3D11 supplies a fixed shape. Berries draw their own clusters, so
// their table rows have no separate fruit slots for the produce loop.
const draw = (shape, berries) => /* glsl */ `
bool draw(vec2 q, float pad, out vec4 ink_, out vec4 color, out int part) {
  part = 0;
#if FAMILY == 9
  percyCell = vec2(length(dFdx(q)), abs(dFdy(q.y)));
#endif
#if FAMILY == 8 || FAMILY == 9
  // You can walk through decorations and Percy. Plants stay solid up to the near plane.
  float deep = 1.0 / gl_FragCoord.w;
  if (deep < 0.65 && hash(gl_FragCoord.xy) > smoothstep(0.35, 0.65, deep)) return false;
#endif
#if FAMILY == 9
  {
    Cat cat = percy(q, int(uPercy.w + 0.5), uPercyState, pad / uPercySize);
    ink_ = vec4(cat.lum, cat.mat, 0.06, cat.angle);
    color = vec4(cat.rgb, 0.0);
    return cat.on;
  }
#else
  vec4 body = texelFetch(uCards, ivec2(0, vId), 0), it = texelFetch(uCards, ivec2(1, vId), 0);
  vec4 leaf_ = texelFetch(uCards, ivec2(2, vId), 0), tone = texelFetch(uCards, ivec2(3, vId), 0);
  own = tone.rgb;
  float grow = max(vHow.x, 0.05), up = q.y / max(body.z * grow, 0.05);
  turn = vHow.w;
#if FAMILY == 2
  if (vShoot.x == -2.0) it.z = 0.0;
  if (vShoot.x >= 0.0) up = vShoot.z; // q is local to each individual leaf
  // The card and the individual pieces cover complementary cells as
  // the plant recedes. Inside picking distance only the pieces remain.
  if (vShoot.y > 0.0 && vShoot.y < 1.0 && (hash(gl_FragCoord.xy) < vShoot.y) != (vShoot.x >= 0.0)) return false;
#endif
  q.x -= vHow.z * up * up;
  askew = it.x == 4.0 || it.x == 54.0 ? sin(it.y * 211.0 - turn) * mix(0.09, 0.22, fract(it.y * 57.0)) : 0.0;
  if (askew != 0.0) q = vec2(q.x * cos(askew) - q.y * sin(askew), q.x * sin(askew) + q.y * cos(askew));
  sunk = pulled() ? 0.0 : buried(int(it.x + 0.5), tone.rgb) * grow;
  if (sunk > 0.0) { sunk *= 1.0 - surfaced(); if (q.y < 0.006 * noise(vec2(q.x * 90.0, float(vId)))) sunk = -sunk; }
  bool under = sunk < 0.0; // this part of it is still below ground
  sunk = abs(sunk); q.y += sunk;
#if FAMILY == 8
  {
    Ink ink = Ink(vec4(0), vec3(1), -2.0);
    decor(q / grow, int(it.x + 0.5), body.z, it.y, pad / grow, tone.rgb, ink);
    ink_ = ink.c;
    color = vec4(ink.rgb, 0.0);
    return ink.c.y > 0.5;
  }
#else
  vec3 leaves = mix(leaf_.rgb, vec3(0.86, 0.72, 0.5), vHow.y * 0.8);
  Ink ink;
#if FAMILY == 2
  if (vShoot.x >= 0.0) {
    if (it.x == 43.0) ink = marigoldInk(q, int(vShoot.x), pad, leaves, it.y, part);
    else ink = zinniaInk(q, int(vShoot.x), pad, leaves, part);
  }
  else
#endif
  {
${berries ? "it.z=0.0;" : ""}ink=plant(q/grow,${shape},body.z,it.y,pad/grow,leaves,vHow.y);
    for (int j = 0; j < ${SLOTS} && float(j) < it.z; j++) {
      vec4 fr = vFruit[j];
      if (fr.z <= pad * 0.5) continue; // too far away to make out
      if (produce(q - fr.xy, fr.z, int(leaf_.w + 0.5), fr.w, tone.rgb, tone.w > 1.5 ? tone.rgb : tone.w > 0.5 ? vec3(0.86, 0.46, 0.5) : vec3(0.62, 0.74, 0.46), pad, ink)) { part = j + 1; break; }
    }
  }
#if FAMILY == 1 || FAMILY == 3
trussStalks(q/grow,${shape},body.z,it.y*37.0,pad/grow,mix(leaf_.rgb,vec3(0.86,0.72,0.5),vHow.y*0.8),vHow.y,part,ink);
#endif
#if FAMILY == 7
  peppersCover(q / grow, int(it.x + 0.5), body.z, pad / grow, mix(leaf_.rgb, vec3(0.86, 0.72, 0.5), vHow.y * 0.8), ink);
#elif FAMILY == 2 || FAMILY == 3 || FAMILY == 5
#if FAMILY == 5
  if (it.x == 80.0) broccoliTuck(q / grow, pad / grow, leaf_.rgb, ink);
#elif FAMILY == 2
  if (it.x == 0.0) cornClasp(q / grow, pad / grow, mix(leaf_.rgb, vec3(0.86, 0.72, 0.5), vHow.y * 0.8), ink);
#endif
  vineStalks(q / grow, int(it.x + 0.5), body.z, it.y * 37.0, pad / grow, mix(leaf_.rgb, vec3(0.86, 0.72, 0.5), vHow.y * 0.8), vHow.y, part, ink);
#elif FAMILY == 1
  if (part == 0) part = frPart;
#endif
  if (ink.c.y < 0.5 || under && sunk > 0.004) return false;
  if (it.w < 0.5 && uSeason.w > 0.5 && (ink.c.y == STROKE || ink.c.y >= LEAFY)) { // frost, fading in and out so it does not flicker
    float frost = smoothstep(0.5, 0.8, noise(q * 22.0)) * detail(0.045, pad);
    ink.rgb = mix(ink.rgb, vec3(0.9, 0.92, 1.0), frost * 0.85);
    ink.c.x += 0.16 * frost;
  }
  // Powder collects on the higher, brighter parts of the foliage first.
  // Use the plant's local space, including its own bend in the wind.
  if (it.w < 0.5 && uPack > 0.0 && (ink.c.y == STROKE || ink.c.y >= LEAFY || it.x == 56.0)) {
    float clump = noise(q * vec2(14.0, 24.0) + it.y * 80.0);
    float surface = 0.36 * min(up, 1.0) + 0.25 * ink.c.x + 0.48 * clump;
    float dust = smoothstep(0.93, 1.1, surface + 0.45 * uPack) * smoothstep(0.0, 0.33, uPack);
    ink.rgb = mix(ink.rgb, vec3(0.85, 0.93, 1.0), dust);
    ink.c.x = mix(ink.c.x, 0.53 + 0.31 * clump, dust);
    if (dust > 0.65) ink.c.y = SNOW;
  }
  // The leaves of beets, kale and zinnias are painted in dabs
  if ((it.x == 6.0 || it.x == 13.0 || it.x == 15.0) && (ink.c.y == LEAFY || ink.c.y == VEIN)) ink.c.y = DAB;
  if (vGust > 0.0 && (ink.c.y == LEAFY || ink.c.y == VEIN || ink.c.y == DAB || ink.c.y == STROKE)) {
    float show = vGust * smoothstep(0.12, 0.72, up);
    ink.rgb = mix(ink.rgb, vec3(0.85, 0.98, 0.68), 0.48 * show);
    ink.c.x += 0.23 * show;
    ink.c.w += 0.1 * show;
  }
  ink_ = ink.c;
  color = vec4(ink.rgb, fruitY);
  return true;
#endif
#endif
}`;

export default function art(cards) {
  const common = shared + paint(cards);
  return {
    vertex: shared + placement(cards),
    fragment(family, shape) {
      const [name, ...parts] = drawings[family];
      const plant = family < 8 ? crop(name) : "";
      return common + parts.join("\n") + plant + (family === 2 ? petals + ruffles : "") + draw(shape ?? "int(it.x+0.5)", shape === 10 || (shape >= 20 && shape <= 24));
    },
  };
}
