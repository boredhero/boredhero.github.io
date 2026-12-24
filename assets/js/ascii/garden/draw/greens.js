// Broccoli, kohlrabi, green onions, radishes, watermelons and melons: how each plant and its produce is drawn.
// Shared strokes and leaves come from kit.js, and a few from fruiting.js, leafy.js and field.js.
// `own` is the colour of this plant's produce, and tells the varieties apart.
export default `
float greensRow, greensPad;
vec2 greensAt;
bool greensCover; // a stalk stands in front of the produce here

// Which fruit slot k belongs to, so that every fruit on a plant can differ a little.
float greensSlot(vec2 k) {
  float slot = 0.0, best = 1e3;
  for (int i = 0; i < 3; i++) {
    vec2 d = greensAt - vFruit[i].xy - k * max(vFruit[i].z, greensPad * 1.1);
    float off = vFruit[i].z <= greensPad * 0.5 ? 1e3 : dot(d, d);
    if (off < best) { best = off; slot = float(i); }
  }
  return slot;
}
// Is this point of a fruit hidden by another one nearer the viewer? Fruits are drawn in slot order, not by distance.
bool greensBehind(vec2 k, float slot, vec2 shape) {
  vec2 way = vec2(-sin(turn), cos(turn)), at = vFruit[int(slot)].xy + k * max(vFruit[int(slot)].z, greensPad * 1.1);
  float here = dot(texelFetch(uCards, ivec2(5 + int(slot), vId), 0).xz, way);
  for (int i = int(slot) + 1; i < 3; i++) {
    float r = vFruit[i].z;
    if (r > greensPad * 0.5 && dot(texelFetch(uCards, ivec2(5 + i, vId), 0).xz, way) < here && length((at - vFruit[i].xy) / shape) < r) return true;
  }
  return false;
}
// A stalked leaf for the cabbage family. way runs from its foot to its tip. bare: how much of that is stalk.
// lobed: how deeply the lower blade is cut into small lobes. teeth: how rough the edge is.
bool greensLeaf(vec2 q, vec2 from, vec2 way, float arch, float wide, float bare, float lobed, float teeth, float stalk, float near, float pad, vec3 rgb, vec3 pale, inout Ink ink) {
  float len = max(length(way), 0.03), reach = len * 0.56 + wide + arch;
  vec2 mid = q - from - way * 0.5;
  if (near < ink.front || dot(mid, mid) > reach * reach) return false;
  vec3 l = leafyOn(q, from, way, arch);
  float s = l.x, e = abs(l.y), side = l.y < 0.0 ? -1.0 : 1.0, b = (s - bare) / (1.0 - bare), w = 0.0;
  if (s < 0.0 || s > 1.0) return false;
  if (b > 0.0) {
    w = wide * 2.1 * pow(b, 0.7) * pow(1.0 - b, 0.42);
    w = mix(w, wide * (0.1 + 0.62 * smoothstep(0.1, 0.9, abs(sin(b * 10.5 + side * 0.3)))), lobed * smoothstep(0.62, 0.46, b));
    w *= 1.0 + teeth * detail(len * 0.07, pad) * (sin(b * 31.0 + side * 1.7 + near * 5.0) + 0.5 * sin(b * 53.0 + near * 9.0));
  }
  float line = max(stalk * (1.0 - 0.6 * s), pad * 0.6);
  if (e > max(w, s < 0.94 ? line : 0.0)) return false;
  ink.front = near;
  float up = way.x < 0.0 ? -side : side, close = detail(wide * 0.3, pad);
  if (e < line && (b < 0.0 || detail(stalk * 1.6, pad) > 0.2)) { // stalk and midrib
    ink.c = vec4(0.66 + 0.12 * near + 0.14 * up * detail(stalk, pad) - 0.12 * s, stalk > 0.0115 && line > pad * 1.5 ? SKIN : STROKE, 0.0, l.z / 3.14159 + 2.0);
    ink.rgb = mix(pale, rgb, 0.3 * s);
    return true;
  }
  float t = e / max(w, 0.004);
  float vein = smoothstep(0.55, 1.0, cos((b - e / len * 0.85) * 5.0 * 6.2832)) * detail(len * 0.06, pad) * smoothstep(1.0, 0.7, t);
  float lum = 0.46 + 0.16 * near + 0.09 * up + 0.12 * b + 0.2 * vein - 0.1 * leafyBump(t, 0.3, 0.2) * close;
  lum *= 1.0 - (0.22 + 0.36 * close) * smoothstep(0.7, 1.0, t); // a dark edge keeps each leaf apart from the next
  ink.c = vec4(lum, wide > pad * 3.0 ? LEAFY : STROKE, 0.0, (l.z + side * 0.7) / 3.14159 + 2.0);
  ink.rgb = mix(rgb * mix(vec3(0.84, 0.95, 1.0), vec3(1.05, 1.03, 0.95), 0.5 + 0.5 * up), pale, 0.55 * vein);
  return true;
}
// Distance outside a rounded lobe from a to b: below 0 is inside.
float greensLobe(vec2 p, vec2 a, vec2 b, float w0, float w1) {
  vec2 ab = b - a, d = p - a;
  float s = clamp(dot(d, ab) / dot(ab, ab), 0.0, 1.0);
  return length(d - ab * s) - mix(w0, w1, s) * (1.0 + 0.2 * sin(s * 11.0));
}
// A watermelon leaf: cut nearly to the rib into round-ended lobes, with round gaps between them.
void greensCut(vec2 q, vec2 at, vec2 tip, float len, float face, float near, float pad, vec3 rgb, inout Ink ink) {
  vec2 d = (q - at) / vec2(1.0, face);
  if (dot(d, d) > len * len * 1.1 || near < ink.front) return;
  vec2 p = vec2(dot(d, tip), d.y * tip.x - d.x * tip.y) / len;
  float side = p.y < 0.0 ? -1.0 : 1.0, close = detail(0.09 * len, pad);
  p.y = abs(p.y);
  float main_ = greensLobe(p, vec2(0.0), vec2(0.86, 0.0), 0.07, 0.14);
  float low = greensLobe(p, vec2(0.1, 0.0), vec2(0.18, 0.56), 0.06, 0.145), low2 = greensLobe(p, vec2(0.12, 0.2), vec2(-0.14, 0.38), 0.06, 0.11);
  float mid = greensLobe(p, vec2(0.34, 0.0), vec2(0.64, 0.42), 0.06, 0.13), high = greensLobe(p, vec2(0.6, 0.0), vec2(0.84, 0.2), 0.05, 0.08);
  float off = min(min(main_, min(low, low2)), min(mid, high));
  if (off > mix(0.05, 0.0, close)) return; // far off the gaps close up
  ink.front = near;
  vec2 way = off == main_ || off == high ? vec2(1.0, 0.0) : off == low ? vec2(0.1, 0.99) : off == low2 ? vec2(-0.79, 0.61) : vec2(0.55, 0.83);
  way.y *= side;
  float rib = 1.0 - smoothstep(0.3, 1.0, min(p.y, min(abs(p.x - 0.1 - 0.107 * p.y) + step(0.56, p.y), abs((p.x - 0.34) * 0.83 - p.y * 0.55) + step(0.44, p.y))) * len / max(0.004, pad * 0.7));
  rib *= detail(0.05 * len, pad * 0.6);
  ink.c = vec4((0.5 + 0.16 * near + 0.12 * side * tip.x) * (1.0 - 0.45 * smoothstep(-0.045, 0.0, off) * close) + 0.26 * rib, len > pad * 11.0 && rib < 0.5 ? LEAFY : STROKE, 0.0, fieldLie(tip * way.x + vec2(-tip.y, tip.x) * way.y));
  ink.rgb = mix(rgb, vec3(0.88, 0.97, 0.82), 0.5 * rib);
}

// Small leaves that hug the edge of a head of broccoli, drawn over it.
void broccoliTuck(vec2 q, float pad, vec3 rgb, inout Ink ink) {
  float size = max(vHow.x, 0.05), row = greensRow, foot = vFruit[0].y / size - 0.15, front = ink.front;
  if (vFruit[0].z <= pad * size) return;
  bool purple = own.b > own.g + 0.05;
  ink.front = -2.0;
  for (int i = 0; i < 4; i++) {
    float f = float(i), r = fract(f * 0.618 + row * 0.53), side = i % 2 == 0 ? 1.0 : -1.0;
    greensLeaf(q, vec2(side * 0.02, foot + 0.02 * r), vec2(side * (i < 2 ? 0.19 : 0.12) * (0.85 + 0.3 * r), i < 2 ? 0.1 + 0.05 * r : -0.03 + 0.05 * r), 0.05, 0.042 + 0.014 * r, 0.12, 0.5, 0.14, 0.008, 0.4 + 0.1 * f, pad, (purple ? mix(rgb, vec3(0.56, 0.6, 0.74), 0.4) : rgb) * (0.95 + 0.2 * r), purple ? vec3(0.86, 0.7, 0.88) : vec3(0.87, 0.95, 0.82), ink);
  }
  if (ink.front < -1.0) ink.front = front;
}

bool greensPlant(vec2 q, int kind, float h, float row, float pad, vec3 rgb, float dry, inout Ink ink) {
  if (kind != 62 && (kind < 80 || kind > 84)) return false;
  float grow = max(vHow.x, 0.05);
  greensRow = row; greensAt = q * grow; greensPad = pad * grow; greensCover = false;
  bool purple = own.b > own.g + 0.05;
  if (kind == 62) { // radish: a small upright tuft of rough leaves, each ending in one big round lobe
    float foot = own.r > 0.9 && own.b < 0.4 ? 0.098 : 0.08;
    vec3 stalk = mix(vec3(0.74, 0.92, 0.46), own, own.g > 0.8 ? 0.0 : 0.22);
    rgb *= mix(vec3(0.62, 0.8, 0.76), vec3(1.14, 1.08, 0.88), fract(row * 0.618)); // neighbours differ in shade
    for (int i = 0; i < 6; i++) {
      float f = float(i), d = row + f * 2.4 - turn, r = hash(vec2(f, row)), c = cos(d), n = -sin(d), len = h * (0.95 - 0.28 * r);
      greensLeaf(q, vec2(c * 0.012, foot), vec2(c * len * 0.62, len * (0.74 - 0.34 * n)), 0.03, 0.036 + 0.01 * r, 0.26, 0.9, 0.1, 0.0082, n, pad, rgb * (0.84 + 0.3 * r), stalk, ink);
    }
    if (ink.c.y == STROKE && q.y < foot + 0.1) { // smooth, juicy stalks, reddish at the foot
      float low = smoothstep(foot + 0.1, foot, q.y);
      ink.c.x = mix(ink.c.x, 0.3 + 0.6 * ink.c.x, low); if (pad < 0.006) ink.c.y = SKIN;
      ink.rgb = mix(mix(ink.rgb, vec3(0.66, 0.9, 0.36), 0.7 * low), stalk, 0.4 * smoothstep(foot + 0.03, foot, q.y));
    }
  } else if (kind == 80) { // broccoli: a thick pale stalk, big waxy leaves held out round the head
    vec3 pale = purple ? vec3(0.86, 0.7, 0.88) : vec3(0.87, 0.95, 0.82), waxy = purple ? mix(rgb, vec3(0.56, 0.6, 0.74), 0.4) : rgb;
    float w = 0.031 + 0.008 * smoothstep(0.1, 0.0, q.y) + 0.012 * smoothstep(0.2, 0.34, q.y);
    if (q.y > 0.0 && q.y < h * 0.56 && abs(q.x) < max(w, pad * 0.7)) {
      float scar = smoothstep(0.6, 1.0, sin(q.y * 95.0 + 2.0 * sin(q.x * 60.0 + row))) * detail(0.02, pad);
      ink.c = vec4(0.8 - 0.3 * smoothstep(-0.2, 1.0, q.x / w) - 0.16 * scar, SKIN, 0.0, 0.5); ink.rgb = mix(pale, vec3(0.74, 0.82, 0.62), 0.35); ink.front = -0.1;
    }
    for (int i = 0; i < 10; i++) {
      float f = float(i), r = fract(f * 0.618 + row * 0.37), e = row + f * 2.4 - turn, c = cos(e), n = -sin(e), toward = max(n, 0.0), k = f / 9.0;
      float len = (0.5 - 0.1 * k) * (0.88 + 0.2 * r);
      vec2 way = vec2(c * len * 0.86, len * (0.5 + 0.42 * k - 0.55 * toward) + 0.02);
      if (toward > 0.6) way *= 0.7;
      greensLeaf(q, vec2(c * 0.024, h * (0.14 + 0.28 * k)), way, 0.09, 0.115 + 0.025 * r, 0.24, 0.8, 0.13, 0.0135, n, pad, waxy * (0.82 + 0.3 * r), pale, ink);
    }
  } else if (kind == 81) { // kohlrabi: a globe swollen from the stem, held clear of the soil, with stalks clasping it all round
    vec3 stalk = purple ? mix(own, vec3(0.62, 0.36, 0.72), 0.5) : vec3(0.78, 0.93, 0.62), blade = purple ? mix(rgb, vec3(0.44, 0.62, 0.56), 0.45) : rgb;
    float size = pulled() ? 1.0 : mix(0.45, 1.0, smoothstep(0.1, 0.95, ripeness(0))), ball = 0.082 * size, mid = 0.062 + ball;
    for (int i = 0; i < 10; i++) {
      float f = float(i), k = f / 9.0, r = fract(f * 0.618 + row * 0.37), e = row + f * 2.4 - turn, c = cos(e), n = -sin(e), up = 0.75 * k + 0.1; // the youngest at the top
      vec2 from = vec2(c * ball * sqrt(1.0 - up * up) * 0.94, mid + ball * (up - 0.2 * max(n, 0.0)));
      vec2 way = vec2(c * (0.24 - 0.14 * k), h * (0.56 + 0.14 * r + 0.16 * k) - 0.05 * max(n, 0.0)), bend = vec2(0.03 * c, 0.0);
      greensLeaf(q, from, way, 0.04 * abs(c), 0.062 + 0.016 * r - 0.014 * k, 0.44, 0.55, 0.13, 0.0075, 0.8 * n, pad, blade * (0.82 + 0.32 * r), stalk, ink);
      marketTube(q, from, from + way * 0.42 + bend, 0.0115, 0.0068, n > -0.2 ? 0.75 + 0.1 * n : 0.8 * n, pad, stalk * (0.86 + 0.2 * r), ink); // smooth and round
      if (pad < 0.0065 && ink.front == (n > -0.2 ? 0.75 + 0.1 * n : 0.8 * n)) ink.c = vec4(ink.c.x * 1.15, SKIN, ink.c.zw);
      if (n > -0.3) { // its foot flares where it clasps the globe
        vec2 d = (q - from) / vec2(0.021, 0.0095); d.y += 0.45 * d.x * d.x;
        if (dot(d, d) < 1.0 && ink.front < 0.9) { ink.c = vec4(0.74 + 0.14 * d.y, SKIN, 0.0, 0.0); ink.rgb = stalk; ink.front = 0.9; }
      }
    }
    vec2 e = (q - vec2(0.0, mid)) / (ball * vec2(1.05, 0.96));
    float len = length(e), foot = mid - ball * 0.8, over = outOfSoil(q, 0.02), wide = 0.014 + 0.016 * smoothstep(foot - 0.03, foot + 0.02, q.y);
    if (len < 1.0 && ink.front < 0.6) {
      float show = detail(0.012, pad), dusty = noise(e * 2.4 + row), shine = smoothstep(0.7, 0.1, length(e - vec2(-0.36, 0.4)));
      ink.front = 0.6;
      ink.c = vec4((0.76 + 0.16 * smoothstep(0.9, -0.7, e.x + 0.4 * -e.y)) * (1.0 - 0.5 * smoothstep(0.7, 1.0, len)) + 0.2 * shine, SKIN, 0.0, 0.0);
      ink.rgb = mix(own, purple ? vec3(0.84, 0.6, 0.94) : vec3(0.93, 1.0, 0.82), 0.3 * smoothstep(0.35, 0.8, dusty) + 0.3 * shine);
      for (int i = 0; i < 4; i++) { // a pale scar where each old leaf came off
        float f = float(i), g = fract(f * 0.618 + row * 0.3) * 1.5 - 0.75, y = 0.24 - 0.26 * f;
        vec2 d = (e - vec2(g * sqrt(1.0 - y * y), y)) / vec2(0.27, 0.075); d.y += 0.45 * d.x * d.x;
        float scar = exp(-dot(d, d)); vec2 u = d - vec2(0.0, 1.5);
        ink.rgb = mix(ink.rgb, vec3(0.9, 0.82, 0.62), 0.85 * scar * show); ink.c.x += (0.14 * exp(-dot(u, u)) - 0.16 * scar) * show;
      }
    } else if (q.y < foot + 0.02 && over > 0.0 && abs(q.x) < max(wide, pad * 0.6) && ink.front < 0.5) { // the stem it stands on
      float v = q.x / wide, ring = smoothstep(0.75, 1.0, sin(q.y * 330.0 + 1.5 * v)) * detail(0.006, pad);
      ink.front = 0.5; ink.c = vec4((0.7 - 0.14 * v) * (1.0 - 0.4 * smoothstep(0.5, 1.0, abs(v))) - 0.12 * ring, SKIN, 0.0, 0.5);
      ink.rgb = mix(mix(vec3(0.7, 0.58, 0.44), own, 0.55 + 0.4 * smoothstep(0.0, 0.05, q.y)), vec3(0.88, 0.8, 0.62), 0.5 * ring);
    }
  } else if (kind == 82) { // green onions: five to a clump, each a striped white shank that splits into hollow leaves
    vec3 white_ = vec3(0.97, 0.97, 0.9);
    for (int i = 0; i < 5; i++) {
      float f = float(i), a = (f - 2.0) * 0.5, m = mod(f, 2.0), r = fract(f * 0.618 + row * 0.37), split = 0.1 + 0.035 * r, near = 0.3 - 0.35 * m;
      float lean = 0.16 * a + 0.05 * sin(row + f * 2.0), x0 = a * 0.044, xs = x0 + lean * split;
      for (int j = 0; j < 3; j++) {
        float g = float(j) - 1.0, u = fract(r * 7.0 + g * 0.38), top = h * (0.74 + 0.4 * u);
        vec2 from = vec2(xs, split - 0.012 * abs(g)), tip = vec2(xs + (lean * 1.2 + 0.13 * g + 0.08 * (u - 0.5)) * top, top), way = mix(from, tip, 0.55) + vec2(-0.02 * g, 0.012);
        vec3 tone = rgb * mix(vec3(0.7, 0.82, 0.86), vec3(1.16, 1.1, 0.86), fract(u * 3.0 + f * 0.38)); // blue-green to lime, so that each leaf shows
        float n = near - 0.02 * abs(g) + 0.01 * u;
        marketTube(q, from, way, 0.0062, 0.0096, n, pad, mix(mix(vec3(0.8, 0.93, 0.56), tone, smoothstep(split, split + 0.09, q.y)), tone, 0.2), ink);
        marketTube(q, way, tip, 0.0096, 0.0014, n + 0.005, pad, mix(tone, vec3(0.95, 0.9, 0.56), 0.6 * smoothstep(top * 0.93, top, q.y) * step(0.6, u)), ink);
      }
      float y = q.y + 0.085, w = 0.0095 + 0.0045 * exp(-y * y * 1500.0), v = (q.x - x0 - lean * max(q.y, 0.0)) / w, over = outOfSoil(q - vec2(x0, 0.0), 0.011);
      if (y > 0.0 && q.y < split + 0.012 * abs(v) && abs(v) < max(1.0, pad * 0.6 / w) && over > 0.0 && near + 0.05 > ink.front) {
        float up = smoothstep(0.012, split, q.y), lines = smoothstep(0.1, 0.9, cos(v * 11.0)) * detail(0.0034, pad), rim = smoothstep(0.008, 0.0, split + 0.012 * abs(v) - q.y);
        ink.front = near + 0.05;
        ink.c = vec4((0.9 - 0.1 * v) * (1.0 - 0.45 * smoothstep(0.5, 1.0, abs(v)) * detail(0.01, pad)) - 0.1 * m - 0.08 * lines * up, SKIN, 0.0, 0.5);
        ink.rgb = mix(own.g < 0.6 ? mix(own, white_, 0.75 * smoothstep(0.03, 0.07, q.y) + 0.8 * smoothstep(-0.03, -0.07, q.y)) : white_, mix(vec3(0.86, 0.95, 0.66), vec3(0.54, 0.78, 0.36), lines), 0.85 * up);
        ink.rgb = mix(ink.rgb, white_, 0.6 * rim); // the thin skin where the leaves come out
        float dirt = smoothstep(0.01, 0.0, over); ink.rgb = mix(ink.rgb, vec3(0.42, 0.29, 0.26), 0.55 * dirt); ink.c.x *= 1.0 - 0.35 * dirt;
      } else if (pulled() && y < 0.0 && y > -0.045 && abs(q.x - x0) < 0.012 - 0.25 * y && abs(fract((q.x - x0) / (0.014 - 0.3 * y) * 3.0 + 0.2 * sin(y * 130.0)) - 0.5) < 0.2 && ink.c.y < 0.5) { ink.c = vec4(0.72, STROKE, 0.0, 0.5); ink.rgb = vec3(0.93, 0.88, 0.76); ink.front = -0.5; }
    }
  } else { // watermelon and melon: vines along the soil
    bool water = kind == 83;
    float span = water ? 0.84 : 0.72;
    vec3 vine = mix(rgb, vec3(0.88, 0.96, 0.7), 0.4);
    for (int i = 0; i < 3; i++) {
      float e = row + float(i) * 2.0944 - turn, c = cos(e) * span;
      frLine(q, vec2(0.0, 0.045), vec2(c, 0.045 + 0.08 * sin(e)), 0.025, 0.007, pad, 0.6, vine, -0.9, ink);
      fieldCurl(q, vec2(c * 0.62, 0.09 + 0.05 * sin(e)), normalize(vec2(c < 0.0 ? -1.0 : 1.0, 1.1)), water ? 0.22 : 0.17, 3.5, 0.019, 0.96, pad, vine, ink);
    }
    for (int i = 0; i < 13; i++) {
      float f = float(i), r = fract(f * 0.618 + row * 0.37), s = (floor(f / 3.0) + 0.6) / 4.6, e = row + mod(f, 3.0) * 2.0944 - turn + (r > 0.5 ? 0.42 : -0.42) * (1.3 - s), n = -sin(e) * s;
      vec2 foot = vec2(cos(e) * s * span, 0.045 - 0.09 * n), at = foot + vec2(0.05 * (r - 0.5), h * (0.3 + 0.44 * fract(r * 7.0)) - 0.09 * n);
      if (abs(q.x - at.x) > 0.26 || abs(q.y - at.y) > 0.3) continue;
      frLine(q, foot, at, 0.0, 0.005, pad, 0.5, vine, n - 0.12, ink);
      float d = e + (r - 0.5) * 2.0;
      vec2 tip = normalize(vec2(cos(d), 0.55 + 0.5 * sin(d)));
      if (water) greensCut(q, at - tip * 0.07, tip, 0.235 + 0.06 * r, 0.86, n, pad, rgb * (0.8 + 0.34 * r), ink);
      else fieldPalm(q, at, 0.098 + 0.03 * r, vec2(cos(d), sin(d)), 0.8, n, 0.93, 1.8, 0.0, pad, rgb * (0.86 + 0.2 * r), ink);
      if (dry < 0.4 && mod(f, 5.0) == 3.0) fieldStar(q, foot + vec2(0.04, h * 0.26), water ? 0.026 : 0.03, 0.9, pad, ink);
    }
  }
  return true;
}

// k: position in units of the fruit's size. inside < 1 is part of the fruit. thin: one character, in the same units.
bool greensFruit(vec2 k, int kind, float thin, float shine, vec3 green, inout float inside, inout float lum, inout vec3 rgb, inout float skin) {
  if (kind != 62 && (kind < 80 || kind > 84)) return false;
  bool purple = own.b > own.g + 0.05;
  if (kind == 62) { // radish: round, or long with a white tip, shouldering out of the soil
    bool long_ = own.r > 0.9 && own.b < 0.4;
    float over = aboveSoil(k, 0.55), slim = long_ ? 0.72 : 1.02, high = long_ ? 1.9 : 1.56;
    vec2 e = k / vec2(slim, k.y > 0.0 ? high : 0.96);
    float bow = sqrt(max(1.0 - e.y * e.y, 0.03)), x = k.x / bow / slim, seen = detail(0.14, thin);
    inside = length(e) > 1.0 ? 9.0 : mix(length(e), abs(x), smoothstep(-0.2, 0.2, k.y));
    if (k.y < -0.7 && k.y > -2.2) inside = min(inside, abs(k.x - 0.05 * sin(k.y * 5.0 + greensRow)) / max(0.26 * exp((k.y + 0.75) * (long_ ? 1.6 : 2.6)), thin * 0.6)); // its tail, seen when it is pulled
    if (over < 0.0 || k.y > high - 0.14 && abs(k.x) < 0.3) inside = 9.0;
    float top = high - 0.08, collar = smoothstep(top - 0.3, top - 0.08, k.y + 0.07 * cos(k.x * 13.0 + greensRow)); // pale where the stalks join
    float gleam = exp(-(x + 0.36) * (x + 0.36) * 22.0) * smoothstep(0.12, 0.4, over) * smoothstep(top, top - 0.4, k.y), glow = exp(-(x - 0.62) * (x - 0.62) * 30.0) * smoothstep(0.1, 0.4, over);
    lum = (0.72 + 0.14 * smoothstep(0.8, -0.6, x)) * (1.0 - 0.45 * smoothstep(0.68, 1.0, inside)) + 0.26 * gleam + 0.08 * glow + 0.08 * collar;
    if (own.r > 0.9 && own.g < 0.4) rgb = mix(rgb, vec3(0.98, 0.1, 0.3), 0.45); // bright cherry red
    rgb = mix(rgb, vec3(1.0, 0.95, 0.94), smoothstep(-0.3, -0.75, k.y + 0.05 * sin(k.x * 7.0))); // white below the soil
    float fleck = smoothstep(0.66, 0.76, noise(vec2(k.x * 4.0 + greensRow, k.y * 13.0))) * seen;
    rgb = mix(rgb, vec3(1.0, 0.84, 0.86), 0.18 * fleck + 0.42 * gleam);
    rgb = mix(rgb, mix(vec3(0.96, 0.93, 0.8), vec3(0.76, 0.9, 0.5), smoothstep(top - 0.12, top + 0.1, k.y)), 0.85 * collar);
    float dirt = max(smoothstep(0.2, 0.0, over - 0.1 * noise(k * 5.0)), 0.8 * smoothstep(0.62, 0.72, noise(k * 5.5 + greensRow)) * smoothstep(0.8, 0.2, over));
    rgb = mix(rgb, vec3(0.42, 0.3, 0.27), 0.7 * dirt); lum *= 1.0 - 0.45 * dirt;
  } else if (kind == 80) { // broccoli: a dome of round florets on a branching pale stalk
    skin = PETAL;
    // A tight button at first, and a full head once it is ripe
    float grown = pulled() ? 1.0 : mix(0.5, 1.0, smoothstep(0.35, 0.95, vFruit[0].w)), best = -9.0, edge = 9.0, tone = 0.0, small = thin / grown;
    k = (k + vec2(0.0, 0.5)) / grown - vec2(0.0, 0.5);
    vec2 at = vec2(0.0);
    for (int i = 0; i < 14; i++) { // lumps spiral out over the dome; the highest one here is the one seen
      float f = float(i), u = (f + 0.5) / 14.0, a = f * 2.4 + greensRow, s = sqrt(u), r = (purple ? 0.38 : 0.44) * (1.05 - 0.2 * u) * (0.9 + 0.2 * fract(f * 0.618));
      vec2 g = vec2(cos(a), sin(a)) * s;
      vec2 d = (k - vec2(g.x * 0.8, 0.44 + g.y * 0.42 - 0.62 * u * u)) / r;
      float in_ = dot(d, d);
      if (in_ > 1.0) continue;
      float up = 0.8 * (1.0 - u) - 0.9 * g.y + 0.6 * sqrt(1.0 - in_);
      if (up > best) { edge = best < -8.0 ? 1.0 : min(up - best, 1.0); best = up; at = d; tone = fract(f * 0.618); }
      else edge = min(edge, best - up);
    }
    if (best > -8.0) {
      inside = 0.5;
      // Every lump is packed with tiny round buds, dusty blue-green, with yellow-green showing between
      float fine = detail(0.085, small), crease = max(smoothstep(0.24, 0.0, edge), 0.7 * smoothstep(0.7, 1.0, dot(at, at)));
      vec2 g = k * 11.5; g.x += 0.5 * mod(floor(g.y), 2.0);
      vec2 cell = floor(g), b = fract(g) - 0.5 - 0.3 * (vec2(hash(cell), hash(cell + 9.0)) - 0.5);
      float bud = smoothstep(0.55, 0.15, length(b)), top = smoothstep(0.3, 0.05, length(b - vec2(-0.1, 0.14)));
      float dome = smoothstep(1.5, 0.1, length(k - vec2(-0.3, 0.75)));
      lum = (0.62 + 0.32 * dome) * (1.0 - 0.34 * crease) * mix(1.0, 0.7 + 0.36 * bud, fine) + 0.16 * top * fine;
      vec3 dusty = purple ? mix(rgb, vec3(0.6, 0.5, 0.82), 0.4) : mix(rgb, vec3(0.46, 0.72, 0.56), 0.6), gap = purple ? vec3(0.46, 0.36, 0.62) : vec3(0.44, 0.64, 0.34);
      rgb = mix(gap, dusty * (0.9 + 0.22 * hash(cell + 3.0)), mix(0.9, 0.25 + 0.75 * bud, fine));
      rgb = mix(rgb, purple ? vec3(0.94, 0.84, 1.0) : vec3(0.84, 0.97, 0.86), 0.4 * top * fine + 0.12 * dome * tone);
      rgb = mix(rgb, rgb * (purple ? vec3(0.62, 0.6, 0.8) : vec3(0.55, 0.78, 0.74)), 0.6 * crease);
    } else if (k.y < 0.15 && k.y > -1.1) { // the stalk forks under the head
      float t = clamp((0.1 - k.y) / 0.9, 0.0, 1.0), w = mix(0.66, 0.29, smoothstep(0.0, 0.8, t)), x = k.x / w;
      if (abs(x) < 1.0) { inside = 0.5; rgb = purple ? vec3(0.82, 0.74, 0.8) : vec3(0.82, 0.92, 0.72); lum = 0.76 - 0.16 * x - 0.36 * smoothstep(0.3, 0.0, abs(fract(x * 2.0) - 0.5)) * (1.0 - t) * detail(0.25, small) - 0.22 * smoothstep(0.35, 0.0, t); skin = SKIN; }
    }
  } else if (kind == 81 || kind == 82) { // kohlrabi and green onions are drawn with the rest of their plants
    return true;
  } else { // watermelon and melon: a ball or an oval lying on its side, drawn in three dimensions
    float slot = greensSlot(k), seed = greensRow + 2.3 * slot;
    bool water = kind == 83, dark = water && own.g < 0.6, grey = water && own.r > 0.7, honey = !water && own.g > own.r, canary = !water && own.b < 0.45, net = !water && !honey && !canary;
    vec2 shape = grey ? vec2(1.5, 0.84) : dark ? vec2(1.02, 0.96) : water ? vec2(1.2, 0.94) : canary ? vec2(1.25, 0.9) : vec2(1.03, 0.97), e = k / shape;
    inside = length(e);
    vec2 b = e / max(1.0, inside * 1.01);
    vec3 p = vec3(b, sqrt(max(1.0 - dot(b, b), 0.0)));
    float g = (grey ? 0.25 : 0.5) * sin(seed * 2.0);
    vec3 axis = normalize(vec3(cos(g), 0.14, sin(g) + 0.1)), front = normalize(cross(axis, vec3(0.0, 1.0, 0.0))), over = cross(front, axis);
    float along = dot(p, axis), lon = atan(dot(p, over), dot(p, front) + 1e-4), rim = smoothstep(0.62, 1.0, inside);
    lum = 0.6 + 0.3 * shine - 0.12 * smoothstep(0.0, -0.9, b.y);
    float rag = noise(vec2(along * 8.0 + seed, lon * 4.0)) + 0.6 * noise(vec2(along * 19.0, lon * 8.0 + seed)) - 0.8; // the ragged edge of a stripe
    if (water) {
      if (dark) { // Sugar Baby: nearly solid, with a hint of stripes
        lum += 0.05 - 0.1 * smoothstep(-0.2, 0.5, cos(lon * 9.0) + rag) * detail(0.2, thin);
      } else if (grey) { // Charleston Gray: a fine green net
        float vein = smoothstep(0.16, 0.0, abs(rag * 0.8 + 0.1 * cos(lon * 14.0))) * detail(0.12, thin);
        rgb = mix(rgb, vec3(0.46, 0.66, 0.4), 0.6 * vein); lum += 0.1 - 0.12 * vein;
      } else { // Crimson Sweet: broad dark stripes, torn along their edges
        float stripe = smoothstep(-0.16, 0.16, cos(lon * 9.0 + 0.4 * sin(along * 5.0 + seed)) + 1.1 * rag * detail(0.12, thin) + 0.05) * detail(0.16, thin);
        rgb = mix(rgb, vec3(0.2, 0.42, 0.24), 0.9 * stripe); lum += 0.14 - 0.22 * stripe;
      }
      float rest = smoothstep(0.42, 0.2, length((e - vec2(0.3 * sin(seed * 3.0), -0.86)) / vec2(1.5, 0.75))); // where it lies on the soil
      rgb = mix(rgb, vec3(1.0, 0.9, 0.58), 0.9 * rest); lum = mix(lum, 0.72, rest);
    } else if (net) { // cantaloupe: corky net over shallow ribs
      float rib = smoothstep(0.4, 0.1, abs(cos(lon * 4.0))) * detail(0.2, thin);
      vec2 u = vec2(along * 5.0, lon * 3.4) + seed;
      float n1 = abs(noise(u) - 0.5), n2 = abs(noise(u * 1.3 + 17.0) - 0.5), cork = max(smoothstep(0.1, 0.02, n1), smoothstep(0.1, 0.02, n2)) * detail(0.11, thin) * (1.0 - 0.8 * rib);
      rgb = mix(mix(rgb * vec3(0.8, 0.82, 0.68), vec3(0.42, 0.56, 0.3), 0.85 * rib), vec3(1.0, 0.92, 0.76), 0.75 * cork);
      lum += 0.24 * cork - 0.24 * rib - 0.1;
    } else if (honey) lum += 0.12;
    else { // canary: smooth, with faint wrinkles running end to end
      float fold = smoothstep(0.2, 1.0, cos(lon * 11.0 + 1.5 * sin(along * 3.0 + seed))) * detail(0.16, thin);
      lum += 0.1 - 0.13 * fold; rgb = mix(rgb, vec3(0.96, 0.66, 0.26), 0.35 * fold);
    }
    if (!net) rgb *= mix(vec3(1.0), canary ? vec3(1.1, 1.2, 0.9) : vec3(1.0, 1.4, 1.05), rim);
    // the stalk end
    float stub = smoothstep(0.93, 0.98, along) * detail(0.1, thin);
    rgb = mix(rgb, vec3(0.7, 0.62, 0.4), 0.7 * stub); lum -= 0.16 * stub;
    // the shared outline also has to go, so test a little past the edge
    if (inside < 2.0 && greensBehind(k, slot, shape)) inside = 9.0;
  }
  return true;
}`;
