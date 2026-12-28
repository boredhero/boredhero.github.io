import { GAIT } from "./draw/percy.js";
import { SPAN } from "./soil.js";

export const CONTACT_LIGHTING = /* glsl */ `
uniform vec4 uPercyState;
uniform vec4 uFox; // x, z, facing and contact strength. Zero off season.
uniform float uPercySize;
uniform highp sampler2D uContactMap;
${GAIT}

float contactOval(vec2 p, vec2 centre, vec2 radius) {
  vec2 v = (p - centre) / radius;
  float k = max(0.0, 1.0 - dot(v, v));
  return k * k;
}

float pawContact(vec2 p, vec2 foot) {
  vec2 radius = vec2(0.086, 0.078) + foot.y * 0.018;
  return contactOval(p, vec2(foot.x, 0), radius) * (1.0 - 0.78 * foot.y);
}

// Match the foot axis of Percy's card. His body casts a broader shadow
// than the paw pads, which lose contact with the path as he lifts them.
float percyContact(vec3 q) {
  vec3 offset = q - uPercy.xyz;
  if (abs(offset.y) > 0.16 || dot(offset.xz, offset.xz) > 1.0) return 0.0;
  vec2 way = normalize(uPercy.xz - uEye.xz + 1e-4);
  vec2 p = vec2(dot(offset.xz, vec2(way.y, -way.x)) * uPercyState.x, dot(offset.xz, way)) / uPercySize;
  int pose = int(uPercy.w + 0.5);
  float stride = uPercyState.z * 6.2832;
  float body, toes = 0.0;
  if (pose == 0) { // sitting
    body = contactOval(p, vec2(0, 0.018), vec2(0.298, 0.174));
    float lift = p.x * uPercyPaw > 0.0 ? abs(uPercyPaw) : 0.0;
    toes = pawContact(vec2(abs(p.x), p.y), vec2(0.05, lift));
    toes = max(toes, 0.63 * contactOval(p, vec2(0.16, 0.005), vec2(0.17, 0.071)));
  } else if (pose == 2) { // asleep
    body = contactOval(p, vec2(0, 0.018), vec2(0.347, 0.192));
    toes = 0.73 * contactOval(p, vec2(0, -0.012), vec2(0.279, 0.092));
  } else if (pose == 1 || pose == 6) { // stretching or sunbathing
    body = contactOval(p, vec2(-0.051, 0.016), vec2(0.398, 0.161));
    toes = max(0.82 * pawContact(p, vec2(-0.31, 0)), contactOval(p, vec2(0.242, 0), vec2(0.195, 0.081)));
  } else if (pose == 3) { // crossing the path
    body = 0.46 * contactOval(p, vec2(0), vec2(0.336, 0.164));
    for (int i = 0; i < 2; i++) {
      float s = stride + (i == 0 ? 3.1416 : 0.0), dim = i == 0 ? 0.02 : 0.0;
      toes = max(toes, pawContact(p, passingPaw(-0.15 + dim, s)));
      toes = max(toes, pawContact(p, passingPaw(0.14 + dim, s + 1.9)));
    }
  } else { // walking toward or away from the viewer
    body = 0.52 * contactOval(p, vec2(0), vec2(0.25, 0.18));
    toes = max(pawContact(p, facingPaw(-1.0, stride)), pawContact(p, facingPaw(1.0, stride)));
  }
  float touch = 1.0 - smoothstep(0.005, 0.16, abs(offset.y));
  return touch * min(1.0, body * 0.82 + toes * 0.65);
}

float bedContact(vec2 at) {
  vec2 gap = max(nearestBedGap(at), vec2(0));
  float nearest = min(1.0, dot(gap, gap));
  float d = sqrt(nearest);
  return 0.61 * (1.0 - smoothstep(0.0, 0.18, d)) + 0.39 * (1.0 - smoothstep(0.0, 0.055, d));
}

void shadeContacts(vec3 q, float dist, bool ground, bool carded, float rim, bool bedWall, inout vec4 c) {
  if (dist > 8.0) return;
  bool top = !carded && rim >= 0.0;
  float shade = ground || top ? percyContact(q) : 0.0;
  if (ground && uFox.w > 0.0) {
    vec2 gap = q.xz - uFox.xy;
    if (dot(gap, gap) < 0.81) {
      vec2 way = normalize(uFox.xy - uEye.xz + 1e-4);
      vec2 p = vec2(dot(gap, vec2(way.y, -way.x)) * uFox.z, dot(gap, way));
      float body = contactOval(p, vec2(-0.07, 0.0), vec2(0.44, 0.2));
      float tail = contactOval(p, vec2(-0.46, 0.0), vec2(0.33, 0.12));
      shade = max(shade, uFox.w * max(body, 0.75 * tail));
    }
  }
  if (ground) shade = max(shade, 0.82 * bedContact(q.xz));
  if (bedWall && !carded) shade = max(shade, 0.6 * (1.0 - smoothstep(0.0, 0.115, q.y)));
  if (top && c.y == SOIL) shade = max(shade, 0.50 * (1.0 - smoothstep(0.055, 0.142, rim)));

  bool low = carded && q.y < 0.49 && q.y > 0.258 && (c.y == LEAFY || c.y == VEIN || c.y == DAB || c.y == STROKE || c.y == SKIN || c.y == SEED);
  if ((top && c.y == SOIL) || low) {
    float contact = textureLod(uContactMap, 0.5 + (q.xz - eye.xz) / ${SPAN}, 0.0).r;
    if (low) contact *= 0.74 * (1.0 - smoothstep(0.334, 0.484, q.y));
    shade = max(shade, contact * (1.0 - smoothstep(4.9, 6.15, dist)));
  }
  shade *= 0.62 * (1.0 - smoothstep(5.5, 8.0, dist));
  c.x *= 1.0 - 0.72 * shade;
  dye.rgb *= 1.0 - 0.41 * shade;
}`;
