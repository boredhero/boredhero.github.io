// One plant ID covers the five shoots at the original harvest slots. One
// extra instance draws the old card only in the transition beyond reach.
const SHOOTS = 5;
export const PARTS = 1 + SHOOTS * 9, DISTANCE = 3.25;

export const stems = (pickAt, regrow) => /* glsl */ `
// The stem and leaf pairs follow the same bending curve. The tip
// moves with the usual wind and touch, with the root pinned in the soil.
vec3 nodeAt(vec3 tip, vec2 bend, float h) {
  vec2 offset = tip.xz * (0.5 * h + 0.5 * h * h) + bend * h * h;
  return vec3(offset.x, tip.y * h, offset.y);
}
vec3 zinniaPiece(int id, int piece, vec3 foot, vec2 side, float maturity, float height, vec2 q) {
  int shoot = piece / 9, section = piece % 9;
  vec4 slot = texelFetch(uCards, ivec2(5 + shoot, id), 0);
  vec3 tip = slot.xyz * vHow.x;
  vec2 bend = side * vHow.z * (slot.y * slot.y) / (height * height);
  if (section == 8) {
    float picked = texelFetch(uCards, ivec2(${pickAt} + shoot / 4, id), 0)[shoot % 4];
    float ripe = maturity * clamp((uNow - picked) / ${regrow.toFixed(1)}, 0.0, 1.0);
    float radius = ripe > 0.02 ? slot.w * fruitScale(ripe, false) : 0.0;
    vFruit[0] = vec4(0.0, 0.0, radius, ripe);
    vec3 head = foot + nodeAt(tip, bend, 1.0);
    // Tilt the flower partly toward the eye. Even overhead the petal
    // pattern keeps a stable orientation relative to the bed.
    vec3 normal = normalize(vec3(slot.x, 0.68, slot.z) + 0.65 * normalize(uEye - head));
    vec3 across = normalize(cross(normal, vec3(0, 0, 1)));
    return head + radius * 1.22 * (across * q.x + cross(across, normal) * q.y);
  }
  if (section < 4) {
    float h = (float(section) + 0.5 * (q.y + 1.0)) * 0.25;
    float width = max((0.009 - 0.003 * h) * vHow.x, 0.4 * uCell.y * length(uEye - foot) / (uScale * uFocal));
    return foot + nodeAt(tip, bend, h) + vec3(side.x, 0, side.y) * q.x * width;
  }
  float pair = float(section - 4);
  vec2 dir = normalize(slot.xz);
  if (section % 2 == 1) dir = vec2(-dir.y, dir.x);
  vec3 axis = vec3(dir.x, 0.18 * dir.y, dir.y), across = vec3(-dir.y, 0.25, dir.x);
  float span = (0.154 - 0.014 * pair) * vHow.x;
  float h = 0.16 + 0.205 * pair;
  float start = floor(4.0 * h) * 0.25;
  vec3 node = mix(nodeAt(tip, bend, start), nodeAt(tip, bend, start + 0.25), 4.0 * (h - start));
  return foot + node + span * (axis * q.x + 0.33 * across * q.y);
}
`;

export const petals = /* glsl */ `
Ink zinniaInk(vec2 q, int piece, float pad, vec3 rgb, inout int part) {
  int section = piece % 9;
  Ink ink = Ink(vec4(0), rgb, -2.0);
  if (section == 8) {
    vec4 flower = vFruit[0];
    fieldAngle = 0.0;
    if (flower.z > pad * 0.5 && produce(q * flower.z * 1.22, flower.z, 9, flower.w, own, vec3(0.62, 0.74, 0.46), pad, ink))
      part = piece / 9 + 1;
  } else if (section < 4) {
    ink.c = vec4(0.46 + 0.12 * q.x, STROKE, 0.0, 0.5);
    ink.rgb *= vec3(0.94, 0.95, 0.73);
  } else {
    float t = min(abs(q.x), 1.0), level = float(section - 4);
    float rib = 0.10 * sin(3.14159 * t) * sign(q.x);
    float width = 0.046 + 0.89 * pow(max(0.0, sin(3.14159 * pow(t, 0.84))), 0.78);
    float d = (q.y - rib) / width;
    if (abs(d) > 1.0) return ink;
    float vein = 1.0 - smoothstep(0.06, 0.24, abs(d));
    float light = 0.46 + 0.075 * level + 0.14 * d + 0.1 * t + 0.20 * vein;
    ink.c = vec4(light - 0.23 * smoothstep(0.71, 1.0, abs(d)), VEIN, 0.0, t);
    ink.rgb *= mix(vec3(0.56, 0.76, 0.82), vec3(1.12, 1.04, 0.84), 0.24 * level + 0.22 * t);
  }
  return ink;
}
`;
