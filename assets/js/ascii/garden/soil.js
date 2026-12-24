// Project nearby stems and low fruit onto a small patch of soil. Each instance
// reads its current size and pick time from the same GPU table as the plant art.
import { GROWTH, PICK_AT } from "./draw/cards.js";
import { PLANTS } from "./plan.js";

const SIZE = 512;
export const SPAN = 12.8; // metres across, 2.5 cm per texel
const lowFruit = new Set(["pumpkin", "whitepumpkin", "melon", "watermelon", "squash", "zucchini"]);

export function footprints(plants) {
  const rows = [];
  plants.forEach(({ name, slots }, id) => {
    rows.push(id, -1); // one stem
    if (lowFruit.has(name)) slots.forEach((_, slot) => rows.push(id, slot));
  });
  return new Float32Array(rows);
}

const vertex = `#version 300 es
precision highp float;
precision highp sampler2D;
layout(location = 0) in vec2 aPlant;
uniform sampler2D uCards;
uniform vec2 uOrigin;
uniform float uNow, uRegrow;
out vec2 vLocal;
flat out float vStrength;
${GROWTH}

void main() {
  int id = int(aPlant.x), slot = int(aPlant.y);
  vec4 body = texelFetch(uCards, ivec2(0, id), 0);
  vec4 how = texelFetch(uCards, ivec2(4, id), 0);
  vec2 centre = body.xy - uOrigin;
  gl_Position = vec4(2, 2, 0, 1); // clip dormant and distant plants
  if (how.x <= 0.0 || max(abs(centre.x), abs(centre.y)) > 7.0) return;

  float mode = texelFetch(uCards, ivec2(3, id), 0).w;
  int index = max(slot, 0);
  float since = uNow - texelFetch(uCards, ivec2(${PICK_AT} + index / 4, id), 0)[index % 4];
  vec2 side = vec2(1, 0), radius;
  if (slot < 0) {
    float size = how.x;
    if (mode > 2.5) size *= seedling(since / 0.5, since / uRegrow);
    radius = vec2(min(0.29, 0.055 + body.w * 0.20) * size);
    vStrength = 0.77;
  } else {
    float ripe = how.w * clamp(since / uRegrow, 0.0, 1.0);
    if (ripe <= 0.02) return;
    vec4 fruit = texelFetch(uCards, ivec2(5 + slot, id), 0);
    float r = fruit.w * fruitScale(ripe, mode > 1.5);
    if (fruit.y * how.x - r > 0.045) return;
    // Fruit turns with the card. Project its position onto the same horizontal axis.
    side = vec2(centre.y, -centre.x) / max(length(centre), 0.01);
    centre += side * (dot(fruit.xz, side) * how.x);
    bool watermelon = texelFetch(uCards, ivec2(2, id), 0).w == 83.0;
    radius = r * vec2(watermelon ? 1.70 : 1.37, 0.85) + vec2(0.065, 0.06);
    vStrength = 0.96;
  }
  vLocal = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vec2 d = vLocal * radius;
  vec2 p = centre + side * d.x + vec2(-side.y, side.x) * d.y;
  gl_Position = vec4(p * (2.0 / ${SPAN}), 0, 1);
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 vLocal;
flat in float vStrength;
out float shade;
void main() {
  float k = max(0.0, 1.0 - dot(vLocal, vLocal));
  shade = vStrength * k * k;
}`;

export class SoilContacts {
  static shaders = [fragment, vertex];

  constructor(renderer, cards) {
    const { gl } = renderer;
    this.renderer = renderer;
    this.regrow = cards.regrow;
    this.program = renderer.program(fragment, vertex);
    const rows = footprints(PLANTS);
    this.count = rows.length / 2;
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, rows, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(0, 1);
    gl.bindVertexArray(renderer.vao);

    this.texture = renderer.texture();
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, SIZE, SIZE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    this.fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texture, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  draw([x, , z], revision) {
    // Turning, walking bob and wind leave the footprints in place. Refresh
    // quickly for new seedlings, then once a second for gradual regrowth.
    const now = performance.now() / 1000;
    if (this.revision !== revision) this.settle = now + 1.5;
    else if (this.x === x && this.z === z && now < this.refresh) return;
    this.x = x;
    this.z = z;
    this.revision = revision;
    this.refresh = now + (now < this.settle ? 0.05 : 1);

    const { gl, vao } = this.renderer, { p, at } = this.program;
    gl.useProgram(p);
    gl.uniform1i(at.uCards, 3); // still bound by Cards.begin()
    gl.uniform2f(at.uOrigin, x, z);
    gl.uniform1f(at.uNow, now);
    gl.uniform1f(at.uRegrow, this.regrow);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.viewport(0, 0, SIZE, SIZE);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindVertexArray(this.vao);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.MAX); // overlapping footprints take the strongest, avoiding black patches
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count);
    gl.blendEquation(gl.FUNC_ADD);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(vao);
  }

  bind(at) {
    const { gl } = this.renderer;
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.uniform1i(at.uContactMap, 4);
  }
}
