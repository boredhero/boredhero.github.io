// A gust crosses the beds from the right. Integrate the distance once per
// frame so changing the wind can't move a whole wave across the garden.
const SPACING = 13; // metres between fronts
export function gustTrack() {
  let previous, travel = SPACING / 2, x = -1, z = 0;
  return ({ time = 0, step = 0, calm }, { breeze, wind }) => {
    // Walking can keep stepping the weather even with animation paused.
    const dt = Math.min(step, Math.max(0, time - (previous ?? time)));
    if (previous === undefined || dt > 0) {
      const speed = Math.hypot(...breeze);
      if (speed > 0) { x = breeze[0] / speed; z = breeze[1] / speed; }
      travel = (travel + dt * (0.72 + Math.min(2.8, Math.sqrt(speed)))) % SPACING;
    }
    previous = time;
    return [x, z, travel, calm ? 0 : Math.min(1, wind * 2)];
  };
}

// Same pulse and stem flex as the shader for visitors landing on a flower.
export function waveAt(x, z, gust, tall) {
  if (!gust[3]) return 0;
  const across = x + 0.4 * z + 0.36 * Math.sin(1.17 * z);
  const phase = across + gust[2] + 4;
  const d = phase - SPACING * Math.floor(phase / SPACING) - 4;
  const push = Math.max(0, 1 - 0.44 * d * d), rebound = Math.max(0, 1 - (d - 2) ** 2);
  const t = Math.max(0, Math.min(1, (tall - 0.28) / (1.65 - 0.28)));
  const flex = 0.04 + 0.22 * t * t * (3 - 2 * t);
  return gust[3] * (push * push - 0.25 * rebound * rebound) * flex * (1.9 / Math.max(tall, 1.9));
}

// Evaluate at the root, once per card vertex, and at the estimated caster
// in Ultra's shadow lookup. Both pulses reach zero before the phase wraps.
export const GUST = `
uniform vec4 uGust; // direction in xz, distance across the beds, strength
float gustAt(vec2 root) {
  float across = root.x + 0.4 * root.y + 0.36 * sin(1.17 * root.y);
  float d = mod(across + uGust.z + 4.0, ${SPACING.toFixed(1)}) - 4.0;
  float push = max(0.0, 1.0 - 0.44 * d * d);
  float spring = max(0.0, 1.0 - (d - 2.0) * (d - 2.0));
  return uGust.w * (push * push - 0.25 * spring * spring);
}
vec2 gustSlope(float wave, float tall) {
  float flex = 0.04 + 0.22 * smoothstep(0.28, 1.65, tall);
  return uGust.xy * wave * flex * (1.9 / max(tall, 1.9));
}`;
