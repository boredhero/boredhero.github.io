// Things that stand in a scene, drawn as flat cards facing the viewer: one instance each,
// sorted by a depth buffer, at one pixel per character. The scene pass then reads the result
// and compares depths, so cards and the scene's own shapes hide each other correctly.
//
// A scene provides `cards`:
//   data: { array, width, height }   floats, one row per card, kept on the GPU
//   art: GLSL defining  void place(int id, vec2 corner, out vec3 world, out vec2 q)   (vertex)
//        and            bool draw(vec2 q, float pad, out vec4 ink, out vec3 rgb, out int part)
//   update(view): returns { ids, dirty }  cards to draw, nearest first, and rows that changed
import { MATERIALS, NOISE } from "./shaders.js";

const NEAR = 0.3; // metres
const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
${MATERIALS}
${NOISE}
uniform sampler2D uCards;
uniform vec2 uCell, uCenter, uGrid;
uniform vec3 uEye, uTarget;
uniform float uScale, uTime, uNow, uFocal;
`;
const vertex = (scene) => `${HEAD}
in float aId;
out vec2 vQ;
flat out int vId;
#define SHARED flat out
#define VERTEX_STAGE
${scene.cards.art}
void main() {
  vId = int(aId + 0.5);
  vec3 world;
  place(vId, vec2(gl_VertexID & 1, gl_VertexID >> 1), world, vQ);
  vec3 f = normalize(uTarget - uEye), r = normalize(cross(vec3(0, 1, 0), f)), v = world - uEye;
  float deep = dot(v, f);
  vec2 p = vec2(dot(v, r), dot(v, cross(f, r))) * uFocal;
  gl_Position = vec4((p * uScale + uCenter * deep) / (uCell * uGrid) * 2.0 - deep, deep - ${(2 * NEAR).toFixed(2)}, deep);
}`;
const fragment = (scene) => `${HEAD}
in vec2 vQ;
flat in int vId;
#define SHARED flat in
layout(location = 0) out vec4 outInk;
layout(location = 1) out vec4 outDye;
layout(location = 2) out vec4 outWho;
${scene.cards.art}
void main() {
  float deep = 1.0 / gl_FragCoord.w;
  if (deep < 0.65 && hash(gl_FragCoord.xy) > smoothstep(0.35, 0.65, deep)) discard; // dissolve as you brush past
  vec4 ink; vec3 rgb; int part;
  if (!draw(vQ, 0.5 * uCell.y / uScale / uFocal * deep, ink, rgb, part)) discard;
  outInk = vec4(ink.x * 0.5, ink.y / 32.0, ink.z, fract(ink.w));
  outDye = vec4(rgb, 1.0);
  outWho = vec4(float(vId & 255), float(vId >> 8), float(part), 255.0) / 255.0;
}`;
// For the scene pass: the distance along ray rd to the card in this character, or a very large number.
export const CARDS_IN_SCENE = `
uniform highp sampler2D uCardInk, uCardDye, uCardDepth;
float cardAt(vec3 rd, vec3 forward) {
  float d = texelFetch(uCardDepth, ivec2(gl_FragCoord.xy), 0).r;
  return d >= 1.0 ? 1e6 : ${NEAR.toFixed(2)} / (1.0 - d) / dot(rd, forward);
}
vec4 cardInk() { vec4 c = texelFetch(uCardInk, ivec2(gl_FragCoord.xy), 0); return vec4(c.r * 2.0, floor(c.g * 32.0 + 0.5), c.b, c.a); }
vec3 cardColor() { return texelFetch(uCardDye, ivec2(gl_FragCoord.xy), 0).rgb; }`;

export class Cards {
  constructor(renderer, scene) {
    const { gl } = renderer;
    this.renderer = renderer;
    this.scene = scene;
    this.program = renderer.program(fragment(scene), vertex(scene));
    const { data } = scene.cards;
    this.table = renderer.texture();
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, data.width, data.height);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, data.width, data.height, gl.RGBA, gl.FLOAT, data.array);
    this.ids = new Float32Array(data.height);
    this.vao = gl.createVertexArray();
    this.buffer = gl.createBuffer();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.ids.byteLength, gl.DYNAMIC_DRAW);
    const at = gl.getAttribLocation(this.program.p, "aId");
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 1, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(at, 1);
    gl.bindVertexArray(renderer.vao);
  }

  resize() {
    const { renderer } = this, { gl, cols, rows } = renderer;
    if (this.out?.cols === cols && this.out.rows === rows) return;
    if (this.out) { this.out.textures.forEach((t) => gl.deleteTexture(t)); gl.deleteFramebuffer(this.out.fb); }
    const make = (format) => { const t = renderer.texture(); gl.texStorage2D(gl.TEXTURE_2D, 1, format, cols, rows); return t; };
    const textures = [gl.RGBA8, gl.RGBA8, gl.RGBA8, gl.DEPTH_COMPONENT24].map(make);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    const color = [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2];
    [...color, gl.DEPTH_ATTACHMENT].forEach((point, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, point, gl.TEXTURE_2D, textures[i], 0));
    gl.drawBuffers(color);
    this.out = { cols, rows, textures, fb };
  }

  draw(view, camera, uniforms) {
    const { renderer, program } = this, { gl } = renderer, { at } = program;
    this.resize();
    const { ids, dirty } = this.scene.cards.update(view);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.table);
    const { array, width } = this.scene.cards.data;
    for (const row of dirty) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, width, 1, gl.RGBA, gl.FLOAT, array, row * width * 4);
    // Let go of last frame's results before drawing into them again
    for (let i = 8; i < 11; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); }
    gl.useProgram(program.p);
    gl.uniform1i(at.uCards, 3);
    gl.uniform2f(at.uCell, ...renderer.cell);
    gl.uniform2f(at.uCenter, ...renderer.center);
    gl.uniform2f(at.uGrid, renderer.cols, renderer.rows);
    gl.uniform1f(at.uScale, renderer.scale);
    gl.uniform1f(at.uTime, view.time);
    gl.uniform1f(at.uNow, performance.now() / 1000);
    gl.uniform1f(at.uFocal, this.scene.cards.focal);
    gl.uniform3f(at.uEye, ...camera.eye);
    gl.uniform3f(at.uTarget, ...camera.target);
    renderer.setUniforms(program, uniforms);
    this.ids.set(ids);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.ids, 0, ids.length);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.out.fb);
    gl.viewport(0, 0, renderer.cols, renderer.rows);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, ids.length);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(renderer.vao);
    this.answer();
  }

  bind({ at }) {
    const { gl } = this.renderer, [ink, dye, , depth] = this.out.textures;
    [["uCardInk", ink], ["uCardDye", dye], ["uCardDepth", depth]].forEach(([name, t], i) => {
      gl.activeTexture(gl.TEXTURE8 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(at[name], 8 + i);
    });
  }

  // ---- What is under the pointer, read straight from what was drawn ----
  area(x, y, reach) { // canvas pixels from the bottom left
    const { cell, cols, rows } = this.renderer;
    const left = Math.max(0, Math.floor((x - reach) / cell[0])), low = Math.max(0, Math.floor((y - reach) / cell[1]));
    return { x, y, reach, left, low, w: Math.min(cols, Math.ceil((x + reach) / cell[0])) - left, h: Math.min(rows, Math.ceil((y + reach) / cell[1])) - low };
  }
  // Every card part in the area, nearest to the pointer first
  sort({ x, y, reach, left, low, w, h }, pixels) {
    const { cell } = this.renderer, found = new Map();
    for (let i = 0; i < w * h; i++) {
      if (!pixels[i * 4 + 3]) continue;
      const away = Math.hypot((left + (i % w) + 0.5) * cell[0] - x, (low + Math.floor(i / w) + 0.5) * cell[1] - y);
      const id = pixels[i * 4] + pixels[i * 4 + 1] * 256, part = pixels[i * 4 + 2], key = id * 256 + part;
      if (away <= reach + cell[1] && !(found.get(key)?.away <= away)) found.set(key, { id, part, away });
    }
    return [...found.values()].sort((a, b) => a.away - b.away);
  }
  read(a, target, offset) {
    const { gl } = this.renderer;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.out.fb);
    gl.readBuffer(gl.COLOR_ATTACHMENT2);
    gl.readPixels(a.left, a.low, a.w, a.h, gl.RGBA, gl.UNSIGNED_BYTE, target ?? offset);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
  }
  under(x, y, reach) { // right now; waits for the GPU, so only for clicks
    const a = this.area(x, y, reach);
    if (!this.out || a.w < 1 || a.h < 1) return [];
    const pixels = new Uint8Array(a.w * a.h * 4);
    this.read(a, pixels);
    return this.sort(a, pixels);
  }
  ask(x, y, reach, done) { this.question = { area: this.area(x, y, reach), done }; } // later, without waiting: for hovering
  answer() {
    const { gl } = this.renderer;
    if (this.pending) {
      const { sync, buffer, area, done } = this.pending;
      if (gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED) return;
      const pixels = new Uint8Array(area.w * area.h * 4);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, pixels);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      gl.deleteBuffer(buffer);
      gl.deleteSync(sync);
      this.pending = undefined;
      done(this.sort(area, pixels));
    }
    const q = this.question;
    this.question = undefined;
    if (!q || q.area.w < 1 || q.area.h < 1) return;
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, q.area.w * q.area.h * 4, gl.STREAM_READ);
    this.read(q.area, null, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    this.pending = { ...q, buffer, sync: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) };
    gl.flush();
  }
}
