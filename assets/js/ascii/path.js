// A camera that circles a point as the page scrolls, always facing it.
// It starts and ends on the same view, so the page opens and closes head-on.
export function orbit({ center, aim, radius, height, lift = 0, turns = 1, focal }) {
  return ({ scroll, time, pointer, pointerOn }) => {
    const eased = scroll + Math.sin(scroll * Math.PI * 2) * -0.03; // settle gently at both ends
    const angle = eased * turns * Math.PI * 2 + Math.sin(time * 0.05) * 0.02 + pointer[0] * 0.012 * pointerOn;
    const y = height + (lift * (1 - Math.cos(scroll * Math.PI * 2))) / 2;
    return {
      eye: [center[0] - Math.sin(angle) * radius, y, center[1] - Math.cos(angle) * radius],
      target: [center[0], aim, center[1]],
      horizon: (focal * (y - aim)) / radius,
    };
  };
}
