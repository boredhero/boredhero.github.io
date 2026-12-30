// Share the backend check between program selection and shadow allocation.
// Store only the boolean for the lifetime of the renderer's current context.
export function usesD3D11(renderer) {
  if (renderer.d3d11 === undefined) {
    const { gl } = renderer;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    renderer.d3d11 = !!info && /\bANGLE\b.*\b(?:Direct3D11|D3D11)\b/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  }
  return renderer.d3d11;
}
