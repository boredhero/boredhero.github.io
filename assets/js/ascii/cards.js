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
//   close (optional): draw selected cards of one family as multiple parts.
//     The vertex shader gets vertices 4..7, one instance per part, same aId.
//   forD3D11() (optional): a layout with smaller programs for the same artwork
//   present(): the families in use now
//   update(view): returns { ids, dirty }  cards to draw, nearest first, and rows that changed
//   bend (optional update result): encode motion in the fractional part of each instance ID
//   inReach(id): whether a visible card is close enough to interact with
//   wildlife (optional): separate non-pickable families, with their own vertex and fragment strings.
//     update(view, camera, uniforms) fills poses (vec4s for uPoses) and count once per frame, including for reflections.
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
const vertex = (scene, visitor) => `${head}
uniform float uFlip; // 1 for the reflection, upside down below the ground
uniform vec4 uShadowBounds; // origin and size on the ground, zero for the ordinary camera
layout(location = 0) in float aId;
out vec2 vQ;
flat out int vId;
#define SHARED flat out
${visitor?.vertex ?? scene.cards.art.vertex}
void main() {
  vId = ${visitor ? "gl_InstanceID" : "int(aId + 0.5)"};
  vec3 world;
  place(vId, vec2(gl_VertexID & 1, (gl_VertexID >> 1) & 1), world, vQ);
  if (uFlip > 0.5) world.y = -world.y;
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
// ANGLE on D3D11 compiles the first output alone at link time. Picking can skip most shading.
const fragment = (scene, family, visitor, shape) => `${head}
#define FAMILY ${family}
in vec2 vQ;
flat in int vId;
#define SHARED flat in
layout(location = 0) out vec4 outWho;
layout(location = 1) out vec4 outDye;
layout(location = 2) out vec4 outInk;
${visitor?.fragment ?? scene.cards.art.fragment(family, shape)}
void main() {
  float deep = 1.0 / gl_FragCoord.w;
  vec4 ink; int part;
  if (!draw(vQ, 0.5 * uCell.y / uScale / uFocal * deep, ink, outDye, part)) discard;
  outInk = vec4(ink.x * 0.5, ink.y / 32.0, ink.z, fract(ink.w));
  outWho = ${visitor ? "vec4(0)" : "vec4(float(vId & 255), float(vId >> 8), float(part), 255.0) / 255.0"};
}`;
export function cardShaders(scene, family) {
  const { wildlife, families } = scene.cards;
  const visitor = wildlife?.[family - families];
  const source = scene.cards.programs?.[family];
  return [fragment(scene, source?.family ?? family, visitor, source?.shape), vertex(scene, visitor)];
}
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

  resize() { this.out = this.target(this.out, this.renderer); }
  target(old, { cols, rows }) {
    const { renderer } = this, { gl } = renderer;
    if (old?.cols === cols && old.rows === rows) return old;
    this.release(old);
    const make = (format) => { const t = renderer.texture(); gl.texStorage2D(gl.TEXTURE_2D, 1, format, cols, rows); return t; };
    const textures = [gl.RGBA8, gl.RGBA8, gl.RGBA8, gl.DEPTH_COMPONENT24].map(make);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    const color = [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2];
    [...color, gl.DEPTH_ATTACHMENT].forEach((point, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, point, gl.TEXTURE_2D, textures[i], 0));
    gl.drawBuffers(color);
    return { cols, rows, textures, fb };
  }
  release(target) {
    const { gl } = this.renderer;
    if (target) { target.textures.forEach((t) => gl.deleteTexture(t)); gl.deleteFramebuffer(target.fb); }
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
  begin({ fb, cols, rows } = this.out) {
    const { gl } = this.renderer;
    // Let go of last frame's results before drawing into them again
    for (let i = 8; i < 11; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); }
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.table);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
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
    const { ids, dirty, shadowRevision, bend } = update(view);
    this.bend = bend;
    this.scene.cards.wildlife?.forEach(visitor => visitor.update(view, camera, uniforms));
    this.begin();
    if (dirty.length === data.height) {
      // A calendar change updates the whole table, including any pending picks.
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, data.width, data.height, gl.RGBA, gl.FLOAT, data.array);
    } else {
      for (const row of dirty) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, data.width, 1, gl.RGBA, gl.FLOAT, data.array, row * data.width * 4);
    }
    this.drawBatches(ids, view, camera, uniforms);
    this.reflect(ids, view, camera, uniforms);
    this.shadows?.draw(view, uniforms, shadowRevision, (casters, sun) => this.drawBatches(casters, view, sun, uniforms));
    this.end();
    this.contacts?.draw(camera.eye, shadowRevision);
    this.answer();
  }

  // What puddles show: the same cards upside down below the ground, at half the detail. Only on Ultra, in the wet
  reflect(ids, view, camera, uniforms) {
    if (!view.extras?.mirror || !(uniforms.uAir?.[1] > 0.02)) { // the same limit as for puddles
      this.release(this.mirror);
      this.mirror = undefined;
      return;
    }
    const { cols, rows, cell } = this.renderer;
    const grid = { cols: Math.ceil(cols / 2), rows: Math.ceil(rows / 2), cell: cell.map((v) => v * 2) };
    this.mirror = this.target(this.mirror, grid);
    this.begin(this.mirror);
    this.drawBatches(ids, view, { ...camera, flip: 1 }, uniforms, grid);
  }

  drawBatches(ids, view, camera, uniforms, grid = this.renderer) {
    const { renderer, batches } = this, { gl } = renderer, { family, focal } = this.scene.cards;
    const { bounds, density } = camera;
    for (const batch of batches) batch.length = 0;
    // Store detailed plants once at the front of the same ID buffer.
    // Shadow maps always keep the camera-independent single cards.
    const close = this.scene.cards.close, detailedFamily = bounds ? -1 : close?.family;
    const groups = this.groups ??= close?.parts.map(() => []) ?? [];
    for (const group of groups) group.length = 0;
    for (const id of ids) {
      const group = family(id);
      const detail = group === detailedFamily ? close.group(id) : -1;
      if (detail >= 0) groups[detail].push(id);
      else batches[group].push(id);
    }
    let nearby = 0;
    for (const group of groups) { this.ids.set(group, nearby); nearby += group.length; }
    let first = nearby;
    for (const batch of batches) { this.ids.set(batch, first); first += batch.length; }
    if (!bounds) this.bend?.(this.ids, ids.length);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.ids, 0, ids.length);
    first = nearby;
    const draw = (number, count, poses) => {
      const detailed = nearby && number === detailedFamily;
      if (!count && !detailed) return;
      const program = this.useFamily(number), { at } = program;
      if (bounds) {
        gl.uniform4f(at.uShadowBounds, ...bounds);
        gl.uniform2f(at.uCell, 1, 1);
        gl.uniform1f(at.uScale, density);
        gl.uniform1f(at.uFocal, 1);
      } else {
        gl.uniform4f(at.uShadowBounds, 0, 0, 0, 0);
        gl.uniform2f(at.uCell, ...grid.cell);
        gl.uniform2f(at.uCenter, ...renderer.center);
        gl.uniform2f(at.uGrid, grid.cols, grid.rows);
        gl.uniform1f(at.uScale, renderer.scale);
        gl.uniform1f(at.uFocal, focal);
        gl.uniform3f(at.uTarget, ...camera.target);
      }
      gl.uniform1f(at.uFlip, camera.flip ?? 0);
      gl.uniform1f(at.uTime, view.time);
      gl.uniform1f(at.uNow, performance.now() / 1000);
      gl.uniform3f(at.uEye, ...camera.eye);
      renderer.setUniforms(program, uniforms);
      if (count) {
        if (poses) gl.uniform4fv(at.uPoses, poses);
        else gl.vertexAttribPointer(0, 1, gl.FLOAT, false, 0, first * 4);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
        first += count;
      }
      if (detailed) {
        let offset = 0;
        for (let i = 0; i < groups.length; i++) {
          if (!groups[i].length) continue;
          gl.vertexAttribPointer(0, 1, gl.FLOAT, false, 0, offset * 4);
          gl.vertexAttribDivisor(0, close.parts[i]);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 4, 4, groups[i].length * close.parts[i]);
          offset += groups[i].length;
        }
        gl.vertexAttribDivisor(0, 1);
      }
    };
    batches.forEach((batch, number) => draw(number, batch.length));
    // Visitors share the card targets, never the plant IDs or the cached sun maps.
    if (!bounds) this.scene.cards.wildlife?.forEach(({ count, poses }, i) => draw(batches.length + i, count, poses));
  }

  bind({ at }) {
    const { gl } = this.renderer, [, dye, ink, depth] = this.out.textures;
    if (at.uMirrorInk) {
      // Without puddles the shader never looks, but its samplers still need something bound
      const [, mirrorDye, mirrorInk, mirrorDepth] = (this.mirror ?? this.out).textures;
      [["uMirrorInk", mirrorInk], ["uMirrorDye", mirrorDye], ["uMirrorDepth", mirrorDepth]].forEach(([name, t], i) => {
        gl.activeTexture(gl.TEXTURE0 + i); // the text pass takes these back afterwards
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.uniform1i(at[name], i);
      });
      gl.uniform2f(at.uMirrorCell, ...this.renderer.cell.map((v) => v * 2));
    }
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
  sort({ x, y, reach, left, low, w, h }, pixels) {
    const { cell } = this.renderer, { inReach } = this.scene.cards, found = new Map();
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
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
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
