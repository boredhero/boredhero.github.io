// Basil, garlic, rosemary, beets, carrots and kale: how each plant and its produce is drawn.
// Shared strokes and leaves come from kit.js. See crops.js for sizes, colours and where fruit hangs.
export default `
int leafyKind; float leafyRow; // the plant just drawn: three crops share one kind of "bunch"

// Where q falls on a leaf that runs from its base along the vector way, bowed upwards by arch.
// Gives x: 0 at the base to 1 at the tip, y: metres to the side of the midrib, z: the midrib's angle there.
vec3 leafyOn(vec2 q, vec2 from, vec2 way, float arch) {
  float len = max(length(way), 0.02);
  vec2 u = way / len, d = q - from;
  float s = dot(d, u) / len, bow = arch * u.x * 4.0, slope = bow * (1.0 - 2.0 * clamp(s, 0.0, 1.0)) / len;
  return vec3(s, (u.x * d.y - u.y * d.x - bow * s * (1.0 - s)) / sqrt(1.0 + slope * slope), atan(u.y, u.x + 1e-4) + atan(slope));
}
// Outline of an oval leaf with a pointed tip, widest a third of the way along.
float leafyOval(float s) { float u = s * (1.5 - 0.5 * s); return max(4.0 * u * (1.0 - u), 0.0); }
float leafyBump(float x, float at, float w) { float d = (x - at) / w; return exp(-d * d); }

bool leafyPlant(vec2 q, int kind, float h, float row, float pad, vec3 rgb, float dry, inout Ink ink) {
  leafyKind = kind; leafyRow = row;
  if (kind == 3) { // basil: leaves in opposite pairs, each pair at right angles to the last
    stem(q, 0.0, 0.008, h * 0.5, pad, vec3(0.62, 0.74, 0.44), 0.0, ink);
    ink.c.x *= 0.7;
    for (int i = 0; i < 6; i++) {
      float f = float(i), g = row + f * 2.4, r = hash(vec2(f, row)), mid = i == 0 ? 0.0 : 1.0, close = -sin(g - turn) * mid;
      vec2 tip = vec2(cos(g - turn) * mid * (0.1 + 0.07 * r), h * (0.9 - mid * (0.1 + 0.105 * f)) - close * 0.05);
      if (abs(q.x - tip.x) > 0.18 || abs(q.y - tip.y + 0.03) > 0.2) continue;
      for (int j = 0; j < 4; j++) {
        bool young = j > 1;
        float a = g + float(j) * 3.14159 + (young ? 1.571 : 0.0) - turn, n = -sin(a), len = young ? 0.1 : 0.155;
        vec3 l = leafyOn(q, tip - vec2(0.0, young ? 0.0 : 0.055), vec2(cos(a) * len, len * ((young ? 0.42 : 0.12) - 0.5 * n)), 0.02);
        float front = close + 0.35 * n + (young ? 0.45 : 0.0);
        if (l.x < 0.0 || l.x > 1.0 || front < ink.front) continue;
        float w = max((young ? 0.034 : 0.05) * leafyOval(l.x), pad * 0.6), t = l.y / w, e = abs(t);
        if (e > 1.0) continue;
        ink.front = front;
        if (abs(l.y) < 0.004 && l.x > 0.08 && l.x < 0.9 && pad < 0.009) { ink.c = vec4(0.5 + 0.25 * close + (young ? 0.2 : 0.0), STROKE, 0.0, l.z / 3.14159 + 2.0); ink.rgb = mix(rgb, vec3(0.92, 0.98, 0.72), 0.6); continue; }
        float vein = 0.5 + 0.5 * cos((l.x * 5.0 - e * 1.3) * 6.2832);
        float lum = 0.2 + 0.1 * t * sign(cos(a)) + (young ? 0.16 : 0.0) + 0.1 * close;
        lum += 0.42 * leafyBump(e, 0.48, 0.27) * smoothstep(0.05, 0.45, l.x); // each half is cupped and glossy
        lum -= 0.13 * vein * detail(len * 0.1, pad) * smoothstep(0.1, 0.4, e);
        lum += 0.4 * leafyBump(e, 0.0, 0.17) * detail(w * 0.35, pad);
        lum *= 1.0 - 0.75 * smoothstep(0.6, 1.0, e) * detail(w * 0.4, pad);
        ink.c = vec4(lum * (0.3 + 0.7 * smoothstep(0.0, 0.35, l.x)), pad < 0.009 ? VEIN : STROKE, 0.0, (l.z + sign(l.y) * 0.75 * smoothstep(0.1, 0.4, e)) / 3.14159 + 2.0);
        ink.rgb = mix(rgb * vec3(0.72, 0.9, 0.7), rgb * vec3(1.06, 1.02, 0.9), young ? 1.0 : 0.3 + 0.4 * r);
      }
    }
  } else if (kind == 4) { // garlic: folded straps, alternately left and right, up a pale false stem
    float girth = mix(0.0175, 0.011, clamp(q.y / (h * 0.5), 0.0, 1.0));
    float side0 = hash(vec2(row, 5.0)) > 0.5 ? 1.0 : -1.0;
    if (q.y > 0.0 && q.y < h * 0.5 && abs(q.x) < max(girth, pad * 0.7)) {
      float up = q.y / (h * 0.5);
      ink.c = vec4(0.8 - 0.26 * abs(q.x) / girth - 0.1 * up - 0.1 * smoothstep(0.2, 0.9, cos(q.x * 800.0)) * detail(0.004, pad), girth > pad * 1.9 ? VEIN : STROKE, 0.0, 0.5);
      ink.rgb = mix(mix(mix(own, vec3(0.95, 0.88, 0.9), 0.5), vec3(0.88, 0.95, 0.76), smoothstep(0.1, 0.42, up)), rgb, smoothstep(0.35, 0.95, up)); // the skin runs on up as sheaths, and greens
    }
    for (int i = 0; i < 8; i++) {
      float f = float(i), s_ = mod(f, 2.0) < 0.5 ? side0 : -side0, r = hash(vec2(f, row)), old = 1.0 - f / 7.0;
      vec2 from = vec2(0.0, h * (0.13 + 0.052 * f)), way = vec2(s_ * (0.17 + 0.09 * r) * (1.0 - 0.45 * (1.0 - old)), h * (0.62 - 0.55 * old * old - 0.22 * r));
      vec3 l = leafyOn(q, from, way, 0.075 + 0.05 * r);
      if (l.x < 0.0 || l.x > 1.0) continue;
      float w = max(0.015 * (1.0 - l.x * l.x) * (0.75 + 0.25 * old) + 0.001, pad * 0.62), t = l.y / w;
      if (abs(t) > 1.0) continue;
      float lit = smoothstep(-0.5, 0.5, t * s_ * sign(way.x)); // folded: one half catches the light
      ink.c = vec4((0.4 + 0.3 * mix(0.5, lit, detail(w, pad)) + 0.14 * r) * (0.7 + 0.3 * smoothstep(0.0, 0.2, l.x)), STROKE, 0.0, l.z / 3.14159 + 2.0);
      ink.rgb = mix(rgb * (0.85 + 0.3 * r), vec3(0.93, 0.83, 0.5), smoothstep(0.95 - 0.55 * old * r, 1.05, l.x + 0.25 * old));
      ink.rgb = mix(ink.rgb, vec3(0.86, 0.95, 0.74), 0.75 * smoothstep(0.16, 0.0, l.x) * smoothstep(0.24, 0.08, q.y)); // pale where it leaves the stem
    }
    float scape = smoothstep(0.35, 0.8, 4.0 * uSeason.x * uSeason.y); // early summer only
    if (scape > 0.0) {
      vec2 c = vec2(side0 * 0.05, h * 0.98 * scape), d = q - c;
      float ring = length(d), w = max(0.0075, pad * 0.75);
      bool curl = abs(ring - 0.05) < w && (d.y > 0.0 || d.x * side0 > 0.0), shaft = abs(q.x) < w && q.y > h * 0.45 && q.y < c.y;
      vec2 b = q - c - vec2(side0 * 0.012, -0.055);
      bool bud = length(b / vec2(0.034, 0.014)) < 1.0;
      if (curl || shaft || bud) { ink.c = vec4(bud ? 0.95 : 0.85, STROKE, 0.0, curl ? atan(d.y, d.x) / 3.14159 + 1.5 : bud ? 0.0 : 0.5); ink.rgb = bud ? vec3(0.93, 0.95, 0.78) : vec3(0.62, 0.84, 0.5); }
    }
  } else if (kind == 5) { // rosemary: upright woody stems, needles in close whorls, small blue flowers
    for (int i = 0; i < 11; i++) {
      float f = float(i), r = hash(vec2(f, row)), a = (f - 5.0) / 5.0, near = hash(vec2(row, f + 3.0));
      if (near < ink.front) continue;
      float top = h * (1.05 - 0.28 * a * a - 0.3 * r), k = q.y / top;
      if (k < 0.0 || k > 1.03) continue;
      float x = q.x - a * (0.045 + 0.2 * k * (1.4 - 0.4 * k)) - 0.012 * sin(k * 5.0 + r * 6.0), e = abs(x);
      float reach = 0.036 * smoothstep(0.06, 0.25, k) * min(1.0, (1.05 - k) * 5.0) * (1.05 - 0.3 * k);
      float wood = max(0.0055 * (1.2 - k), pad * 0.55);
      if (e > max(reach, wood)) continue;
      float lean = a * 0.13;
      if (e < wood && reach < pad * 1.5 || e < wood * 0.8 && k < 0.7) { ink.front = near; ink.c = vec4(0.42, STROKE, 0.0, 0.5 - lean); ink.rgb = vec3(0.74, 0.6, 0.5); continue; }
      float whorl = q.y / 0.021 - e * 26.0 + r * 9.0, p = fract(whorl), sharp = detail(0.0125, pad);
      float gap = abs(p - 0.5) * 2.0;
      if (gap > mix(1.1, 1.0 - 0.45 * e / max(reach, 0.004), sharp)) continue;
      ink.front = near;
      ink.c = vec4((0.36 + 0.26 * k + 0.2 * near) * mix(0.9, 1.15 - 0.4 * p, sharp), STROKE, 0.0, 0.5 - lean - sign(x) * 0.2);
      ink.rgb = mix(rgb * vec3(0.74, 0.98, 0.68), vec3(0.8, 0.9, 0.8), 0.55 * (1.0 - p) * sharp); // pale beneath
      float spot = floor(q.y / 0.05 + r * 7.0), at = (spot + 0.5 - r * 7.0) * 0.05;
      float bloom = length(vec2(e - 0.012, q.y - at) / vec2(0.016, 0.014));
      if (bloom < 1.0 && k > 0.45 && k < 0.95 && hash(vec2(spot, f + row)) > 0.72 && pad < 0.012) { ink.c.x = 0.95 - 0.25 * bloom; ink.rgb = vec3(0.7, 0.72, 1.0); }
    }
  } else if (kind == 6) { // beet: magenta stalks, glossy crinkled leaves with a wavy edge
    for (int i = 0; i < 10; i++) {
      float f = float(i), d = row + f * 2.4 - turn, r = hash(vec2(f, row)), c = cos(d), n = -sin(d);
      float len = h * (0.98 - 0.28 * r);
      vec3 l = leafyOn(q, vec2(c * 0.015, 0.088), vec2(c * len * 0.52, len * (0.88 - 0.24 * n)), 0.035); // all from one crown
      if (l.x < 0.0 || l.x > 1.0 || n < ink.front) continue;
      float s = (l.x - 0.4) / 0.6, e = abs(l.y);
      float stalk = max(mix(0.0125, 0.0035, smoothstep(0.0, 0.8, l.x)), pad * 0.55);
      float ruffle = 1.0 + 0.13 * sin(l.x * 38.0 + f * 2.0 + sign(l.y)) * detail(0.03, pad);
      float w = s > 0.0 ? max(0.062 * pow(leafyOval(s), 0.7) * ruffle, pad * 0.6) : 0.0;
      if (e > max(w, l.x < 0.95 ? stalk : 0.0)) continue;
      ink.front = n;
      vec3 red = own.b < 0.4 ? vec3(0.98, 0.7, 0.26) : mix(own, vec3(0.86, 0.1, 0.38), 0.55);
      if (e < stalk) { // fleshy and grooved: a pale ridge, a dark edge
        float t = l.y / stalk, thick = detail(stalk, pad), ridge = leafyBump(t, 0.25, 0.22) * thick;
        ink.c = vec4(0.72 + 0.12 * n - 0.12 * l.x + 0.22 * ridge - 0.34 * smoothstep(0.55, 1.0, abs(t)) * thick - 0.2 * smoothstep(0.1, 0.0, l.x), stalk > pad * 1.4 && l.x < 0.5 ? SKIN : STROKE, 0.0, l.z / 3.14159 + 2.0);
        ink.rgb = mix(red * (0.82 + 0.22 * r), vec3(1.0, 0.78, 0.8), 0.45 * ridge);
        continue;
      }
      float t = e / w, ph = s * 6.0 - t * 1.5, vein = smoothstep(0.62, 1.0, 0.5 + 0.5 * cos(ph * 6.2832)) * detail(0.014, pad);
      float lum = 0.33 + 0.14 * n + 0.36 * leafyBump(t, 0.5, 0.3) * (0.7 - 0.5 * cos(ph * 6.2832) * detail(0.02, pad)) + 0.1 * s;
      lum += 0.16 * vein;
      lum *= 1.0 - 0.7 * smoothstep(0.65, 1.0, t) * detail(w * 0.4, pad);
      ink.c = vec4(lum, pad < 0.009 ? VEIN : STROKE, 0.0, (l.z + sign(l.y) * 0.7) / 3.14159 + 2.0);
      ink.rgb = mix(mix(rgb, vec3(0.62, 0.42, 0.42), 0.35 * r), red, 0.75 * vein);
    }
  } else if (kind == 7) { // carrot: a bright shoulder in the soil, juicy stalks from its crown, and lacy fronds
    float crown = 0.08 + 0.035 * fract(row * 0.77), t = (crown - q.y) / 0.3; // the root, down to its tail
    if (t > 0.0 && t < 1.0) {
      float x = q.x + 0.012 * t * t * sin(row * 3.0), w = 0.036 * pow(smoothstep(-0.03, 0.12, t), 0.4) * (1.0 - 0.92 * pow(t, 1.15)), v = x / max(w, 0.001), over = outOfSoil(q, 0.032);
      if (abs(x) < max(w, pad * 0.5) && over > 0.0) {
        float seen = detail(0.008, pad), ring = smoothstep(0.62, 0.74, noise(vec2(x * 46.0 + row, q.y * 230.0))) * seen, gleam = leafyBump(v, -0.38, 0.2) * smoothstep(0.02, 0.1, t);
        float dirt = max(smoothstep(0.012, 0.0, over), 0.75 * smoothstep(0.66, 0.76, noise(q * 95.0 + row)) * smoothstep(0.05, 0.01, over));
        ink.c = vec4((0.8 + 0.12 * smoothstep(0.7, -0.6, v)) * (1.0 - 0.5 * smoothstep(0.66, 1.0, abs(v))) - 0.2 * ring + 0.18 * gleam, SKIN, 0.0, 0.0);
        ink.rgb = mix(own * mix(vec3(1.0), vec3(0.8, 0.62, 0.6), 0.7 * ring), vec3(1.0, 0.94, 0.84), 0.35 * gleam);
        ink.rgb = mix(ink.rgb, vec3(0.6, 0.66, 0.28), 0.75 * smoothstep(0.05, 0.0, t + 0.03 * v * v)); // greenish round the crown
        ink.rgb = mix(ink.rgb, vec3(0.42, 0.29, 0.26), 0.7 * dirt); ink.c.x *= 1.0 - 0.45 * dirt;
        ink.front = 0.0;
      }
    }
    for (int i = 0; i < 9; i++) {
      float f = float(i), d = row + f * 2.4 - turn, r = hash(vec2(f, row)), c = cos(d), n = -sin(d);
      float len = h * (1.02 - 0.36 * r) * (0.76 + 0.32 * fract(row * 1.7)); // uneven, so a bed is not a hedge
      vec3 l = leafyOn(q, vec2(c * 0.011, crown - 0.004), vec2(c * len * (0.26 + 0.28 * r), len * (0.84 - 0.22 * n)), 0.055);
      if (l.x < 0.0 || l.x > 1.0 || n < ink.front && l.x > 0.06) continue;
      float s = (l.x - 0.42) / 0.58, e = abs(l.y), stalk = max(mix(0.0072, 0.002, smoothstep(0.0, 0.7, l.x)), pad * 0.55);
      float w = s > 0.0 ? 0.078 * smoothstep(0.0, 0.16, s) * (1.0 - s) + 0.007 : 0.0;
      if (e > max(w, stalk)) continue;
      vec3 tone = rgb * (0.84 + 0.24 * r) * (0.88 + 0.26 * fract(row));
      if (e < stalk) {
        float g = l.y / stalk, thick = detail(stalk, pad);
        ink.front = max(n, 0.02);
        ink.c = vec4(0.72 + 0.1 * n + (0.16 * leafyBump(g, 0.25, 0.25) - 0.26 * smoothstep(0.5, 1.0, abs(g))) * thick, stalk > pad * 1.4 ? SKIN : STROKE, 0.0, l.z / 3.14159 + 2.0);
        ink.rgb = mix(mix(vec3(0.84, 0.9, 0.52), vec3(0.62, 0.82, 0.3), smoothstep(0.0, 0.16, l.x)), tone, smoothstep(0.3, 0.8, l.x));
        continue;
      }
      float t = e / w, ph = s * 7.5 - t * 1.2, p = abs(fract(ph) - 0.5) * 2.0; // side leaflets, each cut again
      float lace = 0.5 + 0.5 * cos(e * 380.0), sharp = detail(0.018, pad);
      if (p > mix(1.1, 0.8 - 0.4 * t + 0.2 * lace * detail(0.0075, pad), sharp)) continue;
      ink.front = n;
      ink.c = vec4((0.5 + 0.18 * n + 0.18 * s) * mix(0.9, 1.25 - 0.55 * p, sharp), STROKE, 0.0, (l.z + sign(l.y) * (0.75 - 0.5 * (fract(ph) - 0.5))) / 3.14159 + 2.0);
      ink.rgb = mix(tone, vec3(0.8, 0.96, 0.44), 0.3 * smoothstep(0.5, 1.0, s) * r);
    }
  } else if (kind == 13) { // kale: either curly, or lacinato with its long blistered straps
    bool purple = rgb.b > rgb.g, curly = purple || fract(row) > 0.5;
    vec3 stalk = purple ? vec3(0.8, 0.42, 0.72) : curly ? vec3(0.8, 0.9, 0.58) : vec3(0.8, 0.88, 0.74);
    stem(q, 0.0, 0.021, h * 0.72, pad, stalk * 0.92, 0.0, ink);
    vec3 tone = purple ? rgb : curly ? rgb * vec3(1.0, 1.04, 0.8) : rgb * vec3(0.74, 0.84, 1.16);
    for (int i = 0; i < 17; i++) {
      float f = float(i), d = row + f * 2.4 - turn, r = hash(vec2(f, row)), c = cos(d), n = -sin(d), young = f / 16.0;
      float len = curly ? 0.4 - 0.15 * young : 0.47 - 0.1 * young, rise = mix(curly ? -0.35 : -0.35, 0.95, young) + 0.15 * r;
      vec3 l = leafyOn(q, vec2(0.0, h * (0.24 + 0.029 * f)), vec2(c * len * (1.0 - 0.45 * young), len * (rise - 0.3 * n)), curly ? 0.05 : 0.085);
      float front = n + 0.5 * young;
      if (l.x < 0.0 || l.x > 1.0 || front < ink.front) continue;
      float s = l.x, e = abs(l.y), rib = max(mix(0.0085, 0.003, s), pad * 0.55), w;
      if (curly) w = 0.108 * (1.0 - 0.34 * young) * pow(leafyOval(clamp((s - 0.1) / 0.9, 0.0, 1.0)), 0.6) * (1.0 + 0.17 * detail(0.03, pad) * sin(s * 24.0 + f * 3.0 + sign(l.y) * 1.3) + 0.08 * detail(0.017, pad) * sin(s * 61.0 + f));
      else w = 0.052 * (1.0 - 0.3 * young) * smoothstep(0.05, 0.3, s) * sqrt(1.0 - s * s);
      w = max(w, s > 0.12 ? pad * 0.6 : 0.0);
      if (e > max(w, rib * step(s, 0.92))) continue;
      ink.front = front;
      if (e < rib && s < 0.92) { ink.c = vec4(0.84 + 0.12 * n, STROKE, 0.0, l.z / 3.14159 + 2.0); ink.rgb = mix(purple ? vec3(0.94, 0.4, 0.78) : vec3(0.88, 0.95, 0.68), tone, 0.12 + 0.45 * s); continue; }
      float t = e / max(w, 0.001), lum, swirl; bool frill = false;
      if (curly) { // the edge is ruffled tight, so it is all small lit curls
        float curls = noise(vec2(s * 26.0 + f * 7.0, l.y * 90.0)), rim = smoothstep(0.35, 0.75, t);
        frill = t > 0.45;
        lum = 0.3 + 0.1 * n + 0.12 * young + 0.14 * cos((s * 6.0 - t) * 6.28) * detail(0.025, pad) * (1.0 - rim) + rim * (0.26 + 0.36 * mix(0.5, curls, detail(0.013, pad)));
        swirl = sign(l.y) * 0.8 + rim * (curls - 0.5) * 4.5;
      } else {
        float blister = cos(s * 75.0 + 4.0 * t) * cos(e * 260.0);
        lum = 0.4 + 0.14 * n + 0.12 * young + 0.22 * blister * detail(0.012, pad) + 0.22 * leafyBump(t, 0.5, 0.3);
        lum *= 1.0 - 0.6 * smoothstep(0.65, 1.0, t) * detail(w * 0.4, pad);
        swirl = sign(l.y) * 0.9;
      }
      ink.c = vec4(lum, pad < 0.011 && !frill ? (curly ? LEAFY : VEIN) : STROKE, 0.0, (l.z + swirl) / 3.14159 + 4.0);
      ink.rgb = tone * (0.8 + 0.22 * r + 0.1 * young) * (frill ? vec3(1.12, 1.12, 0.98) : vec3(1.0)) * (purple ? vec3(1.0) : mix(vec3(1.0), vec3(1.22, 1.14, 0.8), curly ? 0.8 * young * young : 0.0)); // yellower at the heart
    }
    float size = max(vHow.x, 0.05);
    for (int i = 0; i < 3; i++) { // the leaves to pick grow on stalks from the stem
      if (vFruit[i].z <= pad * size * 0.5) continue;
      vec2 to = (vFruit[i].xy - vec2(0.0, 0.62 * vFruit[i].z)) / size, from = vec2(0.0, max(to.y - 0.12, 0.08));
      vec3 l = leafyOn(q, from, to - from, -0.05);
      float thick = max(0.009, pad * 0.6);
      if (l.x > 0.0 && l.x < 1.0 && abs(l.y) < thick) { ink.front = 2.0; ink.c = vec4(0.84 - 0.3 * smoothstep(0.4, 1.0, abs(l.y) / thick), STROKE, 0.0, l.z / 3.14159 + 2.0); ink.rgb = mix(stalk, tone, 0.25); }
    }
  } else return false;
  return true;
}

// k: position in units of the fruit's size. inside < 1 is part of the fruit. thin: one character, in the same units.
bool leafyFruit(vec2 k, int kind, float thin, float shine, vec3 green, inout float inside, inout float lum, inout vec3 rgb, inout float skin) {
  if (kind == 10 && leafyKind == 7) { // a carrot is drawn with the rest of its plant
    return true;
  } else if (kind == 10) { // beet: a round shoulder with a rough, corky crown where the stalks start
    if (leafyKind == 6) { // the root of a beet: dusky skin, and a crown of corky rings the stalks burst from
      float over = aboveSoil(k, 0.55), rough = noise(k * vec2(4.0, 7.0) + leafyRow);
      vec2 e = k / vec2(1.05, k.y > 0.0 ? 1.42 : 0.94);
      float bow = sqrt(max(1.0 - e.y * e.y, 0.03));
      inside = length(e) > 1.0 ? 9.0 : mix(length(e), abs(k.x) / bow / 1.05, smoothstep(-0.2, 0.2, k.y));
      float tap = 0.3 * exp((k.y + 0.8) * 2.4); // the thin root below, seen when it is pulled
      if (k.y < -0.75 && k.y > -2.1) inside = min(inside, abs(k.x - 0.06 * sin(k.y * 5.0 + leafyRow)) / max(tap, thin * 0.6));
      if (over < 0.0 || k.y > 1.16 + 0.5 * k.x * k.x + 0.07 * cos(k.x * 19.0 + leafyRow)) inside = 9.0;
      bool gold = own.b < 0.4;
      float ring = length((k - vec2(0.04 * sin(leafyRow), 1.3)) / vec2(1.0, 0.85)) + 0.09 * (rough - 0.5), corky = 1.0 - smoothstep(0.52, 0.74, ring + 0.2 * (noise(vec2(k.x * 7.0, leafyRow)) - 0.5));
      float line_ = 0.5 + 0.5 * cos(ring * 34.0), seen = detail(0.12, thin), scuff = smoothstep(0.62, 0.74, noise(vec2(k.x * 2.4 + leafyRow, k.y * 9.0))) * (1.0 - corky) * detail(0.16, thin);
      vec3 body = gold ? rgb * vec3(0.94, 0.84, 0.8) : mix(rgb, vec3(0.5, 0.1, 0.27), 0.5);
      float gleam = leafyBump(k.x / bow, -0.4, 0.24) * smoothstep(0.1, 0.35, over) * (1.0 - corky);
      lum = (0.66 + 0.14 * smoothstep(0.8, -0.6, k.x)) * (1.0 - 0.45 * smoothstep(0.68, 1.0, inside)) + 0.2 * gleam + 0.12 * scuff + corky * (0.08 - 0.26 * line_ * seen);
      rgb = mix(body, vec3(0.8, 0.62, 0.46), 0.5 * scuff);
      rgb = mix(rgb, mix(vec3(0.86, 0.68, 0.48), vec3(0.5, 0.3, 0.26), line_ * seen), 0.9 * corky);
      rgb = mix(rgb, vec3(1.0, 0.86, 0.86), 0.24 * gleam);
      float dirt = max(smoothstep(0.2, 0.0, over - 0.1 * noise(k * 5.0)), 0.8 * smoothstep(0.62, 0.72, noise(k * 5.5 + leafyRow)) * smoothstep(0.8, 0.2, over));
      rgb = mix(rgb, vec3(0.42, 0.3, 0.27), 0.7 * dirt); lum *= 1.0 - 0.45 * dirt;
      return true;
    }
  } else if (kind == 12) { // garlic: papery white bulb, purple streaks running up to the neck
    float over = aboveSoil(k, 0.55), wide = max(k.y < 1.15 ? sqrt(max(1.0 - k.y * k.y * 0.75, 0.0)) : 0.0, 0.33 + 0.36 * exp(-max(k.y - 1.0, 0.0) * 6.0) * step(1.0, k.y)), up = smoothstep(1.05, 1.8, k.y);
    float across = k.x / wide, lon = asin(clamp(across, -0.98, 0.98)), clove = abs(cos(lon * 2.5 + 0.5 * sin(leafyRow)));
    inside = k.y < -0.95 || k.y > 1.95 + 0.3 * cos(across * 4.0 + leafyRow) || over < 0.0 ? 9.0 : k.y < 0.0 ? length(k * vec2(1.0, 1.05)) : abs(across) * (1.0 + 0.09 * (1.0 - clove) * (1.0 - up)); // plump cloves under the skin
    float streak = smoothstep(0.5, 1.0, 0.5 + 0.5 * cos(lon * 9.0 + 0.6 + 0.5 * sin(k.y * 4.0 + leafyRow))) * detail(0.2, thin), fold = smoothstep(0.45, 0.0, clove) * (1.0 - up) * detail(0.24, thin);
    float sheen = exp(-(across + 0.36) * (across + 0.36) * 20.0) * smoothstep(1.5, 0.95, k.y), dirt = max(smoothstep(0.2, 0.0, over - 0.1 * noise(k * 5.0)), 0.7 * smoothstep(0.66, 0.76, noise(k * 5.0 + leafyRow)) * smoothstep(0.7, 0.2, over));
    lum = 0.74 + 0.16 * shine - 0.12 * streak - 0.24 * fold + 0.16 * sheen;
    rgb = mix(rgb, vec3(0.76, 0.46, 0.68), streak * 0.6 * (1.0 - 0.7 * up));
    rgb = mix(rgb * mix(vec3(1.0), vec3(0.84, 0.72, 0.78), fold), mix(rgb, vec3(0.95, 0.9, 0.86), 0.6), up);
    rgb = mix(rgb, vec3(0.42, 0.3, 0.27), 0.66 * dirt); lum *= 1.0 - 0.48 * dirt;
  } else if (kind == 13) {
    inside = 9.0;
    if (leafyKind == 5) { // rosemary: a flowering tip
      float tall = clamp((k.y + 1.3) / 2.7, 0.0, 1.0);
      float x = abs(k.x) / (0.62 * (1.08 - 0.75 * tall) * smoothstep(-1.5, -0.6, k.y) + 0.05), p = fract(k.y * 1.5 - abs(k.x) * 1.1);
      if (abs(k.y) < 1.35) inside = x + (0.9 * abs(p - 0.5) * 2.0 - 0.3) * x * detail(0.33, thin); // toothed by its needles
      float flower = smoothstep(0.8, 0.35, length(vec2(abs(k.x) - 0.2, (p - 0.5) * 0.66) / 0.3)) * smoothstep(-0.7, 0.0, k.y);
      rgb = mix(vec3(0.42, 0.74, 0.46), vec3(0.66, 0.7, 1.0), flower);
      lum = 0.42 + 0.5 * flower;
    } else { // basil and kale: a tuft of tender young leaves
      bool basil = leafyKind == 3, curly = !basil && (own.b > own.g || fract(leafyRow) > 0.5);
      float top = -9.0;
      for (int i = 0; i < 5; i++) {
        float f = float(i), a = basil ? (f < 4.0 ? f * 1.571 + 0.35 : 1.4) : (f - 2.0) * 0.5, n = basil ? (f < 4.0 ? 0.0 : 1.0) : 2.0 - abs(f - 2.0);
        vec2 way = basil ? vec2(cos(a), sin(a) * 0.72 + 0.12) * (f < 4.0 ? (mod(f, 2.0) < 0.5 ? 1.25 : 0.95) : 0.5) : vec2(sin(a) * 1.35, cos(a) * (1.9 - 0.14 * n));
        vec3 l = leafyOn(k, vec2(0.0, basil ? 0.0 : -0.95), way, basil ? 0.12 : 0.18);
        if (l.x < 0.0 || l.x > 1.0 || n < top) continue;
        float w = basil ? 0.33 * leafyOval(l.x) : curly ? 0.25 * pow(leafyOval(l.x), 0.7) * (1.0 + 0.2 * sin(l.x * 24.0 + f * 2.0)) : 0.18 * sqrt(leafyOval(l.x));
        if (!basil) w = mix(0.045, w, smoothstep(0.12, 0.5, l.x)); // each on its own slim stalk
        float t = abs(l.y) / max(w, thin * 0.6);
        if (t > 1.0) { inside = min(inside, t); continue; }
        top = n; inside = t * 0.9;
        float rib = leafyBump(t, 0.0, 0.24) * detail(w * 0.45, thin) * (1.0 - 0.6 * l.x);
        lum = 0.4 + 0.3 * leafyBump(t, 0.5, 0.25) + 0.45 * rib - 0.4 * smoothstep(0.55, 1.0, t) + 0.1 * n * (basil ? 1.0 : 0.5) - 0.25 * smoothstep(0.35, 0.0, l.x);
        bool purple = own.b > own.g;
        rgb = purple ? mix(basil ? vec3(0.66, 0.4, 0.72) : vec3(0.6, 0.32, 0.64), vec3(1.0, 0.6, 0.88), 0.7 * rib) : mix(basil ? vec3(0.62, 0.95, 0.3) : curly ? vec3(0.44, 0.76, 0.34) : vec3(0.34, 0.64, 0.56), vec3(0.9, 1.0, 0.7), 0.7 * rib);
      }
    }
  } else return false;
  return true;
}`;
