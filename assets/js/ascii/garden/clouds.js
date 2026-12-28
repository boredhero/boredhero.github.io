// Drift with the same breeze as the weather. Limit the speed of wide
// patches, so a gale can't alternate bright and dark too quickly.
export function cloudTrack() {
  let x = 0, z = 0, previous;
  return ({ time = 0, step = 0, calm }, { breeze, cover, flash }) => {
    // The camera can keep moving while the animation clock is stopped.
    const dt = Math.min(step, Math.max(0, time - (previous ?? time)));
    previous = time;
    if (dt > 0 && !calm) {
      const scale = dt * 1.6 / Math.max(2.5, Math.hypot(...breeze));
      x += breeze[0] * scale;
      z += breeze[1] * scale;
    }
    // As gaps close, the weather's uniform overcast takes over.
    const strength = calm || flash > 0 ? 0 : Math.min(1, Math.max(0, (0.84 - cover) * 2.5));
    return [x, z, strength];
  };
}

// A soft, broken bank on the ground plane. Surface points on the same
// sunlight ray use the same coordinates, including the pool below a shaft.
export const CLOUD_SHADOWS = `
uniform vec3 uCloudShadow; // wind offset in metres, strength
float cloudShade(vec2 floorAt) {
  if (uCloudShadow.z <= 0.0 || uDirectSun.w <= 0.0) return 0.0;
  vec2 at = floorAt - uCloudShadow.xy + vec2(2.7, -0.45);
  float roll = dot(at, vec2(0.82, 1.0)) + 0.3;
  roll += 2.3 * (noise(at * 0.37 + 0.21) - 0.5) + 0.46 * (noise(at * 1.04) - 0.5);
  float bank = sin(roll * 0.87 - 1.66) + 1.4 * (noise(at * 0.24 + 10.7) - 0.5);
  float shade = smoothstep(-0.38, 0.66, bank + 0.64 * uAir.x);
  return shade * uCloudShadow.z * smoothstep(0.0, 0.59, uDirectSun.w);
}`;
