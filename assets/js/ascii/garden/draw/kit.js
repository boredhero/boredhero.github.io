// Building blocks for drawing plants.
import { MATERIAL_STRENGTH } from "../materials.js";

export default `
// ---- Leaves and stems. q is in metres, from the foot of the plant. ----
struct Ink { vec4 c; vec3 rgb; float front; };

// How much of a feature this wide (metres) can be seen when a character is pad wide.
// Multiply any fine line, vein, stripe or speck by it: detail thinner than a character
// has to fade out, or it flickers as the plant sways.
float detail(float width, float pad) { return smoothstep(0.5, 1.6, width / pad); }

void leaf(vec2 q, vec2 from, float dir, float len, float rise, float droop, float wide, float pad, vec3 rgb, inout Ink ink, float cut) {
  float e = cos(dir - turn) * len, near = -sin(dir - turn);
  if (abs(e) < 0.12 * len) e = e < 0.0 ? -0.12 * len : 0.12 * len;
  float s = (q.x - from.x) / e;
  if (s <= 0.0 || s >= 1.0 || near < ink.front) return;
  float slope = (rise - 2.0 * droop * s) / e;
  float th = max(wide * 2.3 * sqrt(s) * (1.0 - s * s), pad) * min(sqrt(1.0 + slope * slope), 2.4);
  float d = (q.y - from.y - rise * s + droop * s * s) / th;
  if (abs(d) > 1.0) return;
  float notch = cut > 0.5 ? abs(sin((s + abs(d) * 0.06) * cut * 3.14159)) : 1.0; // leaflets either side of the rib
  if (abs(d) > 0.12 && abs(d) > notch * 1.25 - 0.1) return;
  ink.front = near;
  float lum = 0.46 + 0.34 * smoothstep(-0.9, 0.9, d) + 0.2 * near;
  lum += 0.24 * detail(0.13 * th, pad) * (1.0 - smoothstep(0.1, 0.1 + max(0.06, pad / th), abs(d))); // midrib
  bool blade = wide > 0.04 && cut < 0.5 && wide * 1.6 > pad * 5.0; // big leaves up close are textured, not stroked
  ink.c = vec4(lum, blade ? VEIN : STROKE, 0.0, atan(slope + d * (cut > 0.5 ? 1.4 : 0.35)) / 3.14159 + 1.0);
  ink.rgb = rgb * (0.86 + 0.28 * hash(from * 31.0 + dir));
}
// A broad lobed leaf held flat towards the viewer.
void pad_(vec2 q, vec2 at, float r, float lobes, float tilt, float near, float pad, vec3 rgb, inout Ink ink) {
  vec2 d = (q - at) / vec2(1.0, 0.72);
  float len = length(d);
  if (len > r * 1.25 || near < ink.front) return;
  float a = atan(d.x, d.y) + tilt;
  float edge = r * (0.86 + 0.16 * cos(a * lobes) + 0.04 * cos(a * lobes * 3.0));
  if (len > edge) return;
  ink.front = near;
  float vein = smoothstep(0.86, 1.0, abs(cos(a * lobes * 0.5))) * detail(len * 0.12, pad);
  bool textured = r > pad * 7.0;
  ink.c = vec4(0.42 + 0.32 * smoothstep(-r, r, d.y) + 0.24 * vein + 0.1 * smoothstep(0.6, 1.0, len / edge), textured ? LEAFY : STROKE, 0.0, 0.5 - a / 3.14159 + 2.0);
  ink.rgb = rgb * (0.85 + 0.3 * hash(at * 19.0));
}
void stem(vec2 q, float x, float w, float top, float pad, vec3 rgb, float lean, inout Ink ink) {
  if (q.y < top && q.y > 0.0 && abs(q.x - x) < max(w, pad * 0.7)) { ink.c = vec4(0.5, STROKE, 0.0, 0.5 + lean); ink.rgb = rgb; }
}

uniform vec4 uDirectSun;
float fruitY = 0.0; // zero in the card colour's alpha channel means no curved surface

// Shared finish for produce: outline, rounding and highlight. ripe is 0 to 1.
bool finish(int kind, vec2 k, float r, float ripe, float pad, float inside, float lum, vec3 rgb, float skin, bool leafy, bool flat_, inout Ink ink) {
  if (inside > 1.0) {
    if (inside < 1.0 + 0.9 * pad / r && ink.c.y > 0.5) { ink.c.x *= 0.35; return true; } // a dark outline keeps it off the leaves
    return false;
  }
  float rim = smoothstep(0.62, 1.0, inside);
  if (!flat_ && !leafy) { // round it off: dark edge, soft highlight
    lum *= 1.0 - 0.5 * rim;
    float spot = 1.0 - smoothstep(0.12, 0.42, length(k - vec2(-0.32, 0.36)));
    // Tomatoes, berries, grapes and melons. Leave the painted detail on stems and caps.
    bool roundFruit = kind == 0 || kind == 1 || kind == 4 || kind == 5 || kind == 20 || kind == 21 || kind == 50 || kind == 61 || kind == 83 || kind == 84;
    if (roundFruit && (skin == SKIN || skin == BERRY || skin == SEED)) {
      fruitY = clamp(k.y * 0.4 + 0.5, 0.01, 1.0); // ink.c.w below already encodes k.x
      spot *= 1.0 - (0.18 + 0.66 * uDirectSun.w) * ${MATERIAL_STRENGTH};
    }
    rgb = mix(mix(rgb, rgb * vec3(0.78, 0.6, 0.72), rim), vec3(1.0, 0.95, 0.86), spot * 0.55);
    lum = max(lum, spot);
  }
  ink.c = vec4(lum * (0.72 + 0.28 * ripe), leafy ? VEIN : skin, 0.12 * ripe, 0.5 - k.x * 0.18);
  ink.rgb = rgb;
  return true;
}`;
