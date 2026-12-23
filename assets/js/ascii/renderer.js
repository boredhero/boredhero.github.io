// Draws a scene at one sample per character, then draws the characters.
import { VERTEX, TEXT, GLYPHS, sceneShader } from "./shaders.js";

const BASE = { bg: "#150c17", solidLo: "#51344d", solidHi: "#d8c5dc" };
const FONT = '"IBM Plex Mono", monospace';
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const mixColor = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const paletteOf = (scene) =>
  Object.fromEntries(Object.entries({ ...BASE, ...scene.colors }).map(([k, v]) => [k, rgb(v)]));

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.start();
  }

  start() {
    const gl = this.canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
    if (!gl) throw new Error("WebGL2 is not available");
    this.gl = gl;
    this.programs = new Map();
    this.textures = {};
    this.atlasKey = "";
    this.sizeKey = "";
    this.text = this.program(TEXT);
    this.mix = 1;
    gl.bindVertexArray(gl.createVertexArray());
  }

  program(fragment) {
    const gl = this.gl;
    const p = gl.createProgram();
    const shaders = [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]].map(([type, source]) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(p, shader);
      return shader;
    });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error([gl.getProgramInfoLog(p), ...shaders.map((s) => gl.getShaderInfoLog(s))].join("\n"));
    }
    const at = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const name = gl.getActiveUniform(p, i).name.replace("[0]", "");
      at[name] = gl.getUniformLocation(p, name);
    }
    return { p, at };
  }

  sceneProgram(scene) {
    if (!this.programs.has(scene.id)) this.programs.set(scene.id, this.program(sceneShader(scene.body)));
    return this.programs.get(scene.id);
  }

  texture() {
    const gl = this.gl;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  // Characters are rasterised at the exact cell size, so they stay sharp.
  buildAtlas() {
    const gl = this.gl;
    const [w, h] = this.cell;
    const sheet = document.createElement("canvas");
    sheet.width = w * GLYPHS[0].length;
    sheet.height = h * GLYPHS.length;
    const ctx = sheet.getContext("2d");
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, sheet.width, sheet.height);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `600 ${Math.round(h * 0.94)}px ${FONT}`;
    GLYPHS.forEach((row, y) => [...row].forEach((glyph, x) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x * w, y * h, w, h);
      ctx.clip();
      ctx.fillText(glyph, (x + 0.5) * w, (y + 0.54) * h);
      ctx.restore();
    }));
    if (this.textures.atlas) gl.deleteTexture(this.textures.atlas);
    this.textures.atlas = this.texture();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
  }

  target() {
    const gl = this.gl;
    const t = this.texture();
    const levels = Math.floor(Math.log2(Math.max(this.cols, this.rows))) + 1;
    gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, this.cols, this.rows);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, fb };
  }

  resize(level) {
    const gl = this.gl;
    const box = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, level.maxDpr);
    const small = box.width < 700;
    const css = small ? level.smallCell : level.cell;
    this.dpr = dpr;
    this.cell = [Math.round(css[0] * dpr), Math.round(css[1] * dpr)];
    const width = Math.max(1, Math.round(box.width * dpr));
    const height = Math.max(1, Math.round(box.height * dpr));
    const sizeKey = [width, height, ...this.cell].join();
    if (sizeKey === this.sizeKey) return;
    this.sizeKey = sizeKey;
    this.canvas.width = width;
    this.canvas.height = height;
    if (this.atlasKey !== this.cell.join()) {
      this.atlasKey = this.cell.join();
      this.buildAtlas();
    }
    this.cols = Math.ceil(width / this.cell[0]);
    this.rows = Math.ceil(height / this.cell[1]);
    for (const key of ["now", "before"]) {
      const old = this.textures[key];
      if (old) { gl.deleteTexture(old.t); gl.deleteFramebuffer(old.fb); }
      this.textures[key] = this.target();
    }
    this.mix = 1;
    // Wide screens keep the subject right of the text; tall ones put it above.
    const wide = width / height > 1.15;
    this.scale = wide ? height * 0.5 : Math.min(width * 0.7, height * 0.5);
    this.center = wide ? [width * 0.63, height * 0.5] : [width * 0.38, height * 0.73];
  }

  toScene(x, y) {
    return [(x * this.dpr - this.center[0]) / this.scale, (this.canvas.height - y * this.dpr - this.center[1]) / this.scale];
  }

  show(scene, instant) {
    this.sceneProgram(scene); // compile before committing to the switch
    if (this.scene && !instant) {
      [this.textures.now, this.textures.before] = [this.textures.before, this.textures.now];
      this.from = this.palette;
      this.mix = 0;
    }
    this.scene = scene;
    this.palette = paletteOf(scene);
    if (instant || !this.from) this.from = this.palette;
  }

  draw(state, level) {
    const gl = this.gl;
    const scene = this.sceneProgram(this.scene);
    const { now, before, atlas } = this.textures;
    gl.useProgram(scene.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, now.fb);
    gl.viewport(0, 0, this.cols, this.rows);
    gl.uniform2f(scene.at.uCell, ...this.cell);
    gl.uniform2f(scene.at.uCenter, ...this.center);
    gl.uniform1f(scene.at.uScale, this.scale);
    gl.uniform1f(scene.at.uTime, state.time);
    gl.uniform1f(scene.at.uScroll, state.scroll);
    gl.uniform2f(scene.at.uPointer, ...state.pointer);
    gl.uniform1f(scene.at.uPointerOn, state.pointerOn);
    const view = this.scene.camera?.(state);
    if (view) {
      gl.uniform3f(scene.at.uEye, ...view.eye);
      gl.uniform3f(scene.at.uTarget, ...view.target);
    }
    gl.uniform4f(scene.at.uSky, ...state.sky);
    gl.uniform3fv(scene.at.uRipples, state.ripples);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    const text = this.text;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, before.t);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, atlas);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, now.t);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(text.p);
    gl.uniform1i(text.at.uNow, 0);
    gl.uniform1i(text.at.uBefore, 1);
    gl.uniform1i(text.at.uAtlas, 2);
    gl.uniform2f(text.at.uCell, ...this.cell);
    gl.uniform1f(text.at.uPx, this.dpr);
    gl.uniform1f(text.at.uMix, this.mix);
    gl.uniform1f(text.at.uTime, state.time);
    gl.uniform1f(text.at.uMist, this.scene.mist * (1 + 1.6 * state.sky[0] + 0.6 * state.sky[1]));
    const horizon = view ? view.horizon : this.scene.horizon;
    gl.uniform1f(text.at.uHorizon, (this.center[1] + horizon * this.scale) / this.canvas.height);
    gl.uniform1i(text.at.uRich, level.rich ? 1 : 0);
    const names = { bg: "uBg", solidLo: "uSolidLo", solidHi: "uSolidHi", flowLo: "uFlowLo", flowHi: "uFlowHi", accent: "uAccent" };
    for (const [key, name] of Object.entries(names)) {
      gl.uniform3f(text.at[name], ...mixColor(this.from[key], this.palette[key], this.mix));
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
