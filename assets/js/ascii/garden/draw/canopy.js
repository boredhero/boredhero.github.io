// Sine of the most a crown can lean away from the viewer. Use crop shape,
// so seedlings on a stake or a wire stay upright even when very small.
export const crowns = [
  // Garlic, rosemary, beets, carrots, bush beans, both potatoes, onions,
  // lavender, scallions, dragon tongue beans and Thai chilies.
  { limit: 0.34, shapes: [4, 5, 6, 7, 52, 53, 54, 55, 77, 82, 86, 94] },
  // Kale, jalapeños, leeks, dill, habaneros, cayennes and shishitos.
  { limit: 0.25, shapes: [13, 58, 59, 76, 90, 91, 92] },
  // Banana and bell peppers, favas and poblanos. Their taller stems
  // already read well at most angles. Leave room for the fruit underneath.
  { limit: 0.15, shapes: [2, 85, 93] },
];

export const canopy = `
float crownLean(int shape) {
  ${crowns.map(({ limit, shapes }) => `if (${shapes.map(n => `shape == ${n}`).join(" || ")}) return ${limit};`).join("\n  ")}
  return 0.0;
}

// Only steep views need help. Ease in between about 35 and 60 degrees.
// Tilt around the root after bending, keeping the harvest lift vertical.
void openCanopy(int shape, vec3 foot, vec2 way, float lift, inout vec3 world) {
  vec3 eye = uEye - foot;
  float above = eye.y * eye.y;
  float away = dot(eye.xz, eye.xz);
  if (eye.y <= 0.0 || away >= 2.0 * above) return;
  float s = crownLean(shape) * smoothstep(0.34, 0.75, above / (above + away));
  float height = world.y - foot.y - lift;
  world.xz += way * (height * s);
  world.y += height * (sqrt(1.0 - s * s) - 1.0);
}
`;
