import { FENCE } from "../plan.js";

// Match the height and slight lean of the picket tips in scenes/garden.js.
// Keep both hashes on the GPU so even the rounding matches the fence.
export const vertex = count => /* glsl */ `
uniform vec4 uPoses[${count * 2}];
flat out vec4 vBird, vWing;
vec3 perch(float number, float side) {
  float wall = side > 0.0 ? 3.0 : 2.0;
  float height = 0.95 + 0.09 * hash(vec2(number, 3.0 + wall));
  float lean = 0.1 * (hash(vec2(number, 9.0 + wall)) - 0.5) * height;
  return vec3(side * ${FENCE.half.toFixed(2)}, height - 0.014, (number + 0.5 - lean) * 0.24);
}
void place(int id, vec2 corner, out vec3 world, out vec2 q) {
  vec4 path = uPoses[2 * id], pose = uPoses[2 * id + 1];
  float t = path.w, dip = pose.z;
  vec3 foot = perch(path.x, path.z);
  bool flying = t > 0.0 && t < 1.0;
  if (flying) {
    foot = mix(foot, perch(path.y, path.z), t);
    foot.y += 4.0 * t * (1.0 - t) * 1.05;
    foot.x += path.z * 0.38 * sin(t * 3.14159);
  }
  // Draw just a little larger than life, like Percy. Coordinates in the drawing
  // are relative to the feet, with a taller card for outstretched wings.
  float scale = pose.x < 0.5 ? 0.0022 : pose.x < 1.5 ? 0.0019 : 0.0016;
  vec2 dir = normalize(foot.xz - uEye.xz);
  q = mix(vec2(-106, flying ? -60 : -40), vec2(flying ? 88 : 68, flying ? 138 : 112), corner);
  world = foot + (vec3(dir.y, 0, -dir.x) * q.x * pose.y + vec3(0, q.y, 0)) * scale;
  float clock = pose.w + path.x * 2.37;
  float angle = flying ? 1.3 * sin(t * 31.416) + 0.12 : 0.0;
  vBird = vec4(pose.x, dip, flying ? 1.0 : 0.0, scale);
  vWing = vec4(sin(angle), cos(angle), 0.11 * sin(clock * 4.5), 4.0 * tanh(4.0 * sin(clock * 2.0)));
}`;

export const fragment = /* glsl */ `
flat in vec4 vBird, vWing;
bool insideBird(vec2 p, vec2 radius) {
  vec2 d = p / radius;
  return dot(d, d) < 1.0;
}
bool draw(vec2 q, float pad, out vec4 ink, out vec4 color, out int part) {
  bool cardinal = vBird.x < 0.5, sparrow = vBird.x > 1.5, flying = vBird.z > 0.5;
  float dip = vBird.y, x = q.x, y = q.y + 10.0 * dip, h = y - 40.0;
  pad /= vBird.w;
  vec3 dark = vec3(0.12, 0.08, 0.16), cream = vec3(1.0, 0.94, 0.8);
  vec3 coat = cardinal ? vec3(1.0, 0.24, 0.23) : sparrow ? vec3(0.84, 0.6, 0.39) : vec3(0.26, 0.66, 1.0);
  vec3 shade = cardinal ? vec3(0.72, 0.13, 0.24) : sparrow ? vec3(0.53, 0.34, 0.27) : vec3(0.21, 0.31, 0.76);
  vec3 bright = mix(coat, cream, 0.33);
  vec3 rgb = vec3(0);
  part = 0;
  if (!flying && q.y >= -2.0 && y <= 25.0 && abs(abs(x + q.y * 0.15) - 7.0) < max(3.6, pad * 0.62))
    rgb = vec3(0.92, 0.6, 0.27);
  float tail = h - (flying ? 0.095 : 0.48 + vWing.z) * x;
  if (x < -20.0 && x > (cardinal ? -100.0 : -76.0) && abs(tail) < 10.0) rgb = tail > 4.0 ? coat : shade;
  if (insideBird(vec2(x - h * 0.35, h), vec2(flying ? 53 : 41, 29))) {
    vec3 breast = cardinal ? coat : sparrow || h < -15.0 ? cream : vec3(1.0, 0.54, 0.23);
    rgb = h > 14.0 ? bright : x > -11.0 && h < 11.0 ? breast : shade;
  }
  vec2 head = vec2(x - (flying ? 41.0 : 19.0 + vWing.w), y - 66.0 + 11.0 * dip + (flying ? 14.0 : 0.0));
  if (insideBird(head, vec2(24, 21)) || (cardinal && head.y > 4.0 && abs(head.x + head.y * 0.45) < (38.0 - head.y) * 0.7)) {
    rgb = head.y > 12.0 ? bright : coat;
    if (cardinal && length(head - vec2(12, -9)) < 18.0) rgb = dark;
    if (!cardinal && head.y < -10.0 && head.x > 0.0) rgb = cream;
    if (sparrow) rgb = head.y > 10.0 ? vec3(0.81, 0.36, 0.17) : abs(head.y - 1.0) < 4.0 ? dark : cream;
    vec2 eye = head - vec2(7, 1);
    if (length(eye) < 8.5) {
      bool gleam = abs(eye.x) < pad * 0.54 && abs(eye.y) < pad * 1.05 && pad < 5.0;
      ink = vec4(eyeChar(gleam ? 11 : 0), EYE, 0, 0);
      color = vec4(gleam ? cream : dark, 0);
      return true;
    }
  }
  if (head.x > 20.0 && head.x < 40.0 && abs(head.y + 4.0) < (41.0 - head.x) * (cardinal ? 0.55 : 0.33))
    rgb = vec3(1.0, 0.76, 0.27);
  if (flying) {
    float along = -x * vWing.y + h * vWing.x, across = h * vWing.y + x * vWing.x;
    if (along > 0.0 && along < 83.0 && abs(across - 6.0 * sin(along * 0.07)) < (23.0 - along * 0.16))
      rgb = across > 7.0 ? bright : along > 53.0 ? shade : coat;
  } else if (insideBird(vec2(x + 20.0, h - 0.28 * (x + 20.0)), vec2(31, 15))) {
    rgb = h > 10.0 ? bright : h > 3.0 || abs(h - 0.25 * x + 4.0) < 3.0 ? coat : shade;
  }
  if (rgb.r == 0.0) return false;
  float sheen = smoothstep(-28.0, 30.0, h + 0.2 * x);
  ink = vec4(0.48 + 0.41 * sheen, FUR, 0, 0);
  color = vec4(rgb, 0);
  return true;
}`;
