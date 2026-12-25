// Things in the air: rain, snow, leaves, petals. Each is made of characters, has a place in the world, and is drawn
// over the finished scene, so it glides rather than hopping from one cell to the next. All of a kind go in one draw call, with
// no buffers: the vertex shader works out where everything is from its number and the time. When nothing is
// falling there is no pass at all.
//
// A scene provides `falling`:
//   shaders            [fragment, vertex], built on FALLING_VERTEX and FALLING_FRAGMENT
//   letters            the characters it uses. They must all be in GLYPHS, so that the font has them
//   now(state, view)   what is in the air: [{ count, uniforms, arrays }], in drawing order. arrays: vec2 lists, by name
const LETTER = 72; // pixels, so a snowflake close by is still sharp
export const FALLING_VERTEX = `
uniform vec2 uCenter, uCanvas;
uniform float uScale, uFocal;
uniform vec3 uEye, uTarget;
vec3 ahead, aside, above;
void look() { ahead = normalize(uTarget - uEye); aside = normalize(cross(vec3(0, 1, 0), ahead)); above = cross(ahead, aside); }
float pixels(float size, float deep) { return size * uFocal / deep * uScale; } // how large something looks
vec4 onScreen(vec3 v, float deep) { // v: from the eye
  return vec4(((vec2(dot(v, aside), dot(v, above)) * uFocal * uScale + uCenter * deep) / uCanvas) * 2.0 - deep, 0.0, deep);
}`;
// How far off the scene is in this character, 1/40 more each step. The scene pass writes it, see AWAY in shaders.js
export const FALLING_FRAGMENT = `
uniform sampler2D uAway, uLetters;
uniform vec2 uCell;
uniform float uPx;
// How much ink character n has here. d: from its middle, up to half its height each way
float letter(int n, vec2 d, float height) {
  if (max(abs(d.x) * 1.5, abs(d.y)) > 0.5) return 0.0;
  float many = float(textureSize(uLetters, 0).x / textureSize(uLetters, 0).y);
  return textureLod(uLetters, vec2((float(n) + 0.5 + d.x) / many, 0.5 - d.y), max(log2(${LETTER}.0 / height) - 0.4, 0.0)).r;
}
bool hidden(float away) {
  ivec2 i = min(ivec2(gl_FragCoord.xy / uCell), textureSize(uAway, 0) - 1);
  return away > exp2(texelFetch(uAway, i, 0).r * 9.0 - 2.0) * 1.03;
}`;

export function drawFalling(renderer, state, view, level) {
  const { gl, scene, canvas } = renderer, all = scene.falling.now(state, view, level);
  if (!all.length) return;
  const program = renderer.program(...scene.falling.shaders), { at } = program;
  const letters = renderer.textures.letters ||= renderer.buildMarks([scene.falling.letters], LETTER);
  gl.useProgram(program.p);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, renderer.textures.now.away);
  gl.uniform1i(at.uAway, 0);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, letters);
  gl.uniform1i(at.uLetters, 1);
  renderer.setUniforms(program, {
    uCenter: renderer.center, uCanvas: [canvas.width, canvas.height], uCell: renderer.cell, uScale: [renderer.scale],
    uPx: [renderer.dpr], uFocal: [scene.play.focal], uEye: view.eye, uTarget: view.target, uSky: state.sky, uTime: [state.time],
  });
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); // premultiplied, so a light can add without covering
  for (const { count, uniforms, arrays } of all) {
    renderer.setUniforms(program, { ...uniforms, uShown: [renderer.mix] });
    for (const name in arrays) gl.uniform2fv(at[name], arrays[name]);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  }
  gl.disable(gl.BLEND);
}
