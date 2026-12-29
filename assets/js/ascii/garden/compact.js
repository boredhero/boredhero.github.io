import { COMPACT_SCENE } from "./compact-scene.js";
import { COMPACT_PLANTS } from "./draw/compact-plants.js";
import { COMPACT_DECOR, COMPACT_PERCY } from "./draw/compact-characters.js";
import { PERCY } from "./draw/cards.js";

// ANGLE's D3D11 backend can spend minutes compiling the full drawings and
// fail on the first draw even after a successful link. Choose before linking.
export function useCompactGarden(gl, mode) {
  if (mode === "compact" || mode === "full") return mode === "compact";
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  return !!info && /Direct3D11|D3D11/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
}

export function compactGarden(garden) {
  const { cards } = garden;
  // Reuse the close flower family's slot for all crops. Keep the existing
  // decoration, cat and wildlife indices, including when the date changes.
  const plants = cards.close.family;
  const group = family => family < 8 ? plants : family;
  return {
    ...garden,
    body: COMPACT_SCENE,
    cards: {
      ...cards,
      shadows: undefined, contacts: undefined,
      family: id => group(cards.family(id)),
      present: () => [...new Set(cards.present().map(group))],
      art: {
        vertex: cards.art.vertex,
        fragment: family => family === PERCY ? COMPACT_PERCY : family === plants ? COMPACT_PLANTS : COMPACT_DECOR,
      },
    },
  };
}
