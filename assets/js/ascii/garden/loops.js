// The Windows D3D compiler can expand nested drawing loops into enormous
// pixel shaders. A uniform starts at zero on link and is never assigned, so
// the same iterations run without giving the compiler a constant trip count.
export function gardenLoops(source, windows = globalThis.navigator?.userAgent?.includes("Windows")) {
  if (!windows) return source;
  return "uniform highp int uLoopStart;\n" + source.replace(
    /(\bfor\s*\(\s*int\s+\w+\s*=\s*)(-?\d+)(?=\s*;)/g,
    "$1uLoopStart + $2",
  );
}
