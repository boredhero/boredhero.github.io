// Draws a scene at one sample per character, then draws the characters.
import { Cards, cardShaders } from "./cards.js";
import { usesD3D11 } from "./d3d11.js";
import { drawFalling } from "./falling.js";
import { createStrokeCache } from "./strokes.js";
import { VERTEX, TEXT, CACHED_TEXT, STROKES, GLYPHS, MARKS, MARK_SIZE, sceneShader } from "./shaders.js";

// How much of the garden is in view while playing, in degrees along the screen's longer side
export const VIEW = { min: 60, max: 110, step: 5 };
const halfTan = (degrees) => Math.tan((degrees * Math.PI) / 360);
// The least uncomfortable view to start with. Accessibility guidelines suggest 90 for a monitor: far from what the eye
// expects of a screen, narrower or wider, can cause motion sickness. Browsers don't tell how large or how far off a
// screen is, but a very wide monitor does fill more of what you see, so it shows more. A phone on its side does not.
export function usualView(width, height) {
  const beyond = height < 500 ? 1 : width / height / 2.1; // the browser's own bars make any window a little wider than its screen
  const degrees = beyond > 1 ? (Math.atan(beyond) * 360) / Math.PI : 90;
  return Math.min(VIEW.max, Math.round(degrees / VIEW.step) * VIEW.step);
}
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
    this.degrees = 90;
    this.start();
  }

  start() {
    const gl = this.canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
    if (!gl) throw new Error("WebGL2 is not available");
    this.gl = gl;
    this.d3d11 = undefined;
    this.parallel = gl.getExtension("KHR_parallel_shader_compile");
    this.built = new Map();
    this.text = undefined;
    this.strokeCache = null;
    this.strokePass = null;
    this.cachedText = null;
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
    made.at = Object.create(null);
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const name = gl.getActiveUniform(p, i).name.replace("[0]", "");
      made.at[name] = gl.getUniformLocation(p, name);
    }
    return made;
  }
  // A burst of shader links can stall scrolling during the first page load.
  // Refill the queue as any program finishes, even if an earlier one is still busy.
  async compilePrograms(sources, benchmark) {
    const { gl, parallel, built } = this;
    const limit = built.size ? sources.length : STARTUP_LIMIT;
    const pending = new Set();
    let next = 0;
    while (next < sources.length || pending.size) {
      if (gl.isContextLost() || built !== this.built) return;
      const start = next;
      while (next < sources.length && pending.size < limit) {
        const source = sources[next++], sentAt = benchmark && performance.now();
        const { p } = this.compile(...source);
        pending.add(p);
        benchmark?.submitted(p, source[2], sentAt);
      }
      if (!parallel) {
        // Without per-program completion queries, let the GPU finish this pair
        // before submitting more. ready() already waits for the final batch.
        if (next === sources.length) return;
        await this.settled(8);
        benchmark?.batchSettled();
        pending.clear();
        continue;
      }
      if (next !== start && limit < sources.length) gl.flush();
      for (const p of pending) {
        if (gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR)) {
          pending.delete(p);
          benchmark?.completed(p);
        }
      }
      if (next < sources.length) {
        if (pending.size === limit) await pause(8);
      } else if (pending.size) await pause();
    }
  }

  // Resolves once everything a scene needs has been compiled, without holding up the page
  async ready(scene, benchmark) {
    // The warmed Cards instance keeps this layout for later frames and months.
    const d3d11 = scene.cards?.forD3D11 && usesD3D11(this);
    if (d3d11) {
      scene = this.cards.get(scene.id)?.scene ?? { ...scene, cards: scene.cards.forD3D11() };
    }
    const gl = this.gl, families = scene.cards?.present() || [];
    scene.cards?.wildlife?.forEach((_, i) => families.push(scene.cards.families + i)); // or the first one to appear holds up a frame
    const text = this.useStrokes(scene) ? [[STROKES], [CACHED_TEXT]] : [[TEXT]];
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
    benchmark?.linking(gl, !!this.parallel, text.length);
    await this.compilePrograms(fresh, benchmark);
    if (gl.isContextLost() || built !== this.built) return;
    await this.settled();
    if (gl.isContextLost() || built !== this.built) return;
    benchmark?.linked();
    for (const s of fresh) {
      if (s[0] !== STROKES && s[0] !== CACHED_TEXT) this.program(...s);
    }
    if (this.useStrokes(scene)) this.prepareStrokes();
    if (families.length) {
      benchmark?.warming();
      const cards = this.cardsOf(scene);
      if (d3d11) {
        // D3D11 can still compile on first draw. Finish one family before
        // submitting another, including when the benchmark is off.
        for (const family of families) {
          benchmark?.warmingFamily(family, scene.cards.programs?.[family]);
          cards.warm([family]);
          benchmark?.warmupSubmitted();
          const complete = await this.settled(4);
          if (gl.isContextLost()) return benchmark?.lost();
          if (built !== this.built) return;
          if (!complete) throw new Error("Card warmup fence failed");
          benchmark?.warmedFamily();
        }
      } else {
        cards.warm(families);
        await this.settled();
      }
      benchmark?.warmed();
    }
  }
  // Waits for the graphics card to catch up. Asking it anything else directly would freeze the page until it had.
  async settled(interval) {
    const gl = this.gl, sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) return false;
    gl.flush();
    let status;
    while (!gl.isContextLost() && (status = gl.clientWaitSync(sync, 0, 0)) === gl.TIMEOUT_EXPIRED) await pause(interval);
    gl.deleteSync(sync);
    return status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED;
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
      this.cachedText ||= this.program(CACHED_TEXT);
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
      ctx.fillText(glyph, (x + 0.5) * w, (y + 0.54) * h, w);
      ctx.restore();
    }));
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

  target() {
    const gl = this.gl;
    const t = this.texture();
    const levels = Math.floor(Math.log2(Math.max(this.cols, this.rows))) + 1;
    gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, this.cols, this.rows);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT2, gl.TEXTURE_2D, t, 0);
    const dye = this.texture();
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, this.cols, this.rows);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, dye, 0);
    const away = this.texture();
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, this.cols, this.rows);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, away, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]);
    return { t, fb, dye, away };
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
    const sizeKey = [width, height, ...this.cell, open].join();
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
      if (old) { gl.deleteTexture(old.t); gl.deleteTexture(old.dye); gl.deleteTexture(old.away); gl.deleteFramebuffer(old.fb); }
      this.textures[key] = this.target();
    }
    this.mix = 1;
    this.open = open;
    this.frame();
  }

  // Where the scene sits on the canvas, and how large.
  frame() {
    const { width, height } = this.canvas, { open } = this;
    // Wide screens keep the subject right of the text; tall ones put it above.
    const wide = width / height > 1.15;
    const across = open ? 0.95 : 0.7;
    this.scale = wide ? height * 0.5 : Math.min(width * across, height * 0.5);
    const walking = open && this.scene?.play; // what you walk toward belongs in the middle, or moving feels lopsided
    if (walking) this.scale = Math.max(width, height) / 2 / walking.focal / halfTan(this.degrees);
    this.center = wide ? [width * (walking ? 0.5 : 0.63), height * 0.5] : open ? [width * 0.5, height * 0.56] : [width * 0.38, height * 0.73]; // open: no text to make room for
  }

  look(degrees) {
    this.degrees = degrees;
    this.frame();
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
    // Most of a frame's values are shared across many card programs.
    // Skip inactive uniforms before reading them. Avoid temporary entry
    // pairs, computed method names and argument spreading on every upload.
    const gl = this.gl;
    for (const name in values) {
      const location = at[name];
      if (!location || !Object.prototype.hasOwnProperty.call(values, name)) continue;
      const v = values[name];
      switch (v.length) {
        case 1: gl.uniform1f(location, v[0]); break;
        case 2: gl.uniform2f(location, v[0], v[1]); break;
        case 3: gl.uniform3f(location, v[0], v[1], v[2]); break;
        case 4: gl.uniform4f(location, v[0], v[1], v[2], v[3]); break;
        default: gl.uniform4fv(location, v); // arrays of vec4
      }
    }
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
    const { now, past, atlas } = this.textures;
    const view = this.scene.camera?.(state);
    const cards = this.cardsOf(this.scene);
    const extra = this.scene.uniforms?.(state, view) || {};
    state.blown = extra.uBlown?.[0] ?? 0;
    cards?.draw(state, view, extra);
    gl.useProgram(scene.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, now.fb);
    gl.viewport(0, 0, this.cols, this.rows);
    gl.uniform2f(scene.at.uCell, ...this.cell);
    gl.uniform2f(scene.at.uCenter, ...this.center);
    gl.uniform1f(scene.at.uScale, this.scale);
    gl.uniform1f(scene.at.uTime, state.time);
    gl.uniform1f(scene.at.uScroll, state.scroll);
    const last = this.fresh ? view : this.lastView ?? view;
    this.lastView = view;
    gl.uniform1f(scene.at.uFollow, view ? this.scene.play?.focal ?? 0 : 0);
    if (view) {
      gl.uniform3f(scene.at.uPastEye, ...last.eye);
      gl.uniform3f(scene.at.uPastTarget, ...last.target);
      gl.uniform3f(scene.at.uEye, ...view.eye);
      gl.uniform3f(scene.at.uTarget, ...view.target);
    }
    gl.uniform4f(scene.at.uSky, ...state.sky);
    gl.uniform3fv(scene.at.uRipples, state.ripples);
    // WebGL can clear an unwritten texture even when the shader skips the read.
    // The atlas is already initialized and is never attached to the scene framebuffer.
    const keep = this.fresh || !state.step ? 0 : Math.exp(-state.step * 13) * (1 - (extra.uAir?.[3] ?? 0)); // lightning is sudden
    gl.activeTexture(gl.TEXTURE6);
    gl.bindTexture(gl.TEXTURE_2D, keep ? past.t : atlas);
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, keep ? past.dye : atlas);
    gl.uniform1i(scene.at.uPast, 6);
    gl.uniform1i(scene.at.uPastDye, 7);
    gl.uniform1f(scene.at.uKeep, keep);
    this.fresh = false;
    this.setUniforms(scene, extra);
    cards?.bind(scene);
    this.lights.get(this.scene.id)?.bind(scene);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    const strokes = this.strokesForFrame();
    const text = strokes ? this.cachedText : (this.text ||= this.program(TEXT));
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
    gl.uniform1i(text.at.uBefore, 1);
    gl.uniform1f(text.at.uMix, this.mix);
    gl.uniform1i(text.at.uAtlas, 2);
    gl.activeTexture(gl.TEXTURE13);
    gl.bindTexture(gl.TEXTURE_2D, this.textures.marks);
    gl.uniform1i(text.at.uMarks, 13);
    gl.uniform1i(text.at.uDye, 4);
    gl.uniform1i(text.at.uDyeBefore, 5);
    gl.uniform1f(text.at.uMist, this.scene.mist * (1 + 1.6 * state.sky[0] + 0.6 * state.sky[1]));
    gl.uniform1f(text.at.uSun, (state.sky[1] + 0.3 * (state.sky[0] + state.sky[2])) * (1 - 0.45 * (extra.uAir?.[0] ?? 0)));
    gl.uniform1f(text.at.uNoon, state.sky[1] * (1 - (extra.uAir?.[0] ?? 0)));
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
