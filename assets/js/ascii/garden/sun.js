// The painted sky compresses the sun's arc into the view. Its light travels
// along the same arc in garden coordinates, independent of the camera.
import { CLOUD_SHADOWS } from "./clouds.js";
import { sunProgress } from "../heavens.js";
import { GUST } from "./gust.js";

export const SUN_STRENGTH = 0.72;
export function directSun(hour) {
  const k = sunProgress(hour);
  if (!(k > 0 && k < 1)) return [0, 1, 0, 0];
  const arc = Math.sin(k * Math.PI);
  return [-1.18 * Math.cos(k * Math.PI), 0.26 + 1.23 * arc * arc, 0.52, SUN_STRENGTH * Math.min(1, 3.5 * arc)];
}

const GARDEN = [-9, -15, 18, 68]; // x, z, width, length in metres
const LOCAL = 6; // enough for Percy's longest shadow at sunrise
export const shadowDensity = (limit) => Math.min(40, Math.floor(limit / GARDEN[3]));

// Snap the moving map to the garden's texel grid so movement doesn't shift the sample grid.
export function percyBounds([x, y, z], [sx, sy, sz], density) {
  const origin = (p, s) => Math.floor((p - (y + 0.45) * s / sy) * density) / density - LOCAL / 2;
  return [origin(x, sx), origin(z, sz), LOCAL, LOCAL];
}

export class SunShadows {
  constructor(renderer, cards) {
    this.renderer = renderer;
    this.cards = cards;
  }

  map(width, height, unit) {
    const { gl } = this.renderer;
    gl.activeTexture(gl.TEXTURE0 + unit);
    const depth = this.renderer.texture();
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, width, height);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    const ready = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    return { depth, fb, unit, width, height, ready };
  }

  // ANGLE's D3D11 backend links a pixel shader for color output zero. A depth-only
  // draw compiles another variant. Match the linked layout and mask the color writes.
  matchOutput(map) {
    const { gl } = this.renderer;
    const color = gl.createRenderbuffer();
    if (!color) return;
    gl.bindRenderbuffer(gl.RENDERBUFFER, color);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.R8, map.width, map.height);
    gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, map.fb);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) {
      map.color = color;
      return;
    }
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, null);
    gl.drawBuffers([gl.NONE]);
    gl.deleteRenderbuffer(color);
  }

  allocate() {
    const { gl } = this.renderer;
    const d = this.density = shadowDensity(gl.getParameter(gl.MAX_TEXTURE_SIZE));
    this.plants = this.map(GARDEN[2] * d, GARDEN[3] * d, 14);
    this.percy = this.map(LOCAL * d, LOCAL * d, 15);
    if (!this.plants.ready || !this.percy.ready) {
      for (const map of [this.plants, this.percy]) {
        gl.deleteFramebuffer(map.fb);
        gl.deleteTexture(map.depth);
      }
      this.plants = this.percy = null;
      this.disabled = true;
      return;
    }
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    if (info && /\bANGLE\b.*\b(?:Direct3D11|D3D11)\b/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) &&
        gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) >= this.plants.height) {
      this.matchOutput(this.plants);
      this.matchOutput(this.percy);
      this.masked = !!(this.plants.color || this.percy.color);
    }
  }

  draw(view, uniforms, revision, drawCards) {
    const beam = uniforms.uDirectSun[3] ? uniforms.uDirectSun : uniforms.uMoonBeam;
    if (!beam?.[3]) return;
    if (this.plants === undefined) this.allocate();
    if (this.disabled) { beam[3] = 0; return; }
    const { gl } = this.renderer, { density, cards } = this;
    const eye = beam.slice(0, 3).map((v) => v * 1e4); // face the cards toward the light
    const render = ({ unit, fb, width, height }, bounds, ids) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.viewport(0, 0, width, height);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      if (ids.length) drawCards(ids, { eye, density, bounds });
    };
    if (this.masked) gl.colorMask(false, false, false, false);
    try {
      // Include plants behind the viewer. A minute tick also captures gradual regrowth.
      if (!this.eye || this.hour !== view.hour || this.revision !== revision || eye.some((v, i) => v !== this.eye[i])) {
        this.eye = eye;
        render(this.plants, GARDEN, cards.casters());
        this.hour = view.hour;
        this.revision = revision;
      }
      uniforms.uPercyBounds = percyBounds(uniforms.uPercy, beam, density);
      render(this.percy, uniforms.uPercyBounds, [cards.cat]);
    } finally {
      if (this.masked) gl.colorMask(true, true, true, true);
    }
  }

  bind(at, fallback) {
    const { gl } = this.renderer;
    // Without a directional light, use the initialized card depth for inactive samplers.
    gl.activeTexture(gl.TEXTURE14);
    gl.bindTexture(gl.TEXTURE_2D, this.plants?.depth ?? fallback);
    gl.uniform1i(at.uSunDepth, 14);
    gl.activeTexture(gl.TEXTURE15);
    gl.bindTexture(gl.TEXTURE_2D, this.percy?.depth ?? fallback);
    gl.uniform1i(at.uPercyDepth, 15);
  }
}

export const SUNLIGHT = /* glsl */ `
${GUST}
uniform vec4 uDirectSun, uPercyBounds;
uniform highp sampler2D uSunDepth, uPercyDepth;
vec3 skyDirection;

// Compare heights before averaging, with a small bias to avoid self-shadowing.
float sunCoverage(highp sampler2D depths, vec2 uv, float ref) {
  vec2 tap = 1.25 / vec2(textureSize(depths, 0));
  float visible = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
    visible += step(ref, textureLod(depths, uv + vec2(x, y) * tap, 0.0).r);
  }
  return visible / 9.0;
}

// On Ultra the stored shadows bend with the wind, as the plants do, and soften the farther they fall.
// Nothing is drawn again: only the place we look them up moves.
float swayingSun(vec2 floorAt, float height, float ref) {
  const vec4 garden = vec4(${GARDEN.join(", ")});
  float blow = uGale.y * uGale.y, time = uTime + uBlown;
  float gust = noise(floorAt * 1.7 + vec2(time * 0.55, 3.0)) - 0.5, flutter = noise(floorAt * 7.0 - vec2(0.0, time * 1.3)) - 0.5;
  vec2 lean = vec2(gust * (0.1 + 0.55 * blow) - 0.14 * blow, 0.0), shiver = vec2(flutter, -flutter) * (0.03 + 0.14 * blow);
  // Aim the displaced half of the existing probes at a tall swaying crop.
  vec2 slope = skyDirection.xz / skyDirection.y;
  vec2 swept = 1.3 * lean + shiver + 1.8 * gustSlope(gustAt(floorAt + 2.1 * slope), 1.8);
  // How high is what stands in the way? Look here, and where a tall plant's shadow would have come from
  float tall = 0.0;
  for (int i = 0; i < 9; i++) {
    float a = float(i) * 0.7854;
    vec2 off = i == 8 ? -0.6 * lean : 0.11 * vec2(cos(a), sin(a)) - (i % 2 == 0 ? vec2(0) : swept);
    tall = max(tall, 6.0 * (1.0 - textureLod(uSunDepth, (floorAt + off - garden.xy) / garden.zw, 0.0).r));
  }
  float drop = tall - height;
  if (drop < 0.05) return 1.0;
  vec2 top = floorAt + tall * slope;
  float bend = indoors(vec3(top.x, 0.0, top.y)) ? 0.0 : min(tall / 1.5, 1.15); // no wind under glass
  vec2 at = floorAt - lean * bend * bend - shiver * bend;
  if (bend > 0.0) {
    float stem = max(tall - 2.0 * BED_HALF.y, 0.0);
    at -= stem * gustSlope(gustAt(top), stem);
  }
  float wide = 0.024 + 0.077 * min(drop, 2.2), visible = 0.0;
  for (int i = 0; i < 12; i++) { // a spiral of taps
    float f = float(i) + 0.5, a = f * 2.39996;
    visible += step(ref, textureLod(uSunDepth, (at + vec2(cos(a), sin(a)) * sqrt(f / 12.0) * wide - garden.xy) / garden.zw, 0.0).r);
  }
  return visible / 12.0;
}
float cardSun(vec3 q) {
  vec2 floorAt = q.xz - q.y * (skyDirection.xz / skyDirection.y);
  float ref = 1.0 - (q.y + 0.043) / 6.0;
  const vec4 garden = vec4(${GARDEN.join(", ")});
  vec2 uv = (floorAt - garden.xy) / garden.zw;
  float visible = !all(equal(clamp(uv, 0.0, 1.0), uv)) ? 1.0 : uExtras.z > 0.5 ? swayingSun(floorAt, q.y, ref) : sunCoverage(uSunDepth, uv, ref);
  vec2 local = (floorAt - uPercyBounds.xy) / uPercyBounds.zw;
  if (all(equal(clamp(local, 0.0, 1.0), local))) visible = min(visible, sunCoverage(uPercyDepth, local, ref));
  return visible;
}

// Architectural shadows. Intersect the ray toward the sun with each surface.
float structureSun(vec3 q) {
  float vis = 1.0;
  // Project raised bed rims onto the walk.
  float height = 2.0 * BED_HALF.y;
  if (q.y < height - 0.02) {
    vec2 top = q.xz + (height - q.y) * skyDirection.xz / skyDirection.y;
    vec2 gap = nearestBedGap(top);
    float edge = min(1.0, max(gap.x, gap.y));
    vis = smoothstep(-0.03, 0.04, edge);
  }

  // At solar noon the rays run parallel to the side walls, fence and posts.
  if (abs(skyDirection.x) > 1e-5) {
    float side = sign(skyDirection.x);
    float wall = (side * GLASS_HALF - q.x) / skyDirection.x;
    vec3 a = q + wall * skyDirection;
    if (wall > 0.035 && wall < 14.0 && a.z > GLASS_FROM && a.z < GLASS_TO && a.y < EAVES) {
      float d = min(abs(fract(a.z - GLASS_FROM + 0.5) - 0.5), abs(a.y - 1.3));
      vis *= 0.86 * smoothstep(0.0, 0.078, d) * smoothstep(0.4, 0.56, a.y);
    }
    float reach = (side * FENCE_HALF - q.x) / skyDirection.x;
    vec3 hit = q + skyDirection * reach;
    if (reach > 0.03 && hit.z > FENCE_FROM && hit.z < FENCE_TO && hit.y < 1.0) {
      float picket = smoothstep(0.038, 0.09, abs(fract(hit.z / 0.24) - 0.5) * 0.24);
      float rail = min(abs(hit.y - 0.3), abs(hit.y - 0.75));
      vis *= min(picket, smoothstep(0.01, 0.06, rail));
    }
    for (int i = 0; i < 2; i++) {
      float t = ((i == 0 ? -1.05 : 1.05) - q.x) / skyDirection.x;
      vec3 post = q + t * skyDirection;
      if (t < 0.03 || post.y > 2.35 || post.z < LAMPS_FROM || post.z > LAMPS_TO || growLamp(post.z)) continue;
      vis *= smoothstep(0.0, 0.065, abs(fract(post.z / 4.6 + 0.5) - 0.5) * 4.6);
    }
  }

  // Transmit light through the panes, leaving shade under the glazing bars.
  for (int i = 0; i < 2; i++) {
    float side = i == 0 ? -1.0 : 1.0;
    float rise = (RIDGE - EAVES) / GLASS_HALF;
    float slope = skyDirection.y + skyDirection.x * side * rise;
    if (abs(slope) < 1e-5) continue;
    float h = (RIDGE - q.y - q.x * side * rise) / slope;
    if (h < 0.05 || h > 15.0) continue;
    vec3 a = q + skyDirection * h;
    if (a.z < GLASS_FROM || a.z > GLASS_TO || a.x * side < 0.0 || abs(a.x) > GLASS_HALF) continue;
    float d = min(abs(fract(a.z - GLASS_FROM + 0.5) - 0.5), 1.5 * abs(fract(a.x / 1.5 + 0.5) - 0.5));
    vis *= 0.88 * smoothstep(0.0, 0.078, d);
  }
  return vis;
}

${CLOUD_SHADOWS}

// Return the unscaled daylight reaching the surface for material shading.
float shadeSun(vec3 q, bool ground, bool carded, bool fence, inout vec4 c) {
  if (c.y == EYE || c.y == LIGHT || c.y == SPARK) return 0.0;
  float cloud = cloudShade(q.xz - q.y * skyDirection.xz / skyDirection.y);
  // In shade the blue sky still fills the gaps between the leaves.
  dye.rgb *= mix(vec3(1.0), vec3(0.80, 0.90, 1.10), cloud);
  c.x *= 1.0 - (carded ? 0.30 : 0.18) * cloud;
  if (c.y == FUR) return 0.0;
  float visible = cardSun(q) * structureSun(q) * (1.0 - cloud);
  float strength = uDirectSun.w * (carded ? 0.46 : fence ? 0.38 : ground ? 1.0 : 0.74);
  float warm = 1.0 - skyDirection.y;
  vec3 light = mix(vec3(1.035, 1.02, 0.96), vec3(1.15, 1.015, 0.78), warm);
  vec3 shadow = mix(vec3(0.82, 0.9, 1.055), vec3(0.78, 0.83, 1.08), warm);
  dye.rgb *= mix(vec3(1), mix(shadow, light, visible), strength);
  c.x *= mix(1.0, mix(0.61, 1.15, visible), strength);
  return visible * uDirectSun.w / ${SUN_STRENGTH};
}`;
