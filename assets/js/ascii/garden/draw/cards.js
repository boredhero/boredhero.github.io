// Every plant in the garden, and Percy, as cards. See ../../cards.js for how they are used.
import field from "./field.js";
import fruiting from "./fruiting.js";
import herbs from "./herbs.js";
import kit from "./kit.js";
import leafy from "./leafy.js";
import market from "./market.js";
import percy from "./percy.js";

export default ({ cat, regrow, bed }) => `
uniform vec4 uSeason, uPercy, uPercyState; // uPercy: x, height off the ground, z, pose
uniform float uPercySize;
SHARED vec4 vFruit[6]; // across, up, size, ripeness
SHARED vec4 vHow; // size, dryness, sideways bend, direction faced
#ifdef VERTEX_STAGE
void place(int id, vec2 corner, out vec3 world, out vec2 q) {
  vec3 foot = uPercy.xyz;
  if (id < ${cat}) { vec4 at = texelFetch(uCards, ivec2(0, id), 0); foot = vec3(at.x, ${bed.toFixed(3)}, at.y); }
  vec2 way = normalize(foot.xz - uEye.xz + 1e-4), side = vec2(way.y, -way.x); // square to the viewer
  if (id >= ${cat}) {
    q = vec2(corner.x * 1.16 - 0.58, corner.y * 0.8 - 0.03);
    world = foot + vec3(side.x * q.x, q.y, side.y * q.x) * uPercySize;
    vHow = vec4(0);
    for (int i = 0; i < 6; i++) vFruit[i] = vec4(0);
    return;
  }
  vec4 body = texelFetch(uCards, ivec2(0, id), 0), it = texelFetch(uCards, ivec2(1, id), 0), how = texelFetch(uCards, ivec2(10, id), 0);
  vec4 a = texelFetch(uCards, ivec2(11, id), 0), b = texelFetch(uCards, ivec2(12, id), 0);
  float ready = texelFetch(uCards, ivec2(3, id), 0).w, lift = 0.0, young = 1.0;
  bool bySize = ready > 1.5, whole = ready > 2.5; // see crops.js
  if (whole) { // pulled up and gone, then a seedling grows in its place
    float since = uNow - a.x, pull = since / 0.5;
    young = pull < 1.0 ? 1.0 - pull * pull * pull : smoothstep(1.0, 3.0, pull) * mix(0.2, 1.0, clamp(since / ${regrow.toFixed(1)}, 0.0, 1.0));
    lift = pull < 1.0 ? 0.45 * pull * pull : 0.0;
  }
  float size = how.x * young, tall = body.z * size, age = uNow - how.z;
  float shake = age < 2.5 ? exp(-age * 2.4) * sin(age * 15.0) * 0.165 : 0.0;
  float gust = (noise(vec2(uTime * 0.45 + it.y * 40.0, it.y * 9.0)) - 0.5) * 0.034;
  vHow = vec4(size, how.y, (gust + shake) * min(max(tall, 0.05), 1.2), atan(side.y, side.x));
  for (int i = 0; i < 6; i++) {
    vec4 slot = texelFetch(uCards, ivec2(4 + i, id), 0);
    float picked = whole ? a.x : i < 4 ? a[i] : b[i - 4], ripe = how.w * clamp((uNow - picked) / ${regrow.toFixed(1)}, 0.0, 1.0);
    float front = body.z > 0.7 ? smoothstep(-0.19, -0.06, -dot(slot.xz, way)) : 1.0; // fades as it goes round the back
    vFruit[i] = vec4(dot(slot.xz, side) * size, slot.y * size, (ripe > 0.02 || whole) && float(i) < it.z ? slot.w * front * (whole ? young : bySize ? 0.25 + 0.75 * ripe : 0.35 + 0.65 * min(1.0, ripe * 1.4)) : 0.0, ripe);
  }
  q = vec2((corner.x * 2.0 - 1.0) * body.w * size * 1.15, mix(-0.04, tall + 0.42, corner.y));
  world = foot + vec3(side.x * q.x, q.y + lift, side.y * q.x);
}
#else
vec3 own; // the colour of this plant's produce
float turn; // the way the plant faces, for leaves
${kit}
${fruiting}
${leafy}
${field}
${market}
${herbs}
Ink plant(vec2 q, int kind, float h, float seed, float pad, vec3 rgb, float dry) {
  Ink ink = Ink(vec4(0), rgb, -2.0);
  float row = seed * 37.0;
  if (!herbsPlant(q, kind, h, row, pad, rgb, dry, ink) && !marketPlant(q, kind, h, row, pad, rgb, dry, ink) && !fruitingPlant(q, kind, h, row, pad, rgb, dry, ink) && !leafyPlant(q, kind, h, row, pad, rgb, dry, ink)) fieldPlant(q, kind, h, row, pad, rgb, dry, ink);
  return ink;
}
// d is relative to the fruit's centre, r its size, both in metres.
bool produce(vec2 d, float r, int kind, float ripe, vec3 ripeRgb, vec3 rawRgb, float pad, inout Ink ink) {
  r = max(r, pad * 1.1);
  vec2 k = d / r;
  if (abs(k.x) > 3.2 || abs(k.y) > 3.6) return false;
  vec3 rgb = mix(rawRgb, ripeRgb, smoothstep(0.55, 0.97, ripe)), green = vec3(0.6, 0.76, 0.48);
  float inside = 9.0, lum = 0.0, skin = SKIN, thin = pad / r, shine = smoothstep(1.3, 0.1, length(k - vec2(-0.35, 0.4)));
  if (kind == 9 || kind == 15) skin = PETAL;
  else if (kind == 4) skin = BERRY;
  else if (kind == 5 || kind == 11) skin = SEED;
  if (!herbsFruit(k, kind, thin, shine, green, inside, lum, rgb, skin) && !marketFruit(k, kind, thin, shine, green, inside, lum, rgb, skin) && !fruitingFruit(k, kind, thin, shine, green, inside, lum, rgb, skin) && !leafyFruit(k, kind, thin, shine, green, inside, lum, rgb, skin)) fieldFruit(k, kind, thin, shine, green, inside, lum, rgb, skin);
  return finish(k, r, ripe, pad, inside, lum, rgb, skin, kind == 13, skin == PETAL, ink);
}

${percy}

bool draw(vec2 q, float pad, out vec4 ink_, out vec3 rgb, out int part) {
  part = 0;
  if (vId >= ${cat}) {
    Cat cat = percy(q, int(uPercy.w + 0.5), uPercyState, pad / uPercySize);
    ink_ = vec4(cat.lum, cat.mat, 0.06, cat.angle);
    rgb = cat.rgb;
    return cat.on;
  }
  vec4 body = texelFetch(uCards, ivec2(0, vId), 0), it = texelFetch(uCards, ivec2(1, vId), 0);
  vec4 leaf_ = texelFetch(uCards, ivec2(2, vId), 0), tone = texelFetch(uCards, ivec2(3, vId), 0);
  own = tone.rgb;
  float grow = max(vHow.x, 0.05), up = q.y / max(body.z * grow, 0.05);
  turn = vHow.w;
  q.x -= vHow.z * up * up;
  Ink ink = plant(q / grow, int(it.x + 0.5), body.z, it.y, pad / grow, mix(leaf_.rgb, vec3(0.86, 0.72, 0.5), vHow.y * 0.8), vHow.y);
  for (int j = 0; j < 6; j++) {
    vec4 fr = vFruit[j];
    if (fr.z <= pad * 0.5) continue; // too far away to make out
    if (produce(q - fr.xy, fr.z, int(leaf_.w + 0.5), fr.w, tone.rgb, tone.w > 1.5 ? tone.rgb : tone.w > 0.5 ? vec3(0.86, 0.46, 0.5) : vec3(0.62, 0.74, 0.46), pad, ink)) { part = j + 1; break; }
  }
  if (ink.c.y < 0.5) return false;
  if (it.w < 0.5 && uSeason.w > 0.5 && (ink.c.y == STROKE || ink.c.y >= LEAFY)) { // frost, fading in and out so it does not flicker
    float frost = smoothstep(0.5, 0.8, noise(q * 22.0)) * detail(0.045, pad);
    ink.rgb = mix(ink.rgb, vec3(0.9, 0.92, 1.0), frost * 0.85);
    ink.c.x += 0.16 * frost;
  }
  ink_ = ink.c;
  rgb = ink.rgb;
  return true;
}
#endif`;
