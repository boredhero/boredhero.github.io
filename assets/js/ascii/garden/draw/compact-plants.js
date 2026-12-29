// A single drawing for all eight plant families. Keep the original placement,
// wind, fruit slots and pick IDs, with a small amount of work per character.
import { PICK_AT, SLOTS } from "./cards.js";
import { HEADS } from "./marigold.js";

export const compactPlants = regrow => /* glsl */ `
uniform vec4 uSeason;
uniform float uPack;
SHARED vec3 vShoot;
SHARED vec4 vFruit[${SLOTS}], vHow;
SHARED float vFace, vGust;

// Clusters of little fruit have individual pick times but no vertex slots.
// Locate one berry by its row and column instead of testing up to 120.
vec4 berry(vec2 q, vec2 size, int shape, float seed, inout int slot) {
  bool small = shape == 10 || shape == 1;
  int columns = small ? (shape == 10 ? 7 : 3) : shape == 23 ? 14 : 12;
  int rows = small ? 21 / columns : shape == 21 || shape == 23 ? 8 : 10;
  vec2 spacing = size * vec2(shape == 1 ? 0.76 : 1.34, 0.72) / vec2(columns, rows);
  vec2 origin = vec2(float(columns) * 0.5, shape == 10 ? -0.4 : -float(rows) * 0.28);
  vec2 pos = q / spacing + origin;
  if (any(lessThan(pos, vec2(0))) || any(greaterThanEqual(pos, vec2(columns, rows)))) return vec4(0);
  vec2 cell = floor(pos);
  slot += int(cell.y) * columns + int(cell.x);
  float picked = texelFetch(uCards, ivec2(${PICK_AT} + slot / 4, vId), 0)[slot % 4];
  float ripe = texelFetch(uCards, ivec2(4, vId), 0).w * clamp((uNow - picked) / ${regrow.toFixed(1)}, 0.0, 1.0);
  vec2 center = (cell + 0.5 + 0.36 * (vec2(hash(cell + seed), hash(cell - seed)) - 0.5) - origin) * spacing;
  float radius = min(0.034, min(spacing.x, spacing.y) * 0.36) * min(1.0, 0.28 + 1.8 * ripe);
  return vec4(center, ripe > 0.02 ? radius : 0.0, ripe);
}

bool draw(vec2 q, float pad, out vec4 ink, out vec4 color, out int part) {
  vec4 body = texelFetch(uCards, ivec2(0, vId), 0), it = texelFetch(uCards, ivec2(1, vId), 0);
  vec4 leaf = texelFetch(uCards, ivec2(2, vId), 0), tone = texelFetch(uCards, ivec2(3, vId), 0);
  int shape = int(it.x), kind = int(leaf.w);
  float grow = max(vHow.x, 0.05);
  vec2 size = body.wz * grow;
  float up = q.y / size.y;
  q.x -= vHow.z * up * up;
  vec3 rgb = mix(leaf.rgb, vec3(0.87, 0.68, 0.41), vHow.y);
  ink = vec4(0);
  color = vec4(rgb, 0);
  part = 0;
  bool bush = shape == 43;
  bool piece = vShoot.x >= 0.0;
  if (vShoot.y > 0.0 && vShoot.y < 1.0 && (hash(gl_FragCoord.xy) < vShoot.y) != piece) return false;
  int count = vShoot.x == -2.0 ? 0 : int(it.z);
  if (piece) {
    // Nearby zinnias and marigolds are drawn stem by stem.
    int section = int(vShoot.x) % 9;
    up = vShoot.z;
    bool head = bush ? vShoot.x < ${HEADS.toFixed(1)} : section == 8;
    count = head ? 1 : 0;
    if (head) q *= bush ? vFruit[0].x : vFruit[0].z * 1.22;
    else if (bush || section < 4) {
      if (bush && abs(q.x) * vFruit[0].x > max(0.005 * grow, pad * 0.7)) return false;
      ink = vec4(0.54 + 0.14 * q.x, STROKE, 0, 0.5);
    } else {
      if (abs(q.y) > 0.9 * sin(abs(q.x) * 3.14159)) return false;
      ink = vec4(0.62 + 0.2 * q.y + 0.18 * step(abs(q.y), 0.1), VEIN, 0, abs(q.x));
    }
  } else {
    // Pairs of tapered leaves arch away from the central stem. Offset the
    // tiers on opposite sides and vary their length with the plant's seed.
    bool blade = shape == 0 || shape == 4 || shape == 7 || shape == 54 || shape == 59 || shape == 75 || shape == 82;
    float tiers = clamp(3.0 + 3.5 * body.z, 4.0, 9.0);
    float side = step(0.0, q.x), level = up * tiers - side * 0.44;
    float x = abs(q.x) / size.x;
    float arch = x * (blade ? 3.6 : 2.4) - x * x * (blade ? 2.6 : 1.7);
    float row = floor(level - arch + 0.5);
    float shade = hash(vec2(row + side * 9.0, it.y));
    float t = x / (0.54 + 0.4 * shade) * (1.0 + 0.36 * max(0.0, up));
    float rib = level - arch - row;
    float width = (blade ? 0.19 : 0.48) * sin(3.14159 * t);
    if (row >= 0.0 && row < tiers && t < 1.0 && abs(rib) < width + 0.035) {
      float vein = 1.0 - smoothstep(0.025, 0.11, abs(rib));
      ink = vec4(0.39 + 0.28 * shade + 0.22 * rib + 0.23 * vein, blade ? STROKE : LEAFY, 0, sign(q.x) * (0.36 - 0.37 * x));
    } else if (up >= 0.0 && up < 1.0 && abs(q.x) < max(pad * 0.7, 0.022 * size.x)) {
      ink = vec4(0.58, STROKE, 0, 0.5);
    }
  }
  bool clusters = (shape >= 20 && shape <= 24) || shape == 10 || kind == 0;
  int total = clusters ? count + 1 : count;
  for (int i = 0; i < total; i++) {
    int slot = i;
    vec4 f;
    if (i == count) f = berry(q, size, shape, it.y, slot);
    else f = vFruit[i];
    if (f.z < pad * 0.5) continue;
    // The fruit is attached to its own twig even where it clears the leaves.
    if (!piece && i < count && ink.y < 0.5 && f.y > 0.12 && abs(f.x) > 0.01) {
      float t = q.x / f.x;
      float twig = f.y + min(size.y * 0.16, 0.15) * (1.0 - t * t);
      if (t >= 0.0 && t <= 1.0 && abs(q.y - twig) < max(0.005, pad * 0.68))
        ink = vec4(0.56, STROKE, 0, -sign(f.x) * t * 0.34);
    }
    bool root = shape == 4 || shape == 6 || shape == 54 || shape == 53 || shape == 55 || shape == 62;
    if (root && f.w < 0.97 && uNow - texelFetch(uCards, ivec2(${PICK_AT}, vId), 0).x >= 0.7) continue;
    vec2 k = (piece ? q : q - f.xy) / max(f.z, 1.1 * pad);
    k.y *= vFace;
    if (abs(k.x) > 2.0 || abs(k.y) > 3.0) continue;
    bool bloom = kind == 9 || kind == 15 || bush;
    bool pod = kind == 2 || kind == 6 || kind == 14 || kind == 51 || kind == 52 || kind == 58 || kind >= 85;
    bool herb = kind == 13 || (kind >= 70 && kind <= 79);
    if (herb) {
      k.y *= 0.7;
      k.x *= 1.1 + abs(k.y);
    } else if (pod) {
      k.y *= 0.42;
      k.x = (k.x + 0.38 * k.y * k.y) * (1.26 - 0.5 * k.y);
    } else if (kind == 11 || shape == 7 || kind == 59) k.y *= 0.48;
    else if (kind == 7 || kind == 41) k.x *= 0.54;
    else if (kind == 1 || kind == 5 || kind == 3) k.y *= 0.79;
    float d = length(k), angle = atan(k.y, k.x + 0.0001);
    float lobes = cos(angle * (kind == 15 ? 18.0 : 11.0));
    if (bloom) d *= 1.13 + 0.17 * lobes;
    if (d > 1.0) continue;
    part = piece ? (bush ? int(vShoot.x) : int(vShoot.x) / 9) + 1 : slot + 1;
    vec3 raw = tone.w > 1.5 ? tone.rgb : tone.w > 0.5 ? vec3(0.86, 0.46, 0.5) : vec3(0.62, 0.74, 0.46);
    rgb = mix(raw, tone.rgb, smoothstep(0.55, 0.97, f.w));
    float shine = 1.0 - smoothstep(0.04, 0.36, length(k - vec2(-0.32, 0.36)));
    ink = vec4(0.82 - 0.37 * d * d + 0.16 * k.y + 0.36 * shine, clusters ? BERRY : SKIN, 0.12 * f.w, 0.5 - k.x * 0.18);
    if (herb) {
      ink = vec4(0.7 + 0.2 * k.x + 0.22 * step(abs(k.x), 0.09), VEIN, 0, 0.5 - 0.17 * k.x);
    } else if (bloom) {
      if (d < (kind == 15 ? 0.52 : 0.27)) rgb = kind == 15 ? vec3(0.44, 0.24, 0.12) : vec3(1.0, 0.83, 0.32);
      ink = vec4(0.82 + 0.16 * lobes, PETAL, 0, angle / 3.14159);
    } else if (kind == 8 || kind == 60 || kind == 83 || kind == 84) ink.x += 0.1 * cos(k.x * 19.0);
    color = vec4(rgb, bloom || pod || herb ? 0.0 : 0.5 + 0.4 * k.y);
    return true;
  }
  if (ink.y < 0.5) return false;
  float gust = vGust * smoothstep(0.12, 0.72, up);
  color.rgb = mix(rgb, vec3(0.85, 0.98, 0.68), 0.48 * gust);
  ink.x += 0.23 * gust;
  if (it.w < 0.5 && uSeason.w + uPack > 0.0) {
    float snow = smoothstep(0.8, 1.2, noise(q * 19.0) + 0.4 * up + 0.25 * uPack);
    color.rgb = mix(color.rgb, vec3(0.89, 0.94, 1.0), snow * min(1.0, uSeason.w + uPack));
  }
  return true;
}`;
