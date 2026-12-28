// Drawn at one cell per character. Local units are 4 mm from the front paws.
import { outlines } from "./percy.js";

const pose = `
uniform vec4 uPoses[3]; // foot x/z, direction, run; stride, alertness, wind, time; slow movements
SHARED vec4 vStep, vFace;
`;
export const vertex = `
${pose}
void place(int id, vec2 corner, out vec3 world, out vec2 q) {
  // A leg pair is half a stride apart. Only their signs differ.
  float gait = uPoses[1].x, awake = uPoses[1].y, look = uPoses[2].x * awake;
  float nod = 0.13 * look + 0.21 * (1.0 - awake);
  vStep = vec4(cos(gait), -sin(gait), cos(gait + 2.0), -sin(gait + 2.0));
  vFace = vec4(cos(nod), sin(nod), smoothstep(0.992, 1.0, sin(uPoses[1].w * 1.37)), pow(abs(uPoses[2].w), 18.0));
  vec2 foot = uPoses[0].xy, way = normalize(foot - uEye.xz + 1e-4);
  float tilt = clamp(0.55 * (atan(uEye.y, max(length(foot - uEye.xz), 0.001)) - 0.21), 0.0, 0.54);
  q = mix(vec2(-234, -6), vec2(150, 236), corner);
  vec2 offset = vec2(way.y, -way.x) * q.x * uPoses[0].z + way * q.y * sin(tilt);
  world = vec3(foot.x, 0, foot.y) + vec3(offset.x, q.y * cos(tilt), offset.y) * 0.004;
}`;

export const fragment = `
${pose}
${outlines}
const vec3 RED = vec3(1.0, 0.46, 0.18), GOLD = vec3(1.0, 0.68, 0.29);
const vec3 RUST = vec3(0.82, 0.26, 0.12), WHITE = vec3(1.0, 0.95, 0.82), BLACK = vec3(0.25, 0.14, 0.21);

bool draw(vec2 q, float pad, out vec4 ink, out vec4 color, out int part) {
  part = 0;
  float deep = 1.0 / gl_FragCoord.w;
  if (deep < 0.65 && hash(gl_FragCoord.xy) > smoothstep(0.35, 0.65, deep)) return false;
  float run = uPoses[0].w, awake = uPoses[1].y, wind = uPoses[1].z;
  vec4 wave = uPoses[2];
  float bounce = -run * 18.0 * vStep.x * vStep.y, breath = 2.3 * wave.z;
  vec3 coat = vec3(0);
  // A broad curved brush. The white tip flicks up and the root lifts with the rump.
  float u = (-q.x - 53.0) / 151.0;
  if (u >= 0.0 && u < 1.0) {
    float bow = sin(u * 3.14), curl = u * u * u;
    float y = q.y - (33.0 - 11.0 * bow + curl * (28.0 + 17.0 * wave.y) + run * (30.0 + bounce));
    float radius = 16.0 * (1.0 - curl) + 18.0 * bow;
    if (abs(y) < radius) {
      coat = mix(RUST, RED, smoothstep(-15.0, 10.0, y));
      if (u > 0.68 + 0.035 * cos(q.y * 0.37)) coat = WHITE;
      coat *= 0.76 + 0.24 * smoothstep(-radius, 0.0, y);
    }
  }
  // Haunch, throat and dark stockings. The back legs unfold into a trot.
  float back = 52.0 + 13.0 * run + bounce;
  if (oval(q, vec2(-29, back), vec2(56, 51.0 - 20.0 * run)) < 0.0 ||
      oval(q, vec2(32.0 * run - 7.0, 75.0 + breath + bounce), vec2(48, 56.0 - 18.0 * run)) < 0.0) {
    coat = mix(RUST, RED, smoothstep(0.0, 80.0, q.y));
    if (abs(q.x - 9.0 - run * 35.0) < 13.0 + q.y * 0.25) coat = WHITE;
  }
  for (int i = 0; i < 4; ++i) {
    float side = i % 2 == 0 ? -1.0 : 1.0;
    bool rear = i < 2;
    vec2 phase = side * (rear ? vStep.zw : vStep.xy);
    float hip = rear ? -52.0 : 9.0 + 31.0 * run;
    vec2 paw = vec2(hip + side * mix(16.0, 6.0, run) + run * 26.0 * phase.x, 7.0 + 20.0 * run * max(0.0, phase.y));
    if (limb(q, vec2(hip + side * 12.0, 52.0 + bounce), paw, rear ? 12.0 : 10.0) < 0.0 ||
        oval(q, paw + vec2(3, 0), vec2(14, 8)) < 0.0) {
      coat = q.y < paw.y + 24.0 ? BLACK : RED;
      if (side < 0.0) coat *= 0.82;
    }
  }
  if (oval(q, vec2(-54, 34.0 + run * 28.0 + bounce), vec2(36, 31)) < 0.0)
    coat = mix(RUST, RED, smoothstep(10.0, 55.0, q.y));

  // A tipped head with a pointed muzzle, white cheek ruffs and black ear tips.
  float look = wave.x * awake;
  vec2 h = q - vec2(7.0 + 6.0 * look + 53.0 * run, 129.0 + breath + bounce - 22.0 * (1.0 - awake) - 28.0 * run);
  h = mat2(vFace.x, vFace.y, -vFace.y, vFace.x) * h;
  float x = abs(h.x), y = h.y;
  float flick = wave.w * h.x > 0.0 ? vFace.w : 0.0;
  float ear = x - 34.0 - (y - 30.0) * (0.19 + wind * 0.13 + 0.44 * flick);
  if (y > 13.0 && abs(ear) < (77.0 - y) * 0.44) {
    coat = y > 60.0 ? BLACK : abs(ear) < (58.0 - y) * 0.34 ? vec3(1.0, 0.53, 0.44) : ear < 0.0 ? GOLD : RUST;
  }
  if (oval(h, vec2(0), vec2(54, 42)) < 0.0 || (y < 9.0 && y > -44.0 && x < 67.0 + y * 1.23 + 4.0 * cos(y * 0.88))) {
    coat = y < -28.0 + 0.48 * x ? WHITE : mix(RED, GOLD, smoothstep(8.0, 45.0, y));
    float muzzle = abs(h.x - 7.0 * look - 15.0 * run);
    if (muzzle < 16.0 && y < -13.0) coat = WHITE;
    if (muzzle < 11.0 && abs(y + 22.0) < 7.0) coat = BLACK;
    vec2 e = vec2(abs(h.x - look * 4.0 - run * 10.0) - 23.0, y + 1.0);
    float open_ = awake * (1.0 - vFace.z);
    if (oval(e, vec2(0), vec2(9.0, max(2.3 + 7.7 * open_, pad * 175.0))) < 0.0) {
      coat = BLACK;
      if (open_ > 0.4 && length(e - vec2(1, 2)) < 6.8) {
        color = vec4(1.0, 0.78, 0.32, 0.0);
        ink = vec4(eyeChar(8), EYE, 0, 0);
        return true;
      }
    }
  }
  if (coat == vec3(0)) return false;
  color = vec4(coat, 0.0);
  ink = vec4(0.42 + 0.56 * coat.r, FUR, 0.06, 0.48);
  return true;
}`;
