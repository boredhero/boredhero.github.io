import { BED, BEDS, PLANTS } from "./plan.js";

export const GRID = [112, 332, 16]; // across, along, up: cells of about 15 to 20 cm
export const MIN = [-8.5, -14.6, 0], SIZE = [17, 66.4, 2.72];
const STEP = SIZE.map((s, i) => s / GRID[i]);
export const THICKEST = 8; // light lost per metre, at the top of the map's range
const AIRY = new Set(["corn", "raspberry", "redraspberry", "goldraspberry", "blackberry", "dill"]);
const [width, depth, height] = GRID, layer = width * depth;
const [xs, zs, ys] = GRID.map((n, i) => Array.from({ length: n }, (_, j) => MIN[i] + (j + 0.5) * STEP[i]));
const first = (v, i) => Math.max(0, Math.floor((v - MIN[i]) / STEP[i]));
const last = (v, i) => Math.min(GRID[i] - 1, Math.ceil((v - MIN[i]) / STEP[i]));

// Every layer below the bed surface has the same footprint. Build one
// slice on first use (the worker may supply the entire map at startup).
const soilLayers = ys.filter((y) => y < BED.height).length;
let soil;
function bedSlice() {
  const bytes = new Uint8Array(layer);
  for (const [x, z] of BEDS) {
    const left = first(x - BED.width, 0), right = last(x + BED.width, 0), end = last(z + BED.length, 1);
    for (let row = first(z - BED.length, 1); row <= end; row++) for (let col = left; col <= right; col++) {
      if (Math.abs(xs[col] - x) >= BED.width || Math.abs(zs[row] - z) >= BED.length) continue;
      bytes[row * width + col] = 255;
    }
  }
  return bytes;
}

// sizes: how grown each plant is, 0 to about 1.4
export function leaves(sizes) {
  const map = new Float32Array(layer * height);
  let layers = soilLayers;

  // A plant's shape depends only on height, and its falloff only on distance
  // from the stem. Calculate each factor once and combine them down the column.
  const column = new Float64Array(height);
  PLANTS.forEach(({ x, z, crop, name }, i) => {
    const size = sizes[i];
    if (size <= 0) return;
    const tall = crop.tall * size, wide = Math.max(0.16, crop.wide * size * 0.62), reach = wide * 1.6;
    const top = last(BED.height + tall + 0.1, 2), density = AIRY.has(name) ? 1.5 : 2.6;
    let endY = soilLayers;
    for (let y = soilLayers; y <= top; y++) {
      const up = (ys[y] - BED.height) / tall;
      if (up > 1.12) break;
      endY = y + 1;
      const shape = name === "sunflower" ? (up > 0.85 ? 1.6 : 0.5) : Math.sin(Math.min(1, up * 0.8 + 0.2) * Math.PI) * 0.6 + 0.5;
      column[y] = density * shape;
    }
    if (endY === soilLayers) return;
    layers = Math.max(layers, endY);
    const left = first(x - reach, 0), right = last(x + reach, 0), end = last(z + reach, 1);
    for (let row = first(z - reach, 1); row <= end; row++) for (let col = left; col <= right; col++) {
      const falloff = Math.exp((-2.2 * ((xs[col] - x) ** 2 + (zs[row] - z) ** 2)) / wide ** 2);
      const cell = row * width + col;
      for (let y = soilLayers; y < endY; y++) map[cell + y * layer] += column[y] * falloff;
    }
  });

  // Above the tallest plant the zero-filled bytes already match empty air.
  const bytes = new Uint8Array(map.length);
  soil ??= bedSlice();
  for (let y = 0; y < soilLayers; y++) bytes.set(soil, y * layer);
  for (let i = soilLayers * layer; i < layers * layer; i++) bytes[i] = Math.min(255, (map[i] / THICKEST) * 255);
  return bytes;
}

export function sameSizes(sizes, current) {
  return sizes.length === current.length && sizes.every((size, i) => size === current[i]);
}

// Use the time spent compiling shaders. Never wait on a worker or its download.
// The background entry point and its worker share a directory and cache version.
export function prepareFoliage(entry, sizes) {
  const url = new URL("./foliage-worker.js", entry);
  url.search = new URL(entry).search;
  let worker, bytes;
  function stop() {
    worker?.terminate();
    worker = undefined;
  }
  try {
    worker = new Worker(url, { type: "module" });
    worker.onmessage = ({ data }) => {
      if (data instanceof Uint8Array && data.length === GRID[0] * GRID[1] * GRID[2]) bytes = data;
      stop();
    };
    worker.onerror = worker.onmessageerror = stop;
    worker.postMessage(sizes);
  } catch {
    stop();
    return;
  }
  return {
    stop,
    take(current) {
      // A calendar change during context recovery can invalidate the result.
      if (bytes && sameSizes(sizes, current)) return bytes;
    },
  };
}
