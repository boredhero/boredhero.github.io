// Draws a scene at one sample per character, then draws the characters.
import { Cards, cardShaders } from "./cards.js";
import { drawFalling } from "./falling.js";
import { createStrokeCache } from "./strokes.js";
import { Shapes, SHAPE_SHADERS } from "./shapes.js";
import { VERTEX, TEXT, CACHED_TEXT, SHAPED_TEXT, CACHED_SHAPED_TEXT, STROKES, GLYPHS, MARKS, MARK_SIZE, sceneShader } from "./shaders.js";

const BASE = { bg: "#150c17", solidLo: "#51344d", solidHi: "#d8c5dc" };
const FONT = '"IBM Plex Mono", monospace';
const STARTUP_LIMIT = 2;
// Card artwork is fixed for the life of the scene. A month changes which
// families are present, so check this key before assembling their GLSL.
const cardKey = (scene, family) => `card:${scene.id}:${family}`;
const pause = (ms = 25) => new Promise((r) => setTimeout(r, ms));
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
    this.parallel = gl.getExtension("KHR_parallel_shader_compile");
    this.built = new Map();
    this.text = undefined;
    this.shapedText = undefined;
    this.shapes = null; // characters that fit what they draw, see shapes.js
    this.strokeCache = null;
    this.strokePass = null;
    this.cachedText = null;
    this.cachedShaped = null;
    this.strokesDisabled = false;
    this.programs = new Map();
    this.textures = {};
    this.atlasKey = "";
    this.sizeKey = "";
    this.mix = 1;
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.cards = new Map();
    this.lights = new Map();
  }

  // Compiling can take seconds the first time. compile() only starts it, and the driver carries on
  // in the background; program() needs the result, so it waits if it is not done.
  compile(fragment, vertex = VERTEX, key = vertex + fragment) {
    const gl = this.gl;
    if (!this.built.has(key)) {
      const p = gl.createProgram();
      const shaders = [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].map(([type, source]) => {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(p, shader);
        return shader;
      });
      gl.linkProgram(p);
      this.built.set(key, { p, shaders });
    }
    return this.built.get(key);
  }
  program(fragment, vertex, key) {
    const gl = this.gl, made = this.compile(fragment, vertex, key), { p, shaders } = made;
    if (made.at) return made;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error([gl.getProgramInfoLog(p), ...shaders.map((s) => gl.getShaderInfoLog(s))].join("\n"));
    }
    made.at = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const name = gl.getActiveUniform(p, i).name.replace("[0]", "");
      made.at[name] = gl.getUniformLocation(p, name);
    }
    return made;
  }
  // A burst of shader links can stall scrolling during the first page load.
  // Refill the queue as any program finishes, even if an earlier one is still busy.
  async compilePrograms(sources) {
    const { gl, parallel, built } = this;
    const limit = built.size ? sources.length : STARTUP_LIMIT;
    const pending = new Set();
    let next = 0;
    while (next < sources.length || pending.size) {
      if (gl.isContextLost() || built !== this.built) return;
      const start = next;
      while (next < sources.length && pending.size < limit) {
        pending.add(this.compile(...sources[next++]).p);
      }
      if (!parallel) {
        // Without per-program completion queries, let the GPU finish this pair
        // before submitting more. ready() already waits for the final batch.
        if (next === sources.length) return;
        await this.settled(8);
        pending.clear();
        continue;
      }
      if (next !== start && limit < sources.length) gl.flush();
      for (const p of pending) {
        if (gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR)) pending.delete(p);
      }
      if (next < sources.length) {
        if (pending.size === limit) await pause(8);
      } else if (pending.size) await pause();
    }
  }

  // Resolves once everything a scene needs has been compiled, without holding up the page
  async ready(scene) {
    const gl = this.gl, families = scene.cards?.present() || [];
    const text = this.useStrokes(scene) ? this.extras?.shapes ? [[STROKES], [CACHED_SHAPED_TEXT]] : [[STROKES], [CACHED_TEXT]] : this.extras?.shapes ? [[SHAPED_TEXT]] : [[TEXT]];
    if (this.extras?.shapes) text.push(...SHAPE_SHADERS.map((s) => [s]));
    const sources = [...text, [sceneShader(scene.body)], ...(scene.shaders || []).map((s) => [s]), ...(scene.falling ? [scene.falling.shaders] : [])];
    const needed = ([fragment, vertex = VERTEX]) => !this.built.get(vertex + fragment)?.at;
    const fresh = sources.filter(needed);
    for (const family of families) {
      const key = cardKey(scene, family);
      if (!this.built.get(key)?.at) fresh.push([...cardShaders(scene, family), key]);
    }
    const contacts = scene.cards?.contacts?.shaders;
    if (contacts && needed(contacts)) fresh.push(contacts);
    if (!fresh.length) return;
    const built = this.built;
    await this.compilePrograms(fresh);
    if (gl.isContextLost() || built !== this.built) return;
    await this.settled();
    if (gl.isContextLost()) return;
    for (const s of fresh) {
      if (![STROKES, CACHED_TEXT, CACHED_SHAPED_TEXT].includes(s[0])) this.program(...s);
    }
    if (this.useStrokes(scene)) this.prepareStrokes();
    if (families.length) { this.cardsOf(scene).warm(families); await this.settled(); }
  }
  // Waits for the graphics card to catch up. Asking it anything else directly would freeze the page until it had.
  async settled(interval) {
    const gl = this.gl, sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    while (!gl.isContextLost() && gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED) await pause(interval);
    gl.deleteSync(sync);
  }

  cardProgram(scene, family) {
    const key = cardKey(scene, family);
    const program = this.built.get(key);
    return program?.at ? program : this.program(...cardShaders(scene, family), key);
  }

  sceneProgram(scene) {
    if (!this.programs.has(scene.id)) this.programs.set(scene.id, this.program(sceneShader(scene.body)));
    return this.programs.get(scene.id);
  }

  useStrokes(scene) {
    return scene.strokes && this.rich && !this.strokesDisabled;
  }

  prepareStrokes() {
    try {
      this.strokePass ||= this.program(STROKES);
      if (this.extras?.shapes) this.cachedShaped ||= this.program(CACHED_SHAPED_TEXT);
      else this.cachedText ||= this.program(CACHED_TEXT);
    } catch (error) {
      // A driver can reject the optional integer outputs or samplers.
      this.strokesDisabled = true;
      console.warn("Using direct stroke rendering", error);
    }
  }

  texture() {
    const gl = this.gl;
    const t = gl.createTexture();
    if (!t) return null;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  // Characters are rasterised at the exact cell size, so they stay sharp.
  sheet(rows, w, h) {
    const sheet = document.createElement("canvas");
    sheet.width = w * rows[0].length;
    sheet.height = h * rows.length;
    const ctx = sheet.getContext("2d");
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, sheet.width, sheet.height);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `600 ${Math.round(h * 0.94)}px ${FONT}`;
    rows.forEach((row, y) => [...row].forEach((glyph, x) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x * w, y * h, w, h);
      ctx.clip();
      ctx.fillText(glyph, (x + 0.5) * w, (y + 0.54) * h, w);
      ctx.restore();
    }));
    return sheet;
  }
  buildAtlas() {
    const gl = this.gl, sheet = this.sheet(GLYPHS, ...this.cell);
    if (this.textures.atlas) gl.deleteTexture(this.textures.atlas);
    this.textures.atlas = this.texture();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
  }

  buildMarks(rows = MARKS, n = MARK_SIZE) { // characters to draw at any size and angle
    const gl = this.gl, sheet = document.createElement("canvas"), ctx = sheet.getContext("2d");
    sheet.width = n * [...rows[0]].length;
    sheet.height = n * rows.length;
    ctx.fillRect(0, 0, sheet.width, sheet.height);
    Object.assign(ctx, { fillStyle: "#fff", textAlign: "center", textBaseline: "middle", font: `600 ${Math.round(n * 0.84)}px ${FONT}` });
    rows.forEach((row, y) => [...row].forEach((glyph, x) => ctx.fillText(glyph, (x + 0.5) * n, (y + 0.53) * n)));
    const marks = this.texture();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 2); // further, and neighbours run together
    gl.generateMipmap(gl.TEXTURE_2D);
    return marks;
  }

  target(shaped) {
    const gl = this.gl;
    const t = this.texture();
    const levels = Math.floor(Math.log2(Math.max(this.cols, this.rows))) + 1;
    gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, this.cols, this.rows);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    const dye = this.texture();
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, this.cols, this.rows);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, dye, 0);
    const away = this.texture();
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, this.cols, this.rows);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT2, gl.TEXTURE_2D, away, 0);
    const draws = [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2];
    let mark;
    if (shaped) {
      mark = this.texture();
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, this.cols, this.rows);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT3, gl.TEXTURE_2D, mark, 0);
      draws.push(gl.COLOR_ATTACHMENT3);
    }
    gl.drawBuffers(draws);
    return { t, fb, dye, away, mark };
  }

  resize(level, open = false) {
    const gl = this.gl;
    this.rich = level.rich;
    this.extras = level.extras ?? {};
    const box = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, level.maxDpr);
    const small = box.width < 700;
    const css = small ? level.smallCell : level.cell;
    this.dpr = dpr;
    // Ultra rounds down to fit more characters at native resolution (4 × 8 at 150%, 6 × 11 at 200%).
    this.cell = level.name === "ultra"
      ? [Math.floor(css[0] * dpr), Math.floor(css[1] * dpr)]
      : [Math.max(5, Math.round(css[0] * dpr)), Math.max(9, Math.round(css[1] * dpr))];
    const width = Math.max(1, Math.round(box.width * dpr));
    const height = Math.max(1, Math.round(box.height * dpr));
    const shaped = Boolean(this.extras.shapes && this.scene && (this.shapes || this.shapesBuilt()));
    const sizeKey = [width, height, ...this.cell, open, shaped].join();
    if (sizeKey === this.sizeKey) return;
    this.sizeKey = sizeKey;
    this.fresh = true;
    this.canvas.width = width;
    this.canvas.height = height;
    this.cellKey = this.cell.join();
    const cols = Math.ceil(width / this.cell[0]), rows = Math.ceil(height / this.cell[1]);
    if (cols !== this.cols || rows !== this.rows) {
      this.strokeCache?.drop();
      this.strokeCache = null;
    }
    this.cols = cols;
    this.rows = rows;
    for (const key of ["now", "before", "past"]) {
      const old = this.textures[key];
      if (old) { gl.deleteTexture(old.t); gl.deleteTexture(old.dye); gl.deleteTexture(old.away); if (old.mark) gl.deleteTexture(old.mark); gl.deleteFramebuffer(old.fb); }
      this.textures[key] = this.target(shaped);
    }
    this.shapes?.drop();
    this.shapes = shaped ? new Shapes(this) : null;
    this.mix = 1;
    this.open = open;
    this.frame();
  }

  // Choosing Ultra during play starts the extra shaders. Until they are ready, characters go by brightness alone.
  shapesBuilt() {
    const { gl, parallel } = this;
    const needed = [...SHAPE_SHADERS, ...(this.useStrokes(this.scene) ? [STROKES, CACHED_SHAPED_TEXT] : [SHAPED_TEXT])].map((s) => this.compile(s));
    return needed.every((made) => made.at || !parallel || gl.getProgramParameter(made.p, parallel.COMPLETION_STATUS_KHR));
  }

  // Where the scene sits on the canvas, and how large.
  frame() {
    const { width, height } = this.canvas, { open } = this;
    // Wide screens keep the subject right of the text; tall ones put it above.
    const wide = width / height > 1.15;
    const across = open ? this.scene?.tall ?? 0.95 : 0.7; // smaller sees further to each side
    this.scale = wide ? height * 0.5 : Math.min(width * across, height * 0.5);
    this.center = wide ? [width * 0.63, height * 0.5] : open ? [width * 0.5, height * 0.56] : [width * 0.38, height * 0.73]; // open: no text to make room for
  }

  toScene(x, y) {
    return [(x * this.dpr - this.center[0]) / this.scale, (this.canvas.height - y * this.dpr - this.center[1]) / this.scale];
  }

  show(scene, instant, prepared) {
    this.fresh = true; // no earlier frame of this scene to ease from
    this.sceneProgram(scene); // compile before committing to the switch
    this.cardsOf(scene);
    this.relight(scene, prepared);
    if (this.scene && !instant) {
      [this.textures.now, this.textures.before] = [this.textures.before, this.textures.now];
      this.from = this.palette;
      this.mix = 0;
    }
    this.scene = scene;
    this.frame();
    this.palette = paletteOf(scene);
    if (instant || !this.from) this.from = this.palette;
  }

  setUniforms({ at }, values) {
    for (const [name, value] of Object.entries(values)) if (at[name]) this.gl[`uniform${value.length}f`](at[name], ...value);
  }
  cardsOf(scene) {
    if (!scene.cards) return undefined;
    if (!this.cards.has(scene.id)) this.cards.set(scene.id, new Cards(this, scene));
    return this.cards.get(scene.id);
  }
  // Check the bake when showing a scene or date. Frames only bind it.
  relight(scene, prepared) {
    if (scene.light) this.lights.set(scene.id, scene.light(this, prepared, this.lights.get(scene.id)));
  }
  // Card parts near a point on the page, nearest first. With done, answers later without stalling.
  under(x, y, reach, done) {
    const cards = this.cardsOf(this.scene), at = [x * this.dpr, this.canvas.height - y * this.dpr, reach * this.dpr];
    if (!cards) return [];
    return done ? cards.ask(...at, done) : cards.under(...at);
  }

  // A quality change can enable strokes without switching scenes.
  strokesForFrame() {
    if (!this.useStrokes(this.scene)) {
      this.strokeCache?.drop();
      this.strokeCache = null;
      return null;
    }
    // Fades can take strokes from either scene, so use the original text pass.
    if (this.mix < 1) return null;
    if (!this.strokeCache) {
      this.prepareStrokes();
      if (this.strokesDisabled) return null;
      this.strokeCache = createStrokeCache(this);
      if (!this.strokeCache) this.strokesDisabled = true;
    }
    return this.strokeCache;
  }

  // Both passes use the same cell geometry and animation clock.
  useCells(program, state) {
    const { gl } = this, { p, at } = program;
    gl.useProgram(p);
    gl.uniform1i(at.uNow, 0);
    gl.uniform2f(at.uCell, ...this.cell);
    gl.uniform1f(at.uTime, state.time);
    gl.uniform1f(at.uDream, state.dream ?? 2);
    gl.uniform1f(at.uPx, this.dpr);
    gl.uniform1f(at.uBlown, state.blown);
  }

  draw(state, level) {
    const gl = this.gl;
    // The initial resize happens during font loading. Rasterize only when ready to draw.
    if (this.atlasKey !== this.cellKey) {
      this.buildAtlas();
      this.atlasKey = this.cellKey;
    }
    this.textures.marks ||= this.buildMarks();
    const scene = this.sceneProgram(this.scene);
    state = { ...state, extras: this.extras, halfWidth: Math.max(this.center[0], this.canvas.width - this.center[0]) / this.scale };
    [this.textures.now, this.textures.past] = [this.textures.past, this.textures.now];
    const { now, past, atlas } = this.textures, { shapes } = this;
    shapes?.swap();
    const base = shapes ? shapes.now : now, basePast = shapes ? shapes.past : past; // with shapes, the scene is a first look
    const view = this.scene.camera?.(state);
    const cards = this.cardsOf(this.scene);
    const extra = this.scene.uniforms?.(state, view) || {};
    state.blown = extra.uBlown?.[0] ?? 0;
    cards?.draw(state, view, extra);
    gl.useProgram(scene.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, base.fb);
    gl.viewport(0, 0, this.cols, this.rows);
    gl.uniform2f(scene.at.uCell, ...this.cell);
    gl.uniform2f(scene.at.uCenter, ...this.center);
    gl.uniform1f(scene.at.uScale, this.scale);
    gl.uniform1f(scene.at.uTime, state.time);
    gl.uniform1f(scene.at.uScroll, state.scroll);
    if (view) {
      gl.uniform3f(scene.at.uEye, ...view.eye);
      gl.uniform3f(scene.at.uTarget, ...view.target);
    }
    gl.uniform4f(scene.at.uSky, ...state.sky);
    gl.uniform3fv(scene.at.uRipples, state.ripples);
    // WebGL can clear an unwritten texture even when the shader skips the read.
    // The atlas is already initialized and is never attached to the scene framebuffer.
    const keep = this.fresh || !state.step ? 0 : Math.exp(-state.step * 13) * (1 - (extra.uAir?.[3] ?? 0)); // lightning is sudden
    gl.activeTexture(gl.TEXTURE6);
    gl.bindTexture(gl.TEXTURE_2D, keep ? basePast.t : atlas);
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, keep ? basePast.dye : atlas);
    gl.uniform1i(scene.at.uPast, 6);
    gl.uniform1i(scene.at.uPastDye, 7);
    gl.uniform1f(scene.at.uKeep, keep);
    this.fresh = false;
    this.setUniforms(scene, extra);
    cards?.bind(scene);
    this.lights.get(this.scene.id)?.bind(scene);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    const sun = (state.sky[1] + 0.3 * (state.sky[0] + state.sky[2])) * (1 - 0.45 * (extra.uAir?.[0] ?? 0));
    if (shapes) {
      shapes.refine(scene, cards, state, view, extra, past, keep);
      shapes.resolve(now, past, keep, sun);
    }

    const strokes = this.strokesForFrame();
    const text = shapes ? (strokes ? this.cachedShaped : (this.shapedText ||= this.program(SHAPED_TEXT)))
      : strokes ? (this.cachedText ||= this.program(CACHED_TEXT)) : (this.text ||= this.program(TEXT));
    // Only a transition needs the old scene. Otherwise reuse the frame we just drew.
    const before = this.mix < 1 ? this.textures.before : now;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, before.t);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, atlas);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, now.dye);
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, before.dye);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, now.t);
    gl.generateMipmap(gl.TEXTURE_2D);
    if (strokes) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, strokes.fb);
      gl.viewport(0, 0, strokes.width, strokes.height);
      this.useCells(this.strokePass, state);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    this.useCells(text, state);
    strokes?.bind(text.at);
    if (shapes) {
      [["uMark", 3, now.mark], ["uMarkBefore", 6, before.mark], ["uShapes", 7, shapes.atlas]].forEach(([name, unit, t]) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.uniform1i(text.at[name], unit);
      });
    }
    gl.uniform1i(text.at.uBefore, 1);
    gl.uniform1f(text.at.uMix, this.mix);
    gl.uniform1i(text.at.uAtlas, 2);
    gl.activeTexture(gl.TEXTURE13);
    gl.bindTexture(gl.TEXTURE_2D, this.textures.marks);
    gl.uniform1i(text.at.uMarks, 13);
    gl.uniform1i(text.at.uDye, 4);
    gl.uniform1i(text.at.uDyeBefore, 5);
    gl.uniform1f(text.at.uMist, this.scene.mist * (1 + 1.6 * state.sky[0] + 0.6 * state.sky[1]));
    gl.uniform1f(text.at.uSun, sun);
    const horizon = view ? view.horizon : this.scene.horizon;
    gl.uniform1f(text.at.uHorizon, (this.center[1] + horizon * this.scale) / this.canvas.height);
    gl.uniform1i(text.at.uRich, level.rich ? 1 : 0);
    const names = { bg: "uBg", solidLo: "uSolidLo", solidHi: "uSolidHi", flowLo: "uFlowLo", flowHi: "uFlowHi", accent: "uAccent" };
    for (const [key, name] of Object.entries(names)) {
      gl.uniform3f(text.at[name], ...mixColor(this.from[key], this.palette[key], this.mix));
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (this.scene.falling) drawFalling(this, state, view, level);
  }
}
