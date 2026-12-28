// Percy, a stout orange tabby. Drawn flat, like the plants, in metres from his feet; he faces +x.
// Poses: 0 sitting, 1 stretched out, 2 curled up asleep, 3 walking past, 4 walking away, 5 walking towards you.
// Walking poses share paw placement with the contact shadow. Return x and
// fractional lift so that the shadow softens as each foot leaves the path.
export const GAIT = `
uniform float uPercyPaw; // signed lift of the paw reaching for a butterfly
vec2 passingPaw(float anchor, float phase) {
  return vec2(anchor + 0.075 * sin(phase), max(0.0, cos(phase)));
}
vec2 facingPaw(float side, float phase) {
  return vec2(0.066 * side, max(0.0, -side * sin(phase)));
}`;

export const outlines = `
float oval(vec2 q, vec2 at, vec2 r) { vec2 d = (q - at) / r; return (length(d) - 1.0) * min(r.x, r.y); }
float limb(vec2 q, vec2 a, vec2 b, float r) { vec2 p = q - a, d = b - a; return length(p - d * clamp(dot(p, d) / dot(d, d), 0.0, 1.0)) - r; }`;

export default `
${GAIT}
vec2 percyCell; // how much of him one character covers, across and up. Looking down at him, a row covers more than his distance alone says
vec2 pawPosition(vec2 foot, float lift) { return vec2(foot.x, 0.022 + lift * foot.y); }
struct Cat { float lum; float mat; float angle; vec3 rgb; bool on; };
const vec3 GINGER = vec3(1.0, 0.63, 0.30), RUST = vec3(0.86, 0.43, 0.19), CREAM = vec3(1.0, 0.91, 0.80), PINK = vec3(1.0, 0.64, 0.62);

// Lays one shape over what is already there, with a soft dark rim. d < 0 is inside.
void lay(float d, vec3 rgb, float lum, float angle, inout Cat cat) {
  if (d > 0.0) return;
  cat = Cat(lum * mix(0.5, 1.0, smoothstep(0.0, 0.026, -d)), FUR, angle, rgb, true);
}
// Pale fur blended in, with no edge of its own
void bib(vec2 q, vec2 at, vec2 r, inout Cat cat) {
  float k = smoothstep(1.1, 0.55, length((q - at) / r));
  if (cat.on) { cat.rgb = mix(cat.rgb, CREAM, 0.8 * k); cat.lum = mix(cat.lum, 0.95, k); }
}
vec3 tabby(float wave, float amount, float pad, float width) { return mix(GINGER, RUST, smoothstep(0.1, 0.75, wave) * amount * detail(width, pad)); }
void leg(vec2 q, vec2 hip, vec2 foot, float r, float pad, inout Cat cat) {
  vec3 rgb = mix(tabby(sin(q.y * 95.0), 0.85, pad, 0.03), CREAM, smoothstep(0.062, 0.042, length(q - foot))); // rings, and white toes
  lay(limb(q, hip, foot, r), rgb, 0.84, 0.5, cat);
  lay(oval(q, foot + vec2(0.008, 0.0), vec2(r * 1.25, r * 0.85)), CREAM, 0.95, 0.0, cat);
}
void tail(vec2 q, vec2 a, vec2 b, vec2 c, float pad, inout Cat cat) { // a curve through three points
  float best = 9.0, along = 0.0;
  for (int i = 0; i < 9; i++) {
    float k = (float(i) + 0.5) / 9.0;
    vec2 p = mix(mix(a, b, k), mix(b, c, k), k);
    float d = length(q - p);
    if (d < best) { best = d; along = k + dot(q - p, normalize(c - a)) * 0.5; }
  }
  lay(best - 0.036, tabby(sin(along * 34.0), 1.0, pad, 0.04), 0.8, 0.5, cat);
}
uniform vec4 uPercyLook; // where he is looking (across, up), how wide his pupils are, how far his head is tilted
uniform vec4 uPercyMood; // happy, cross, curious, yawning: each 0 to 1
uniform vec4 uPercyMore; // washing, ear twitch (its sign says which ear), tail swing, one eye open
vec2 nod(vec2 h) { // tilts his head about the neck
  float c = cos(uPercyLook.w), s = sin(uPercyLook.w);
  h.y += 0.07;
  return vec2(c * h.x + s * h.y, c * h.y - s * h.x) - vec2(0.0, 0.07);
}
void face(vec2 q, float size, float blink, bool front, float pad, inout Cat cat) {
  q /= size; pad /= size;
  float side_ = sign(q.x), x = abs(q.x);
  // Wide-set ears with pale insides
  vec2 ear = vec2(x - 0.083, q.y - 0.054);
  float happy = uPercyMood.x, cross_ = uPercyMood.y, keen = uPercyMood.z, yawn = uPercyMood.w;
  ear.y /= 1.0 + 0.12 * keen - 0.3 * cross_; // pricked up, or laid out flat
  float tip = ear.y / 0.084, lean = ear.x - (0.05 + 0.07 * cross_) * tip + max(uPercyMore.y * side_, 0.0) * 0.045 * max(tip, 0.0);
  float edge = max(abs(lean) - 0.05 * (1.0 - tip), -ear.y - 0.03);
  if (tip < 1.0) {
    lay(edge, GINGER, 0.78, 0.5 - side_ * 0.1, cat);
    if (front) lay(max(abs(lean + 0.002) - 0.031 * (1.0 - tip * 1.12), -ear.y - 0.01), mix(PINK, CREAM, 0.35), 0.86, 0.5, cat);
  }
  float skull = min(oval(q, vec2(0.0), vec2(0.122, 0.102)), oval(vec2(x, q.y), vec2(0.062, -0.034), vec2(0.064, 0.054)));
  float brow = sin(x * 100.0 - 1.2) * smoothstep(0.022, 0.05, q.y) * smoothstep(0.1, 0.05, x); // the M on his forehead
  float cheek = sin((q.y + x * 0.55) * 120.0) * smoothstep(0.064, 0.09, x) * smoothstep(0.05, 0.0, q.y);
  vec3 coat = tabby(max(brow, cheek), 0.95, pad, 0.026);
  lay(skull, coat, 0.86 + 0.12 * smoothstep(-0.05, 0.08, q.y), 0.5 - q.x * 1.6, cat);
  if (skull > 0.0 || !front) return;
  vec2 eye_ = vec2(x - 0.047, q.y - 0.006 - x * 0.1);
  // Each character sees one point of him, so once an eye is under four rows tall the two came out different, or all eyeliner. From
  // there, count whole characters from the middle of each eye instead: then both are drawn alike wherever they fall
  float rows = 0.045 / (2.0 * pad), tilt_ = uPercyLook.w * side_, tc = cos(tilt_), ts = sin(tilt_);
  vec2 cell = percyCell / size, off = vec2(x, q.y) - vec2(0.047, 0.0107);
  vec2 whole = floor(vec2(tc * off.x - ts * off.y, ts * off.x + tc * off.y) / cell + 0.5);
  float wide = max(floor(0.023 / cell.x + 0.5), 1.0), n = abs(whole.x); // characters to each side of the middle
  bool few = rows < 3.6;
  if (few) {
    off = vec2(tc * whole.x * cell.x + ts * whole.y * cell.y, tc * whole.y * cell.y - ts * whole.x * cell.x);
    eye_ = vec2(off.x, off.y - off.x * 0.1);
  }
  float pale = smoothstep(1.25, 0.8, length(eye_ / vec2(0.039, 0.03)));
  cat.rgb = mix(cat.rgb, CREAM, 0.5 * pale); cat.lum = mix(cat.lum, 0.95, pale);
  if (length(vec2(q.x, q.y + 0.05) / vec2(0.05, 0.032)) < 1.0) { cat.rgb = CREAM; cat.lum = 1.0; } // white muzzle
  // Heavy-lidded pale green eyes
  if (uPercyMore.w > 0.5 && side_ > 0.0) blink = 0.25; // asleep, but keeping an eye on you
  blink = max(blink, max(smoothstep(0.3, 0.5, yawn), smoothstep(0.4, 0.6, uPercyMore.x)));
  if (happy > 0.5) { // squeezed shut with pleasure
    float arc = abs(eye_.y - 0.009 + 17.0 * eye_.x * eye_.x);
    bool shut = few ? x > 0.55 * cell.x && (n == wide && abs(whole.y) < 0.5 || n < wide - 0.5 && whole.y == (rows > 1.9 ? 1.0 : 0.0)) : abs(eye_.x) < 0.029 && arc < max(0.0058, pad * 0.75);
    if (shut) { cat.rgb = vec3(0.46, 0.2, 0.13); cat.lum = 0.34; cat.mat = FUR; }
    float blush = smoothstep(1.0, 0.3, length(vec2(x - 0.084, q.y + 0.034) / vec2(0.026, 0.018)));
    cat.rgb = mix(cat.rgb, vec3(1.0, 0.5, 0.5), 0.7 * blush * happy);
  } else {
    // An almond with a dark rim, tipped up at the outer corner, and a heavy lid
    vec2 e = vec2(eye_.x, eye_.y - 0.1 * eye_.x - 0.001);
    float u = e.x / 0.034, bow = max(1.0 - u * u, 0.0), rim = max(0.0052, pad * 0.6);
    float top = 0.0245 * pow(bow, 0.55), low = -0.019 * pow(bow, 0.75), open_ = 1.0 - blink;
    float lid = mix(low, top, open_ * mix(0.74, 1.04, keen)) + cross_ * open_ * (e.x * 0.42 - 0.004); // cross: slanting down to the nose
    if (blink < 0.6) lid = max(lid, low + pad * 1.5); // from far off, still a glint of green
    float upper = min(top, lid);
    if (few) { // a slit between two glints of green, and the line of his lashes above. Shut, a single line
      float pupil = uPercyLook.z > 0.6 && wide > 1.5 ? 1.0 : 0.0;
      bool shut = blink > 0.6, frown = cross_ > 0.5 && whole.x < -0.5 && rows > 1.9;
      if (n < wide + 0.5 && x > 0.55 * cell.x) {
        bool row = abs(whole.y) < 0.5, under = rows > 1.9 && !shut && whole.y == -1.0 && n < wide - 0.5;
        if (row && (shut || frown) || !shut && !frown && rows > 1.9 && whole.y == 1.0) { cat.rgb = shut ? vec3(0.5, 0.22, 0.13) : vec3(0.68, 0.33, 0.16); cat.lum = shut ? 0.42 : 0.56; }
        else if (row || under) {
          bool dark = n < pupil + 0.5;
          cat.mat = EYE; cat.lum = eyeChar(dark ? 0 : 9); cat.rgb = dark ? vec3(0.05, 0.08, 0.05) : vec3(0.46, 0.92, 0.36);
        }
      }
    } else if (abs(u) < 1.0 && e.y > low && e.y < upper) {
      vec2 at = (e - vec2(side_ * uPercyLook.x * 0.011, uPercyLook.y * 0.005)) / mix(vec2(0.006, 0.03), vec2(0.0145, 0.0175), uPercyLook.z);
      float in_ = length(at), out_ = length(e / vec2(0.034, 0.022));
      vec2 shine = vec2(side_ * e.x, e.y) - vec2(-0.0085, min(0.0075, lid - 0.006)); // on the same side of both
      cat.mat = EYE;
      if (length(shine) < max(0.0052, pad * 0.55) && pad < 0.012) { cat.lum = eyeChar(11); cat.rgb = vec3(1.0); }
      else if (in_ < 1.0 || abs(e.x - side_ * uPercyLook.x * 0.011) < pad * 0.3) { cat.lum = eyeChar(0); cat.rgb = vec3(0.05, 0.08, 0.05); }
      else {
        bool edge_ = out_ > 0.78;
        cat.lum = eyeChar(edge_ ? (side_ * e.x < 0.0 ? 5 : 6) : in_ < 1.6 ? 10 : 9);
        cat.rgb = mix(vec3(0.72, 1.0, 0.34), vec3(0.16, 0.82, 0.36), smoothstep(0.35, 0.95, out_)) * (e.y > upper - 0.007 ? 0.72 : 1.08); // gold-green round the pupil, deeper at the edge, shaded by the lid
      }
    } else if (abs(u) < 1.0 && e.y >= upper && e.y < top) { cat.rgb = mix(GINGER, RUST, 0.55); cat.lum = 0.7; } // the lid itself
    float line = min(abs(e.y - upper), abs(e.y - low) + rim * 0.35);
    if (!few && (abs(u) < 1.0 && line < rim || limb(e, vec2(0.031, 0.002), vec2(0.045, 0.01), rim * 0.6) < 0.0)) { cat.rgb = vec3(0.34, 0.14, 0.1); cat.lum = 0.32; cat.mat = FUR; }
  }
  vec2 nose = vec2(q.x, q.y + 0.03);
  if (nose.y < max(0.009, pad * 0.5) && nose.y > -max(0.011, pad * 0.5) && abs(nose.x) < max(0.014 + nose.y * 0.5, pad * 0.7)) { cat.rgb = PINK; cat.lum = 0.92; cat.mat = SKIN; }
  float mouth = abs(q.y + 0.05 + 0.012 * cos(x * 130.0));
  if (x < 0.026 + 0.01 * happy && mouth < pad * (0.5 + 0.2 * happy) && pad < 0.007 + 0.003 * happy) { cat.rgb = vec3(0.6, 0.32, 0.26); cat.lum = 0.45; }
  if (yawn > 0.15) { // wide open: a pink tongue and two small fangs
    vec2 gape = vec2(q.x, q.y + 0.052 + 0.02 * yawn) / vec2(0.014 + 0.02 * yawn, 0.034 * yawn);
    if (length(gape) < 1.0) {
      bool tongue = length((gape - vec2(0.0, -0.5)) / vec2(0.72, 0.6)) < 1.0, fang = gape.y > 0.42 && abs(abs(gape.x) - 0.42) < 0.17 && pad < 0.008;
      cat.rgb = fang ? CREAM : tongue ? vec3(1.0, 0.56, 0.6) : vec3(0.5, 0.16, 0.18); cat.lum = fang ? 1.0 : tongue ? 0.85 : 0.3; cat.mat = SKIN;
    }
  }
}
void whiskers(vec2 q, float size, float pad, inout Cat cat) {
  q /= size; pad /= size;
  float x = abs(q.x);
  if (x < 0.05 || x > 0.19 || pad > 0.007) return;
  for (int i = 0; i < 3; i++) {
    float f = float(i) - 1.0, y = -0.048 + f * 0.012 + (x - 0.05) * (f * 0.34 - 0.1) - (x - 0.05) * (x - 0.05) * 1.2;
    if (abs(q.y - y) > pad * 0.55) continue;
    if (cat.on) { if (x > 0.075) { cat.rgb = mix(cat.rgb, CREAM, 0.75); cat.lum = max(cat.lum, 0.95); } }
    else cat = Cat(0.75, STROKE, sign(q.x) * (f * 0.1 - 0.1) + 1.0, CREAM, true);
  }
}
void hat(vec2 q, int day, bool front, float pad, inout Cat cat); // drawn in decor.js
// Hearts when he is happy, z's when he is asleep, rising from beside his head
void feelings(vec2 q, vec2 head, bool asleep, float pad, inout Cat cat) {
  for (int i = 0; i < 3; i++) {
    float f = float(i);
    if (uPercyMood.x > 0.5) {
      float k = fract(uTime * 0.32 + f / 3.0);
      vec2 d = (q - head - vec2((f - 1.0) * 0.15 + 0.018 * sin(uTime * 1.6 + f * 2.0), 0.1 + 0.02 * f + 0.15 * k)) / max(0.031 * sin(3.1416 * min(1.0, k * 1.15)), 0.001);
      float a = dot(d, d) - 1.0;
      if (a * a * a - d.x * d.x * d.y * d.y * d.y < 0.0 && abs(d.y) < 1.3) cat = Cat(0.95, SKIN, 0.5, mix(vec3(1.0, 0.46, 0.58), vec3(1.0, 0.7, 0.76), k), true);
    } else if (asleep && uPercyMore.w < 0.5) {
      float k = fract(uTime * 0.15 + f / 3.0), size = 0.016 + 0.026 * k, thick = max(0.0055, pad * 0.65);
      vec2 d = q - head - vec2(0.1 + 0.13 * k + 0.014 * sin(k * 9.0), 0.1 + 0.32 * k);
      float z = min(min(limb(d, vec2(-size, size), vec2(size, size), thick), limb(d, vec2(size, size), vec2(-size, -size), thick)), limb(d, vec2(-size, -size), vec2(size, -size), thick));
      if (z < 0.0) cat = Cat(0.9 * smoothstep(1.0, 0.7, k) * smoothstep(0.0, 0.12, k) + 0.05, SOLID, 0.5, vec3(0.86, 0.84, 1.0), true);
    }
  }
}
// state: which way he faces (1 or -1), blink, stride, purr
Cat percy(vec2 q, int pose, vec4 state, float pad) {
  Cat cat = Cat(0.0, 0.0, 0.0, vec3(0), false);
  q.x *= state.x;
  float blink = state.y, step_ = state.z, purr = state.w, breath = 0.004 * sin(uTime * 1.7);
  float lazy = uPercyMore.z;
  float stripe = sin(q.x * 52.0 + sin(q.y * 15.0) * 1.3);
  if (pose == 0) {
    tail(q, vec2(0.1, 0.04), vec2(0.27, 0.02), vec2(0.23 + lazy * 0.6, 0.12 + lazy), pad, cat);
    lay(oval(q, vec2(0.0, 0.175), vec2(0.18 + breath, 0.188)), tabby(sin(abs(q.x) * 62.0 + q.y * 16.0), 0.9 * smoothstep(0.06, 0.12, abs(q.x)), pad, 0.045), 0.8, 0.5 - q.x * 1.5, cat);
    lay(oval(vec2(abs(q.x), q.y), vec2(0.122, 0.072), vec2(0.082, 0.077)), tabby(sin(q.y * 80.0), 0.7, pad, 0.035), 0.84, 0.4, cat);
    bib(q, vec2(0.0, 0.25), vec2(0.095, 0.115), cat);
    float wash = uPercyMore.x, lift = abs(uPercyPaw), paw = uPercyPaw < 0.0 ? -1.0 : 1.0;
    leg(q, vec2(-0.047 * paw, 0.17), vec2(-0.05 * paw, 0.024), 0.035, pad, cat);
    if (wash < 0.05) {
      vec2 shoulder = vec2((0.047 + lift * 0.04) * paw, 0.17 + 0.06 * lift);
      vec2 foot = vec2((0.05 + 0.19 * lift * (2.0 - lift)) * paw, 0.024 + 0.286 * lift);
      leg(q, shoulder, foot, 0.035, pad, cat);
    }
    vec2 lean = uPercyLook.xy * vec2(0.021, 0.017) * uPercyMood.z;
    vec2 h = q - lean - vec2(purr * 0.02 * sin(uTime * 2.2), 0.405 + breath - 0.028 * wash); h = nod(h);
    face(h, 1.0, blink, true, pad, cat); whiskers(h, 1.0, pad, cat); hat(h / 1.0, int(uHoliday + 0.5), true, pad / 1.0, cat);
    if (wash >= 0.05) { // washing: a paw comes up to be licked
      float lick = sin(uTime * 5.5);
      if (wash > 0.8) lay(oval(q, vec2(0.012, 0.322 + 0.006 * lick), vec2(0.016, 0.014)), vec3(1.0, 0.56, 0.6), 0.9, 0.0, cat);
      leg(q, mix(vec2(0.047, 0.17), vec2(0.085, 0.2), wash), mix(vec2(0.05, 0.024), vec2(0.046, 0.306 + 0.014 * lick), wash), 0.034, pad, cat);
    }
  } else if (pose == 1) {
    tail(q, vec2(-0.27, 0.06), vec2(-0.42, 0.01), vec2(-0.47, 0.06 + lazy), pad, cat);
    lay(oval(q, vec2(-0.07, 0.132), vec2(0.24, 0.134 + breath)), tabby(stripe, 0.9, pad, 0.05), 0.8, 0.1, cat);
    lay(oval(q, vec2(-0.2, 0.116), vec2(0.128, 0.116)), tabby(sin(length(q - vec2(-0.2, 0.1)) * 75.0), 0.75, pad, 0.04), 0.88, 0.3, cat);
    leg(q, vec2(-0.2, 0.04), vec2(-0.3, 0.022), 0.03, pad, cat);
    lay(oval(q, vec2(0.12, 0.165), vec2(0.11, 0.135)), GINGER, 0.86, 0.45, cat);
    bib(q, vec2(0.14, 0.19), vec2(0.09, 0.11), cat);
    leg(q, vec2(0.13, 0.075), vec2(0.36, 0.045), 0.031, pad, cat);
    leg(q, vec2(0.11, 0.045), vec2(0.32, 0.02), 0.032, pad, cat);
    vec2 h = q - vec2(0.155 + purr * 0.02 * sin(uTime * 2.2), 0.315 + breath); h = nod(h);
    face(h, 0.98, blink, true, pad, cat); whiskers(h, 0.98, pad, cat); hat(h / 0.98, int(uHoliday + 0.5), true, pad / 0.98, cat);
  } else if (pose == 2) {
    lay(oval(q, vec2(0.0, 0.122), vec2(0.24, 0.128 + breath * 1.6)), tabby(sin(atan(q.y - 0.05, q.x) * 17.0), 0.9, pad, 0.05), 0.82, 0.1 - q.x * 0.6, cat);
    vec2 h = q - vec2(0.105, 0.105 + breath);
    face(h, 0.86, 1.0, true, pad, cat); hat(h / 0.86, int(uHoliday + 0.5), true, pad / 0.86, cat);
    tail(q, vec2(-0.2, 0.05), vec2(-0.02, -0.012), vec2(0.17, 0.05), pad, cat);
  } else if (pose == 6) { // flat out in the sun, one paw in the air
    tail(q, vec2(-0.25, 0.07), vec2(-0.4, 0.015), vec2(-0.47, 0.05 + lazy), pad, cat);
    leg(q, vec2(-0.19, 0.06), vec2(-0.31, 0.024), 0.031, pad, cat);
    lay(oval(q, vec2(-0.03, 0.108), vec2(0.265, 0.108 + breath * 1.4)), tabby(stripe, 0.9, pad, 0.05), 0.86, 0.1, cat);
    bib(q, vec2(0.0, 0.07), vec2(0.2, 0.066), cat);
    leg(q, vec2(-0.13, 0.07), vec2(-0.2, 0.026), 0.032, pad, cat);
    leg(q, vec2(0.14, 0.08), vec2(0.36, 0.024), 0.03, pad, cat);
    leg(q, vec2(0.05, 0.15), vec2(0.075 + 0.006 * sin(uTime * 0.8), 0.262), 0.029, pad, cat);
    vec2 h = q - vec2(0.225, 0.118 + breath), lie = vec2(cos(0.62), sin(0.62));
    h = vec2(lie.x * h.x - lie.y * h.y, lie.x * h.y + lie.y * h.x);
    face(h, 0.92, 1.0, true, pad, cat); whiskers(h, 0.92, pad, cat); hat(h / 0.92, int(uHoliday + 0.5), true, pad / 0.92, cat);
  } else if (pose == 3) {
    float s = step_ * 6.2832;
    tail(q, vec2(-0.21, 0.27), vec2(-0.35, 0.33), vec2(-0.31 + lazy, 0.53), pad, cat);
    for (int i = 0; i < 2; i++) { // far legs first
      float o = i == 0 ? 3.1416 : 0.0, dim = i == 0 ? 0.02 : 0.0;
      leg(q, vec2(-0.15 + dim, 0.18), pawPosition(passingPaw(-0.15 + dim, s + o), 0.035), 0.034, pad, cat);
      leg(q, vec2(0.14 + dim, 0.18), pawPosition(passingPaw(0.14 + dim, s + o + 1.9), 0.035), 0.032, pad, cat);
      if (i == 0) { cat.lum *= 0.6; lay(limb(q, vec2(-0.12, 0.23), vec2(0.12, 0.238), 0.128), tabby(stripe, 0.95, pad, 0.05), 0.84, 0.05, cat); }
    }
    vec2 h = q - vec2(0.235, 0.345 + 0.008 * sin(s * 2.0)); h = nod(h);
    face(h, 0.95, blink, true, pad, cat); whiskers(h, 0.95, pad, cat); hat(h / 0.95, int(uHoliday + 0.5), true, pad / 0.95, cat);
  } else {
    bool away = pose == 4;
    float s = step_ * 6.2832, sway = 0.012 * sin(s);
    if (!away) tail(q, vec2(0.02, 0.33), vec2(0.07, 0.47), vec2(0.1 + lazy, 0.6), pad, cat);
    if (away) { vec2 h = q - vec2(-sway, 0.4); face(h, 0.95, 0.0, false, pad, cat); hat(h / 0.95, int(uHoliday + 0.5), false, pad / 0.95, cat); }
    leg(q, vec2(-0.07, 0.15), pawPosition(facingPaw(-1.0, s), 0.04), 0.036, pad, cat);
    leg(q, vec2(0.07, 0.15), pawPosition(facingPaw(1.0, s), 0.04), 0.036, pad, cat);
    lay(oval(q, vec2(sway, 0.235), vec2(0.17, 0.155)), tabby(sin(abs(q.x - sway) * 66.0), 0.9, pad, 0.045), 0.84, 0.5 - q.x, cat);
    if (away) tail(q, vec2(sway, 0.3), vec2(0.03, 0.5), vec2(0.01 + lazy, 0.62), pad, cat);
    else {
      bib(q, vec2(sway, 0.25), vec2(0.092, 0.11), cat);
      vec2 h = q - vec2(sway * 0.5, 0.385); h = nod(h);
      face(h, 1.0, blink, true, pad, cat); whiskers(h, 1.0, pad, cat); hat(h / 1.0, int(uHoliday + 0.5), true, pad / 1.0, cat);
    }
  }
  if (pose < 3) feelings(vec2(q.x * state.x, q.y), vec2(state.x * (pose == 0 ? 0.0 : pose == 1 ? 0.155 : 0.105), pose == 0 ? 0.42 : pose == 1 ? 0.33 : 0.12), pose == 2, pad, cat);
  return cat;
}`;
