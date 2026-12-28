// Things that stand in a scene, drawn as flat cards facing the viewer: one instance each,
// sorted by a depth buffer, at one pixel per character. The scene pass then reads the result
// and compares depths, so cards and the scene's own shapes hide each other correctly.
//
// A scene provides `cards`:
//   data: { array, width, height }   floats, one row per card, kept on the GPU
//   art.vertex                 GLSL defining void place(int id, vec2 corner, out vec3 world, out vec2 q)
//   art.fragment(family)       GLSL defining bool draw(vec2 q, float pad, out vec4 ink, out vec4 color, out int part)
//   color.a: optional material data for the scene. Picking uses outWho independently.
//   families, family(id)             one big program takes seconds to compile, so each family of cards
//                                    has its own: the art is compiled with FAMILY defined as its number
//   present(): the families in use now
//   update(view): returns { ids, dirty }  cards to draw, nearest first, and rows that changed
//   inReach(id): whether a visible card is close enough to interact with
//   reachAt(eye): the same test, frozen at the time of a tap
//   contacts (optional): projects footprints from the same card table onto nearby soil
//   shadows (optional): uses the same art to draw depth maps alongside the visible cards
import { MATERIALS, NOISE } from "./shaders.js";

const NEAR = 0.3; // metres
const head = `#version 300 es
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
const vertex = (scene) => `${head}
uniform vec4 uShadowBounds; // origin and size on the ground, zero for the ordinary camera
layout(location = 0) in float aId;
out vec2 vQ;
flat out int vId;
#define SHARED flat out
${scene.cards.art.vertex}
void main() {
  vId = int(aId + 0.5);
  vec3 world;
  place(vId, vec2(gl_VertexID & 1, gl_VertexID >> 1), world, vQ);
  if (uShadowBounds.z > 0.0) {
    // Look along parallel sun rays. Height determines depth (six metres down to zero).
    vec2 floorAt = world.xz - world.y * (uEye.xz / uEye.y);
    vec2 uv = (floorAt - uShadowBounds.xy) / uShadowBounds.zw;
    gl_Position = vec4(uv * 2.0 - 1.0, 1.0 - world.y / 3.0, 1.0);
    return;
  }
  vec3 f = normalize(uTarget - uEye), r = normalize(cross(vec3(0, 1, 0), f)), v = world - uEye;
  float deep = dot(v, f);
  vec2 p = vec2(dot(v, r), dot(v, cross(f, r))) * uFocal;
  gl_Position = vec4((p * uScale + uCenter * deep) / (uCell * uGrid) * 2.0 - deep, deep - ${(2 * NEAR).toFixed(2)}, deep);
}`;
const fragment = (scene, family) => `${head}
#define FAMILY ${family}
in vec2 vQ;
flat in int vId;
#define SHARED flat in
layout(location = 0) out vec4 outInk;
layout(location = 1) out vec4 outDye;
layout(location = 2) out vec4 outWho;
${scene.cards.art.fragment(family)}
void main() {
  float deep = 1.0 / gl_FragCoord.w;
  vec4 ink; int part;
  if (!draw(vQ, 0.5 * uCell.y / uScale / uFocal * deep, ink, outDye, part)) discard;
  outInk = vec4(ink.x * 0.5, ink.y / 32.0, ink.z, fract(ink.w));
  outWho = vec4(float(vId & 255), float(vId >> 8), float(part), 255.0) / 255.0;
}`;
export const cardShaders = (scene, family) => [fragment(scene, family), vertex(scene)];
// For the scene pass: the distance along ray rd to the card in this character, or a very large number.
export const CARDS_IN_SCENE = `
uniform highp sampler2D uCardInk, uCardDye, uCardDepth;
float cardAt(vec3 rd, vec3 forward) {
  float d = texelFetch(uCardDepth, ivec2(gl_FragCoord.xy), 0).r;
  return d >= 1.0 ? 1e6 : ${NEAR.toFixed(2)} / (1.0 - d) / dot(rd, forward);
}
vec4 cardInk() { vec4 c = texelFetch(uCardInk, ivec2(gl_FragCoord.xy), 0); return vec4(c.r * 2.0, floor(c.g * 32.0 + 0.5), c.b, c.a); }
vec4 cardColor() { return texelFetch(uCardDye, ivec2(gl_FragCoord.xy), 0); }`;

export class Cards {
  constructor(renderer, scene) {
    const { gl } = renderer;
    this.renderer = renderer;
    this.scene = scene;
    this.picks = [];
    if (scene.cards.shadows) this.shadows = new scene.cards.shadows(renderer, scene.cards);
    if (scene.cards.contacts) this.contacts = new scene.cards.contacts(renderer, scene.cards);
    this.programs = []; // by family
    this.batches = Array.from({ length: scene.cards.families }, () => []);
    const { data } = scene.cards;
    this.table = renderer.texture();
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, data.width, data.height);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, data.width, data.height, gl.RGBA, gl.FLOAT, data.array);
    this.ids = new Float32Array(data.height + 1); // includes the cat, who has no plant row
    this.vao = gl.createVertexArray();
    this.buffer = gl.createBuffer();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.ids.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribDivisor(0, 1);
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

  useFamily(family) {
    const { gl } = this.renderer;
    const program = this.programs[family] ||= this.renderer.cardProgram(this.scene, family);
    gl.useProgram(program.p);
    // begin() binds the plant table here. Unit 0 can hold our own depth attachment.
    gl.uniform1i(program.at.uCards, 3);
    return program;
  }
  // Draws one of each family, unseen: drivers finish compiling a program on its first use
  warm(families) {
    const { gl } = this.renderer;
    this.resize();
    this.begin();
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array([0]));
    gl.vertexAttribPointer(0, 1, gl.FLOAT, false, 0, 0);
    for (const family of families) {
      this.useFamily(family);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
    }
    this.end();
  }
  begin() {
    const { gl, cols, rows } = this.renderer;
    // Let go of last frame's results before drawing into them again
    for (let i = 8; i < 11; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); }
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.table);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.out.fb);
    gl.viewport(0, 0, cols, rows);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }
  end() {
    const { gl, vao } = this.renderer;
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(vao);
  }

  draw(view, camera, uniforms) {
    const { gl } = this.renderer, { data, update } = this.scene.cards;
    this.resize();
    // A ready pick can affect this draw even if the timer has not run yet.
    if (this.picks?.length) this.drain();
    this.eye = camera.eye;
    const { ids, dirty, shadowRevision } = update(view);
    this.begin();
    if (dirty.length === data.height) {
      // A calendar change updates the whole table, including any pending picks.
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, data.width, data.height, gl.RGBA, gl.FLOAT, data.array);
    } else {
      for (const row of dirty) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, data.width, 1, gl.RGBA, gl.FLOAT, data.array, row * data.width * 4);
    }
    this.drawBatches(ids, view, camera, uniforms);
    this.shadows?.draw(view, uniforms, shadowRevision, (casters, sun) => this.drawBatches(casters, view, sun, uniforms));
    this.end();
    this.contacts?.draw(camera.eye, shadowRevision);
    this.answer();
  }

  drawBatches(ids, view, camera, uniforms) {
    const { renderer, batches } = this, { gl } = renderer, { family, focal } = this.scene.cards;
    const { bounds, density } = camera;
    for (const batch of batches) batch.length = 0;
    for (const id of ids) batches[family(id)].push(id);
    let first = 0;
    for (const batch of batches) { this.ids.set(batch, first); first += batch.length; }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.ids, 0, ids.length);
    first = 0;
    batches.forEach((batch, number) => {
      if (!batch.length) return;
      const program = this.useFamily(number), { at } = program;
      if (bounds) {
        gl.uniform4f(at.uShadowBounds, ...bounds);
        gl.uniform2f(at.uCell, 1, 1);
        gl.uniform1f(at.uScale, density);
        gl.uniform1f(at.uFocal, 1);
      } else {
        gl.uniform4f(at.uShadowBounds, 0, 0, 0, 0);
        gl.uniform2f(at.uCell, ...renderer.cell);
        gl.uniform2f(at.uCenter, ...renderer.center);
        gl.uniform2f(at.uGrid, renderer.cols, renderer.rows);
        gl.uniform1f(at.uScale, renderer.scale);
        gl.uniform1f(at.uFocal, focal);
        gl.uniform3f(at.uTarget, ...camera.target);
      }
      gl.uniform1f(at.uTime, view.time);
      gl.uniform1f(at.uNow, performance.now() / 1000);
      gl.uniform3f(at.uEye, ...camera.eye);
      renderer.setUniforms(program, uniforms);
      gl.vertexAttribPointer(0, 1, gl.FLOAT, false, 0, first * 4);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, batch.length);
      first += batch.length;
    });
  }

  bind({ at }) {
    const { gl } = this.renderer, [ink, dye, , depth] = this.out.textures;
    this.shadows?.bind(at, depth);
    this.contacts?.bind(at);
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
  sort({ x, y, reach, left, low, w, h, cell = this.renderer.cell, inReach = this.scene.cards.inReach }, pixels) {
    const found = new Map();
    for (let i = 0; i < w * h; i++) {
      if (!pixels[i * 4 + 3]) continue;
      const id = pixels[i * 4] + pixels[i * 4 + 1] * 256;
      if (!inReach(id)) continue;
      const away = Math.hypot((left + (i % w) + 0.5) * cell[0] - x, (low + Math.floor(i / w) + 0.5) * cell[1] - y);
      const part = pixels[i * 4 + 2], key = id * 256 + part;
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
  // Enqueue a copy of this frame's IDs. The result stays valid even if the
  // player walks or the drawing buffer changes size before the fence signals.
  beginRead(area, done) {
    const { gl } = this.renderer;
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, area.w * area.h * 4, gl.STREAM_READ);
    this.read(area, null, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    return { buffer, sync, area, done };
  }
  finishRead({ buffer, sync, area, done }) {
    const { gl } = this.renderer;
    if (gl.isContextLost()) return true;
    const status = sync ? gl.clientWaitSync(sync, 0, 0) : gl.WAIT_FAILED;
    if (status === gl.TIMEOUT_EXPIRED) return false;
    let pixels;
    if (status !== gl.WAIT_FAILED) {
      pixels = new Uint8Array(area.w * area.h * 4);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, pixels);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    }
    gl.deleteBuffer(buffer);
    gl.deleteSync(sync);
    if (pixels) done(this.sort(area, pixels));
    return true;
  }
  // Clicks must keep their order. Check between frames so feedback doesn't
  // have to wait for another draw, including when the animation is paused.
  pick(x, y, reach, done) {
    const area = this.area(x, y, reach);
    if (!this.out || !this.eye || area.w < 1 || area.h < 1) return;
    area.cell = this.renderer.cell.slice();
    area.inReach = this.scene.cards.reachAt(this.eye);
    this.picks.push(this.beginRead(area, done));
    if (this.picks.length === 1) this.timer = setTimeout(() => this.drain(), 0);
  }
  drain() {
    clearTimeout(this.timer);
    while (this.picks.length && this.finishRead(this.picks[0])) this.picks.shift();
    if (this.picks.length) this.timer = setTimeout(() => this.drain(), 1);
  }
  cancelPicks() {
    clearTimeout(this.timer);
    const { gl } = this.renderer;
    for (const { buffer, sync } of this.picks) {
      gl.deleteBuffer(buffer);
      gl.deleteSync(sync);
    }
    this.picks.length = 0;
  }
  // Only the latest hover matters. Service it during normal drawing.
  ask(x, y, reach, done) { this.question = { area: this.area(x, y, reach), done }; }
  answer() {
    if (this.pending && !this.finishRead(this.pending)) return;
    this.pending = undefined;
    const q = this.question;
    this.question = undefined;
    if (q && q.area.w > 0 && q.area.h > 0) this.pending = this.beginRead(q.area, q.done);
  }
}
