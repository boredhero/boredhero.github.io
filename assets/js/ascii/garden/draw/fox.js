// Drawn at one cell per character. Local units are 4 mm from the front paws.
import { outlines } from "./percy.js";

const pose = `
uniform vec4 uPoses[3]; // foot x/z, direction, run; stride, alertness, wind, time; slow movements
SHARED vec4 vStep, vFace, vHead;
`;
export const vertex = `
${pose}
void place(int id, vec2 corner, out vec3 world, out vec2 q) {
  // A leg pair is half a stride apart. Only their signs differ.
  float gait = uPoses[1].x, awake = uPoses[1].y, look = uPoses[2].x * awake;
  float nod = 0.13 * look + 0.21 * (1.0 - awake);
  vStep = vec4(cos(gait), -sin(gait), cos(gait + 2.0), -sin(gait + 2.0));
  vFace = vec4(cos(nod), sin(nod), smoothstep(0.992, 1.0, sin(uPoses[1].w * 1.37)), pow(abs(uPoses[2].w), 18.0));
  float run = uPoses[0].w, bounce = -run * 18.0 * vStep.x * vStep.y;
  vHead = vec4(7.0 + 6.0 * look + 53.0 * run,
    129.0 + 2.3 * uPoses[2].z + bounce - 22.0 * (1.0 - awake) - 28.0 * run, look, bounce);
  vec2 foot = uPoses[0].xy, way = normalize(foot - uEye.xz + 1e-4);
  float tilt = clamp(0.55 * (atan(uEye.y, max(length(foot - uEye.xz), 0.001)) - 0.21), 0.0, 0.54);
  // Leave room for the ear tips at full tilt, even at the front of a stride.
  q = mix(vec2(-208, -6), vec2(106.0 + 53.0 * run, 236), corner);
  vec2 offset = vec2(way.y, -way.x) * q.x * uPoses[0].z + way * q.y * sin(tilt);
  world = vec3(foot.x, 0, foot.y) + vec3(offset.x, q.y * cos(tilt), offset.y) * 0.004;
}`;

export const fragment = `
${pose}
${outlines}
const vec3 RED = vec3(1.0, 0.43, 0.15), GOLD = vec3(1.0, 0.68, 0.29);
const vec3 RUST = vec3(0.82, 0.26, 0.12), WHITE = vec3(1.0, 0.95, 0.82), BLACK = vec3(0.25, 0.14, 0.21);

bool draw(vec2 q, float pad, out vec4 ink, out vec4 color, out int part) {
  part = 0;
  float deep = 1.0 / gl_FragCoord.w;
  if (deep < 0.65 && hash(gl_FragCoord.xy) > smoothstep(0.35, 0.65, deep)) return false;
  float run = uPoses[0].w, awake = uPoses[1].y, wind = uPoses[1].z;
  vec4 wave = uPoses[2];
  float bounce = vHead.w, breath = 2.3 * wave.z;
  vec3 coat = vec3(0);
  // Each patch has its own hair direction. x runs along the hair, y across it.
  vec2 lie = vec2(0);
  float nap = 1.0;
  // Small marks fade in as the characters become fine enough to hold them.
  float halfCell = pad * 250.0;
  float fine = 1.0 - smoothstep(2.0, 5.0, halfCell);

  // The head hides whatever is behind it, so it goes first and the body is skipped there.
  float look = vHead.z;
  vec2 h = q - vHead.xy;
  h = mat2(vFace.x, vFace.y, -vFace.y, vFace.x) * h;
  float x = abs(h.x), y = h.y;
  if (oval(h, vec2(0), vec2(52, 38)) < 0.0 ||
      (y < 14.0 && y > -45.0 && x < min(66.0 + y * 1.15, 70.0 - y * 1.3) + 3.0 * cos(y * 0.45))) {
    // Cream cheeks below a red mask that narrows down the bridge to the nose.
    coat = mix(RED, GOLD, smoothstep(6.0, 36.0, y) * (1.0 - 0.5 * smoothstep(8.0, 34.0, x)));
    lie = vec2(x * 0.8 - y * 0.6, x * 0.6 + y * 0.8);
    nap = 0.55;
    float muzzle = abs(h.x - 7.0 * look - 15.0 * run);
    float bridge = muzzle - 7.0 - (y + 30.0) * 0.35;
    if (y < -14.0 + 0.3 * x && (bridge > 0.0 || y < -27.0)) {
      coat = WHITE;
      nap = 0.35;
    }
    if (abs(bridge) < 2.5 && y < -5.0 && y > -24.0) coat = RUST;
    if (muzzle < 9.0 && abs(y + 32.0 - 0.04 * muzzle * muzzle) < 1.3) coat = mix(coat, RUST * 0.6, fine);
    if (abs(y + 22.0) < 6.5 && muzzle < 10.0 + (y + 22.0) * 0.4) {
      coat = mix(BLACK * 0.7, vec3(0.62, 0.46, 0.52), muzzle < 4.0 && y > -19.5 ? fine : 0.0);
      nap = 0.0;
    }
    // Dark almond eyes with raised outer corners, a pale brow and one catchlight each.
    float across = h.x - look * 4.0 - run * 10.0;
    vec2 e = vec2(abs(across) - 23.0, y + 1.0);
    e.y -= 0.22 * e.x;
    if (oval(e, vec2(-1, 16), vec2(8, 3.5)) < 0.0) coat = mix(coat, WHITE, 0.5);
    float open_ = awake * (1.0 - vFace.z);
    if (oval(e, vec2(0), vec2(10.0, max(2.3 + 8.0 * open_, pad * 175.0))) < 0.0) {
      coat = vec3(0.16, 0.08, 0.12);
      nap = 0.0;
      if (open_ > 0.4) {
        vec2 shine = vec2(across > 0.0 ? e.x : -e.x, e.y) - vec2(2.5, 3.5);
        float iris = dot(e, e);
        if (length(shine) < clamp(pad * 110.0, 2.4, 3.6)) coat = WHITE;
        else if (fine > 0.0 && iris < 8.2 * 8.2 && iris > 4.4 * 4.4 && e.y < 3.0) {
          color = vec4(mix(coat, vec3(1.0, 0.64, 0.2), fine), 0.0);
          ink = vec4(eyeChar(8), EYE, 0, 0);
          return true;
        }
      }
    }
  } else if (y > 13.0) {
    // Tall ears: dark tip, rust rim, rosy hollow and a pale tuft at the inner root.
    float flick = wave.w * h.x > 0.0 ? vFace.w : 0.0;
    float ear = x - 34.0 - (y - 30.0) * (0.19 + wind * 0.13 + 0.44 * flick);
    if (abs(ear) < (86.0 - y) * 0.4) {
      coat = ear < 0.0 ? RED : RUST;
      if (abs(ear) < (69.0 - y) * 0.3) coat = vec3(0.86, 0.4, 0.36);
      if (ear < 3.0 && y < 45.0 + 5.0 * sin(ear * 0.5)) coat = mix(GOLD, WHITE, 0.6);
      if (y > 66.0 + 0.3 * ear) coat = BLACK;
      lie = vec2(y, ear);
      nap = 0.5;
    }
  }

  if (coat == vec3(0)) {
    if (q.y > 134.0 || q.x > 43.0 + 47.0 * run) return false; // clear of the body, even at full stretch
    float level = q.y - bounce;
    // A full curved brush. The white tip flicks up and the root lifts with the rump.
    float u = (-q.x - 53.0) / 151.0;
    if (u >= 0.0 && u < 1.0) {
      float bow = sin(u * 3.14), curl = u * u * u;
      float t = q.y - (33.0 - bow + curl * (28.0 + 17.0 * wave.y) + run * (30.0 + bounce));
      float radius = 16.0 * (1.0 - curl) + 22.0 * bow;
      if (abs(t) < radius + 2.0 * bow * sin(q.x * 0.35)) {
        float tip = u - 0.67 - 0.045 * cos(t * 0.36);
        coat = tip > 0.0 ? WHITE : mix(mix(RUST, RED, smoothstep(-16.0, 10.0, t)), RUST, 0.7 * smoothstep(-0.13, 0.0, tip));
        coat *= 0.74 + 0.26 * smoothstep(-radius, 0.0, t);
        lie = vec2(-q.x, t);
      }
    }
    // Haunch and chest. The cream bib is widest at the throat and ends in a ragged point.
    float back = 52.0 + 13.0 * run + bounce;
    if (oval(q, vec2(-29, back), vec2(56, 51.0 - 20.0 * run)) < 0.0 ||
        oval(q, vec2(32.0 * run - 7.0, 75.0 + breath + bounce), vec2(48, 56.0 - 18.0 * run)) < 0.0) {
      coat = mix(RUST, RED, smoothstep(0.0, 70.0, level));
      // A soft crease rounds the folded thigh.
      vec2 thigh = (q - vec2(-38, back - 10.0)) / vec2(42, 40);
      float rim = dot(thigh, thigh);
      coat *= 1.0 - 0.22 * smoothstep(0.7, 1.0, rim) * (1.0 - smoothstep(1.0, 1.4, rim));
      if (abs(q.x - 9.0 - run * 35.0) < level * 0.42 - 4.0 + 4.0 * sin(level * 0.42)) coat = WHITE;
      lie = vec2(-level, q.x + 0.3 * level);
    }
    // Dark stockings. The back legs unfold into a trot.
    if (q.y < 76.0 && q.x > -98.0) {
      for (int i = 0; i < 4; ++i) {
        float side = i % 2 == 0 ? -1.0 : 1.0;
        bool rear = i < 2;
        vec2 phase = side * (rear ? vStep.zw : vStep.xy);
        float hip = rear ? -52.0 : 9.0 + 31.0 * run;
        vec2 paw = vec2(hip + side * mix(16.0, 6.0, run) + run * 26.0 * phase.x, 7.0 + 20.0 * run * max(0.0, phase.y));
        if (limb(q, vec2(hip + side * 12.0, 52.0 + bounce), paw, rear ? 12.0 : 10.0) < 0.0 ||
            oval(q, paw + vec2(3, 0), vec2(14, 8)) < 0.0) {
          vec2 leg = q - paw;
          coat = leg.y < 23.0 + 3.0 * sin(leg.x * 0.6) ? mix(BLACK * 1.35, BLACK, smoothstep(2.0, 16.0, leg.y)) : RED;
          if (side < 0.0) coat *= 0.82;
          lie = vec2(-leg.y, leg.x);
          nap = 0.5;
        }
      }
    }
    // The top of the haunch rises above the legs during a stride.
    if (oval(q, vec2(-54, 34.0 + run * 28.0 + bounce), vec2(36, 31)) < 0.0) {
      coat = mix(RUST, RED, smoothstep(6.0, 52.0, level - run * 28.0));
      lie = vec2(-q.x - 0.5 * level, level - 0.5 * q.x);
      nap = 1.0;
    }
    if (coat == vec3(0)) return false;
    // The jaw shades the chest, keeping the pale cheeks clear of the pale bib.
    coat *= mix(vec3(0.64, 0.54, 0.6), vec3(1), smoothstep(0.0, 26.0, (x - 66.0) / 1.15 - y));
  }

  // Let the two scales of fur fade separately as the character grid gets coarser.
  if (nap > 0.0 && halfCell < 7.0) {
    float locks = fract(lie.x * 0.042 + 0.3 * sin(lie.y * 0.38)) - 0.5;
    locks *= 1.0 - smoothstep(0.38, 0.5, abs(locks));
    float detail = 0.24 * locks * (1.0 - smoothstep(3.5, 7.0, halfCell));
    if (halfCell < 2.0) {
      float strands = sin(lie.y * 1.25 + 1.8 * sin(lie.x * 0.16));
      detail += 0.08 * (1.0 - smoothstep(1.0, 2.0, halfCell)) * strands;
    }
    coat *= 1.0 + nap * detail;
  }
  coat = min(coat, vec3(1));
  color = vec4(coat, 0.0);
  ink = vec4(0.42 + 0.56 * coat.r, FUR, 0.06, 0.48);
  return true;
}`;
