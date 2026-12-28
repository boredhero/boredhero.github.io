// Characters that fit what they draw. The scene is first drawn at one sample per character, as always. Where that
// shows an edge, the character is sampled again at 2 x 3 places, and the character whose ink lies most like the nearer
// (or clearer) thing in it is chosen: "/" up a roof, "_" along a ledge, "|" for a post. After
// https://alexharri.com/blog/ascii-rendering, but with six yes-or-no samples there are only 64 patterns, so every
// comparison is made once, when the characters are measured, and drawing just looks up the answer.
import { FILL } from "./shaders.js";

export const ACROSS = 2, DOWN = 3;
const SAMPLES = ACROSS * DOWN, PATTERNS = 1 << SAMPLES;
// Plain marks before letters: an edge should read as a line, not as a word. All are in the bundled font
export const SHAPES = "·.,'`´\"^ˆ-─_~=|/\\╱╲()<>[]{}╭╮╯╰lJL7TYVvrnucoxzPFbdpq4mwahk";

// How badly a character suits a pattern of samples. Bit x + 2y is set where the thing is, y from the bottom.
// ink: how much of each of the six places the character covers, 1 being the most any character does.
export function misfit(pattern, ink) {
  let bad = 0, inside = 0, covered = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const x = i % ACROSS, y = (i / ACROSS) | 0, on = (n) => (pattern >> n) & 1;
    if (!on(i)) { bad += 1.5 * ink[i] ** 2; continue; } // ink beside the thing blurs its edge
    const beside = !on(i ^ 1) || (y > 0 && !on(i - ACROSS)) || (y < DOWN - 1 && !on(i + ACROSS));
    bad += (beside ? 1 : 0.7) * (1 - ink[i]) ** 2; // a gap at the edge shows more than one in the middle
    inside += ink[i];
    covered++;
  }
  return bad / SAMPLES + (covered && inside < 0.25 ? 1 : 0);
}

// For each pattern, how well every character fits (0 to 255), and which fits best. inks: six numbers per character
export function fitTable(inks) {
  const most = Array.from({ length: SAMPLES }, (_, i) => Math.max(1e-6, ...inks.map((ink) => ink[i])));
  const even = inks.map((ink) => ink.map((v, i) => v / most[i]));
  const table = new Uint8Array(PATTERNS * inks.length * 4);
  for (let pattern = 0; pattern < PATTERNS; pattern++) {
    const bad = even.map((ink) => misfit(pattern, ink)), best = bad.indexOf(Math.min(...bad));
    bad.forEach((b, n) => table.set([Math.round(255 * Math.max(0, 1 - b)), best, 0, 255], (n * PATTERNS + pattern) * 4));
  }
  return table;
}

const SAMPLE = `
const int EMPTY = 0;
int material(vec4 c) { return int(c.g * 32.0 + 0.5); }
bool lettered(int m) { return m != EMPTY && m != 2 && m < 19; } // drawn as an upright character, whose choice is free
// These have a grain of their own, which is not an edge: bricks, soil, boards, petals, berries, seeds, snow, shingles
bool grained(int m) { return m > 5 && m < 16 && m != 9; }
// How bright a sample looks, whatever its hue
float shine(vec4 c, vec4 dye) { return c.r * mix(0.6, dot(dye.rgb, vec3(0.35, 0.5, 0.15)), dye.a); }`;

// Which characters hold an edge? One texel each.
export const EDGES = `#version 300 es
precision highp float;
uniform sampler2D uBase, uBaseDye, uBaseAway, uPastMark;
uniform float uKeep;
layout(location = 0) out float outEdge;
${SAMPLE}
float nearness(ivec2 i) { return exp2(-9.0 * texelFetch(uBaseAway, i, 0).r); }
ivec2 last;
bool leafy(int m) { return m == 16 || m == 17; }
int kindAt(ivec2 i) { int m = material(texelFetch(uBase, clamp(i, ivec2(0), last), 0)); return m == 17 ? 16 : m; }
// Distant foliage and clover change with every character. The edge of a leaf crosses this square once or twice
bool tangled(ivec2 i, int most) {
  int changes = 0, above[5];
  for (int y = 0; y < 5; y++) for (int x = 0, before = 0; x < 5; x++) {
    int m = kindAt(i + ivec2(x, y) - 2);
    if (x > 0 && m != before) changes++;
    if (y > 0 && m != above[x]) changes++;
    before = above[x] = m;
  }
  return changes > most;
}
void main() {
  ivec2 i = ivec2(gl_FragCoord.xy);
  last = textureSize(uBase, 0) - 1;
  vec4 c = texelFetch(uBase, i, 0);
  int m = material(c);
  float own = shine(c, texelFetch(uBaseDye, i, 0)), here = nearness(i);
  bool any_ = lettered(m), edge = false, leaf = leafy(m), foliage = leaf;
  // What was an edge a moment ago stays one until it clearly is not, so nothing flickers in and out
  bool held = uKeep > 0.0 && texelFetch(uPastMark, i, 0).a > 0.0;
  float contrast = held ? 0.16 : 0.24;
  int sides = 0; // neighbours unlike this one
  for (int axis = 0; axis < 2; axis++) {
    ivec2 step_ = axis == 0 ? ivec2(1, 0) : ivec2(0, 1);
    float bend = -2.0 * here;
    for (int side = -1; side <= 1; side += 2) {
      ivec2 n = clamp(i + side * step_, ivec2(0), last);
      vec4 d = texelFetch(uBase, n, 0);
      int by = material(d);
      any_ = any_ || lettered(by);
      foliage = foliage || leafy(by);
      float there = nearness(n);
      bool unlike = by != m && !(leaf && leafy(by)) || abs(there - here) > 0.18 * max(there, here);
      float jump = grained(m) ? 0.0 : abs(shine(d, texelFetch(uBaseDye, n, 0)) - own);
      if (unlike || jump > 0.2) sides++;
      edge = edge || unlike || jump > contrast;
      bend += there;
    }
    // Nearness changes evenly along anything flat, however steeply it is seen. A jump is an edge
    edge = edge || abs(bend) > 0.12 * here;
  }
  edge = edge && sides < (leaf ? 3 : 4); // a speck, or leaves too small to tell apart, are texture
  outEdge = edge && any_ && m != 20 && m != 5 && !(foliage && tangled(i, held ? 14 : 11)) ? 1.0 : 0.0; // eyes, stars and glints have characters of their own
}`;

// Closes the depth buffer over every character without an edge, so nothing is worked out there again.
export const MASK = `#version 300 es
precision highp float;
uniform sampler2D uEdge;
void main() { gl_FragDepth = texelFetch(uEdge, ivec2(gl_FragCoord.xy) / ivec2(${ACROSS}, ${DOWN}), 0).r; }`;

export const RESOLVE = `#version 300 es
precision highp float;
uniform sampler2D uEdge, uBase, uBaseDye, uBaseAway, uFine, uFineDye, uFineAway, uFit, uPast, uPastDye, uPastMark;
uniform float uKeep, uSun;
layout(location = 0) out vec4 outCell;
layout(location = 1) out vec4 outDye;
layout(location = 2) out float outAway;
layout(location = 3) out vec4 outMark; // the light behind the character, and which one it is (0: chosen by brightness)
${SAMPLE}
${FILL}
// Of two things as near as each other, the one that lies on top. Snow, soil and bricks mingle, and so do a leaf's veins
const int RANK[24] = int[24](0, 12, 1, 2, 10, 5, 5, 5, 11, 6, 17, 18, 16, 17, 5, 9, 14, 14, 15, 1, 19, 1, 1, 1);
// How something looks from a distance, ink and all. It stands in for what the chosen character leaves uncovered
vec3 body(int m, float level, vec4 own) {
  vec3 ink = mix(vec3(0.6), own.rgb * (0.4 + 0.6 * level), own.a) * (0.45 + 0.55 * level);
  return m == EMPTY ? vec3(0) : fill(m, level, own, uSun) + ink * 0.16 * level;
}
const float STAY = 0.25; // a new character must fit this much better than the last one
void main() {
  ivec2 i = ivec2(gl_FragCoord.xy);
  outCell = texelFetch(uBase, i, 0);
  outDye = texelFetch(uBaseDye, i, 0);
  outAway = texelFetch(uBaseAway, i, 0).r;
  outMark = vec4(0);
  if (texelFetch(uEdge, i, 0).r < 0.5) return;
  vec4 c[${SAMPLES}], dye[${SAMPLES}];
  float away[${SAMPLES}], light[${SAMPLES}];
  float near_ = 1.0, far_ = 0.0, dark = 9.0, bright = 0.0;
  int top = -1, bottom = 99;
  for (int k = 0; k < ${SAMPLES}; k++) {
    ivec2 at = i * ivec2(${ACROSS}, ${DOWN}) + ivec2(k % ${ACROSS}, k / ${ACROSS});
    c[k] = texelFetch(uFine, at, 0);
    dye[k] = texelFetch(uFineDye, at, 0);
    away[k] = texelFetch(uFineAway, at, 0).r;
    light[k] = shine(c[k], dye[k]);
    near_ = min(near_, away[k]); far_ = max(far_, away[k]);
    dark = min(dark, light[k]); bright = max(bright, light[k]);
    int kind = material(c[k]), rank = RANK[min(kind, 23)];
    if (kind == EMPTY || lettered(kind)) { top = max(top, rank); bottom = min(bottom, rank); }
  }
  bool held = uKeep > 0.0 && texelFetch(uPastMark, i, 0).a > 0.0;
  // What is the figure here? The nearer thing, or the one on top, or the brighter part
  bool deep = far_ - near_ > (held ? 0.02 : 0.03), mixed = top > bottom;
  int own = material(outCell);
  if (!deep && own != EMPTY && !lettered(own)) return; // brush strokes stay whole
  if (!deep && !mixed && (bright - dark < (held ? 0.16 : 0.24) || grained(material(c[0])))) return;
  float limit = near_ + min(0.5 * (far_ - near_), 0.06), middle = 0.5 * (bright + dark);
  int pattern = 0, m = 0, best = -1;
  float n = 0.0, level = 0.0, accent = 0.0;
  vec4 tone = vec4(0);
  vec3 behind = vec3(0);
  for (int k = 0; k < ${SAMPLES}; k++) {
    int kind = material(c[k]), rank = RANK[min(kind, 23)];
    if (deep ? away[k] <= limit : rank == 1 || (mixed ? rank == top : light[k] > middle)) {
      pattern |= 1 << k;
      n += 1.0; level += c[k].r; accent += c[k].b; tone += vec4(dye[k].rgb * dye[k].a, dye[k].a);
      if (rank > best) { best = rank; m = kind; }
    } else behind += body(kind, c[k].r, dye[k]);
  }
  if (n > ${SAMPLES}.0 - 0.5 || !lettered(m)) return;
  level /= n;
  tone = vec4(tone.rgb / max(tone.a, 0.001), tone.a / n);
  int mark = int(texelFetch(uFit, ivec2(pattern, 0), 0).g * 255.0 + 0.5);
  behind = (behind + n * fill(m, level, tone, uSun)) / ${SAMPLES}.0;
  if (uKeep > 0.0) {
    vec4 past = texelFetch(uPast, i, 0), pastDye = texelFetch(uPastDye, i, 0), pastMark = texelFetch(uPastMark, i, 0);
    int last = int(pastMark.a * 255.0 + 0.5) - 1;
    float same = material(past) == m ? uKeep : uKeep * 0.65;
    level = mix(level, past.r, same);
    tone.rgb = mix(tone.rgb, pastDye.rgb, same * step(0.01, tone.a) * step(0.01, pastDye.a));
    if (last >= 0) {
      behind = mix(behind, pastMark.rgb * pastMark.rgb, same);
      if (texelFetch(uFit, ivec2(pattern, last), 0).r + STAY > texelFetch(uFit, ivec2(pattern, mark), 0).r) mark = last;
    }
  }
  outCell = vec4(level, float(m) / 32.0, accent / n, outCell.a);
  outDye = tone;
  outMark = vec4(sqrt(behind), float(mark + 1) / 255.0);
}`;

export const SHAPE_SHADERS = [EDGES, MASK, RESOLVE];

// The textures and passes between the scene and the text. Made only while shapes are on
export class Shapes {
  constructor(renderer) {
    const { gl } = renderer, { cols, rows } = renderer;
    Object.assign(this, { renderer, textures: [], buffers: [] });
    const cell = [gl.RGBA8, gl.RGBA8, gl.R8];
    this.now = this.target(cols, rows, cell);
    this.past = this.target(cols, rows, cell);
    this.edge = this.target(cols, rows, [gl.R8]);
    this.grid = { cols: cols * ACROSS, rows: rows * DOWN, cell: [renderer.cell[0] / ACROSS, renderer.cell[1] / DOWN] };
    this.fine = this.target(this.grid.cols, this.grid.rows, [...cell, gl.DEPTH_COMPONENT24]);
    [this.edges, this.mask, this.resolved] = SHAPE_SHADERS.map((s) => renderer.program(s));
  }
  target(width, height, formats) {
    const { renderer, textures, buffers } = this, { gl } = renderer, fb = gl.createFramebuffer(), draws = [];
    buffers.push(fb);
    const made = formats.map((format) => {
      const t = renderer.texture();
      gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height);
      textures.push(t);
      return t;
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    made.forEach((t, i) => {
      const depth = formats[i] === gl.DEPTH_COMPONENT24, point = depth ? gl.DEPTH_ATTACHMENT : gl.COLOR_ATTACHMENT0 + i;
      if (!depth) draws.push(point);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, point, gl.TEXTURE_2D, t, 0);
    });
    gl.drawBuffers(draws);
    return { fb, width, height, t: made[0], dye: made[1], away: made[2] };
  }
  drop() {
    const { gl } = this.renderer;
    for (const t of [...this.textures, this.fit, this.atlas]) if (t) gl.deleteTexture(t);
    for (const fb of this.buffers) gl.deleteFramebuffer(fb);
    for (const cards of this.renderer.cards.values()) { cards.release(cards.fine); cards.fine = undefined; }
  }
  swap() { [this.now, this.past] = [this.past, this.now]; }

  // Draw the characters at this size, measure where each has its ink, and work out what suits every pattern
  measure() {
    const { renderer } = this, { gl } = renderer, [w, h] = renderer.cell, sheet = renderer.sheet([SHAPES], w, h);
    const { data } = sheet.getContext("2d").getImageData(0, 0, sheet.width, h);
    const inks = Array.from(SHAPES, (_, n) => {
      const ink = Array(SAMPLES).fill(0);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const at = Math.min(ACROSS - 1, Math.floor(((x + 0.5) / w) * ACROSS)) + ACROSS * Math.floor((1 - (y + 0.5) / h) * DOWN);
        ink[at] += data[(y * sheet.width + n * w + x) * 4] / 255;
      }
      return ink;
    });
    this.atlas = renderer.texture();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
    this.fit = renderer.texture();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, PATTERNS, inks.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, fitTable(inks));
  }

  pass({ p, at }, target, inputs) {
    const { gl } = this.renderer;
    gl.useProgram(p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb);
    gl.viewport(0, 0, target.width, target.height);
    Object.entries(inputs).forEach(([name, [unit, t]]) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(at[name], unit);
    });
  }
  // Leaves the depth buffer of the target open only at edges
  open(target) {
    const { gl } = this.renderer;
    this.pass(this.mask, target, { uEdge: [0, this.edge.t] });
    gl.drawBuffers([gl.NONE]); // the mask has no colours, and WebGL refuses to draw while any are wanted
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.ALWAYS);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]);
    gl.depthFunc(gl.LESS);
    gl.disable(gl.DEPTH_TEST);
  }

  // After the scene has been drawn into this.now: look closer at the edges. The scene's uniforms are still set
  refine(scene, cards, view, camera, uniforms, past, keep) {
    const { gl } = this.renderer, { now, grid, fine } = this;
    if (!this.fit) this.measure();
    if (!cards) { // the other scenes are drawn for one sample per character: the city's windows are smaller than that
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.edge.fb);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return;
    }
    // Units 3 and up still hold what the scene reads
    this.pass(this.edges, this.edge, { uBase: [0, now.t], uBaseDye: [1, now.dye], uBaseAway: [2, now.away], uPastMark: [5, keep ? past.mark : this.atlas] });
    gl.uniform1f(this.edges.at.uKeep, keep);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.open(fine);
    cards.refine(this, view, camera, uniforms);
    gl.useProgram(scene.p);
    cards.bind(scene, cards.fine);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fine.fb);
    gl.viewport(0, 0, grid.cols, grid.rows);
    gl.uniform2f(scene.at.uCell, ...grid.cell);
    gl.uniform1f(scene.at.uKeep, 0);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST);
  }
  // Six samples into one character. past: the last frame, or nothing to ease from
  resolve(target, past, keep, sun) {
    const { gl, cols, rows } = this.renderer, { now, fine, edge, fit, atlas } = this;
    this.pass(this.resolved, { fb: target.fb, width: cols, height: rows }, {
      uBase: [0, now.t], uBaseDye: [1, now.dye], uBaseAway: [2, now.away], uEdge: [3, edge.t],
      uFine: [4, fine.t], uFineDye: [5, fine.dye], uFineAway: [6, fine.away], uFit: [7, fit],
      uPast: [8, keep ? past.t : atlas], uPastDye: [9, keep ? past.dye : atlas], uPastMark: [10, keep ? past.mark : atlas],
    });
    gl.uniform1f(this.resolved.at.uKeep, keep);
    gl.uniform1f(this.resolved.at.uSun, sun);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
