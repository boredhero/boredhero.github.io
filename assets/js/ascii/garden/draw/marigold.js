// One leafy bush, five pickable heads and their five stalks. Move the
// heads continuously out of the old card within the same range as zinnias.
export const HEADS = 5, MARIGOLD_PARTS = 1 + HEADS * 2;

export const stalks = (pickAt, regrow) => /* glsl */ `
vec3 marigoldPiece(int id, int piece, vec3 foot, vec2 way, vec2 side, float maturity, float height, float coverage, vec2 q) {
  int i = piece % ${HEADS};
  vec4 slot = texelFetch(uCards, ivec2(5 + i, id), 0);
  vec3 right = vec3(side.x, 0, side.y), up = tiltedUp(foot, way, 0.45, 0.35);
  float across = dot(slot.xz, side) * vHow.x;
  float level = slot.y / height;
  vec3 head = foot + right * (across + vHow.z * level * level) + up * slot.y * vHow.x;
  head.xz += way * (dot(slot.xz, way) * vHow.x * coverage);
  vShoot.z = level;
  if (piece < ${HEADS}) {
    float picked = texelFetch(uCards, ivec2(${pickAt} + i / 4, id), 0)[i % 4];
    float ripe = maturity * clamp((uNow - picked) / ${regrow.toFixed(1)}, 0.0, 1.0);
    float radius = ripe > 0.02 ? slot.w * fruitScale(ripe, false) : 0.0;
    // Leave room for produce()'s 1.1 * pad minimum, especially on Light
    // and in half-resolution reflections. Keep the true radius for culling.
    vec3 toEye = uEye - head;
    if (uFlip > 0.5) toEye.y = uEye.y + head.y;
    float pad = 0.5 * uCell.y * length(toEye) / (uScale * uFocal);
    float extent = radius > 0.0 ? 1.22 * max(radius, 1.1 * pad) : 0.0;
    vFruit[0] = vec4(extent, 0.0, radius, ripe);
    // The ruffled heads are round even when seen from overhead.
    vec3 face = normalize(cross(right, uEye - head));
    return head + extent * (right * q.x + mix(up, face, coverage) * q.y);
  }
  vec3 root = foot + right * (0.3 * across) + up * (0.05 * vHow.x);
  float width = max(0.012 * vHow.x, 0.4 * uCell.y * length(uEye - foot) / (uScale * uFocal));
  vFruit[0] = vec4(width, slot.y - 0.05, 0, 0);
  return mix(root, head, 0.5 + 0.5 * q.y) + right * width * q.x;
}`;

export const ruffles = /* glsl */ `
Ink marigoldInk(vec2 q, int piece, float pad, vec3 leaves, float seed, inout int part) {
  Ink ink = Ink(vec4(0), leaves, -2.0);
  vec4 data = vFruit[0];
  if (piece < ${HEADS}) {
    fieldRow = seed * 37.0;
    fieldAngle = 0.0;
    if (data.z > pad * 0.5 && produce(q * data.x, data.z, 43, data.w, own, vec3(0.62, 0.74, 0.46), pad, ink))
      part = piece + 1;
  } else {
    // A green cup swells just below the flower, even after picking.
    float below = (0.5 - 0.5 * q.y) * data.y;
    bool cup = below > 0.02 && below < 0.05;
    if (abs(q.x) * data.x <= max((cup ? 0.012 : 0.0045) * vHow.x, pad * 0.65)) {
      ink.c = vec4(cup ? 0.62 : 0.58, STROKE, 0.0, 0.5);
      if (cup) ink.rgb *= vec3(1.05, 1.05, 0.9);
    }
  }
  return ink;
}`;
