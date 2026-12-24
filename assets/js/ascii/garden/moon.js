// The sky and garden use the same phase and progress across the sky. Keep
// the rays a little steeper near the horizon to bound the length of shadows.
export function moonBeam({ phase, height, across }, night) {
  if (!(height > 0 && night > 0)) return [0, 1, 0, 0];
  const rise = Math.sin(height);
  const disk = (1 - Math.cos(2 * Math.PI * phase)) / 2;
  const x = Math.sin(across * Math.PI * 0.5);
  const strength = night * Math.min(1, rise * 6) * disk ** 1.25 * (0.48 + 0.52 * Math.sqrt(rise));
  return [1.28 * x, 0.27 + 1.17 * rise, 0.55, strength];
}

export const MOONLIGHT = `
uniform vec4 uMoonBeam; // direction and strength after phase, altitude and twilight
uniform float uNight;

// A little diffuse light survives even when the moon is down.
vec3 moonFill(float openSky, float lamp, float exposure) {
  vec3 skyFill = vec3(0.05, 0.065, 0.12) * 0.544 * mix(0.16, 1.0, openSky);
  vec3 silver = vec3(0.07772, 0.12688, 0.22904);
  return skyFill * uNight + silver * exposure / (1.0 + 1.6 * lamp);
}

// Keep the warm pools under the lamps and the colour of Percy's coat.
void shadeMoon(float exposure, bool carded, float lamp, float lantern, inout vec4 c) {
  float weight = (carded ? (c.y == FUR ? 0.32 : 0.78) : 1.0) / (1.0 + 1.55 * lamp + 2.4 * lantern);
  float rim = exposure * weight;
  float shade = (uNight - exposure) * weight;
  float value = max(dye.r, max(dye.g, dye.b));
  dye.rgb = mix(dye.rgb, vec3(0.62, 0.79, 1.03) * value, rim * 0.3224);
  c.x *= 1.0 + rim * 0.2128 - shade * 0.08144;
}`;
