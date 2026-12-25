// Reuse the card texture units after the scene pass. The text pass only
// needs the finished cells and their dyes, not the original cards.
export function createStrokeCache(renderer) {
  const { gl, cols, rows } = renderer;
  // Alongside the stroke grid, stack one entry per large (9 × 5) and
  // small (4 × 2.4) block. Pad both layers by one block on all sides
  // for the text shader's neighbor search. See MARK_GRID in shaders.js.
  const width = cols + Math.ceil(cols / 4) + 2;
  const height = Math.max(rows, Math.ceil(rows / 5) + Math.ceil(rows / 2.4) + 4);
  const fb = gl.createFramebuffer();
  if (!fb) return null;
  const textures = [];
  function drop() {
    gl.deleteFramebuffer(fb);
    for (const texture of textures) gl.deleteTexture(texture);
  }

  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  const attachments = [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1];
  for (const attachment of attachments) {
    const texture = renderer.texture();
    if (!texture) { drop(); return null; }
    textures.push(texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, width, height);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, attachment, gl.TEXTURE_2D, texture, 0);
  }
  gl.drawBuffers(attachments);
  const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (!complete) { drop(); return null; }

  function bind(at) {
    gl.activeTexture(gl.TEXTURE8);
    gl.bindTexture(gl.TEXTURE_2D, textures[0]);
    gl.uniform1i(at.uGeometry, 8);
    gl.activeTexture(gl.TEXTURE9);
    gl.bindTexture(gl.TEXTURE_2D, textures[1]);
    gl.uniform1i(at.uShape, 9);
  }
  return { fb, width, height, bind, drop };
}
