// Eight bands per metre cover 64 m. More distant cards share the last band.
// Band width affects the work left for insertion sort, never the final order.
const BANDS = 512;

export function createDrawOrder(plants, isActive) {
  const cat = plants.length;
  const xs = new Float64Array(cat), zs = new Float64Array(cat);
  const counts = new Uint32Array(BANDS), band = new Uint16Array(cat + 1);
  const distance = new Float64Array(cat + 1);
  const near = new Uint32Array(cat + 1), sorted = new Uint32Array(cat + 1);
  let active;

  function invalidate() { active = undefined; }

  // The shadow pass needs every active ID, even behind the camera. Cache
  // their fixed positions in ID order at the original double precision.
  function casters() {
    if (active) return active;
    active = [];
    for (let id = 0; id < cat; id++) {
      if (!isActive(id)) continue;
      xs[active.length] = plants[id].x;
      zs[active.length] = plants[id].z;
      active.push(id);
    }
    return active;
  }

  function record(id, d2) {
    distance[id] = d2;
    const b = Math.min(BANDS - 1, Math.floor(Math.sqrt(d2) * 8));
    band[id] = b;
    counts[b]++;
  }

  // The renderer consumes this view before the next call reuses its storage.
  function visible(eye, target, half, catDistance) {
    const ids = casters();
    const flat = Math.hypot(target[0] - eye[0], target[2] - eye[2]);
    const fx = (target[0] - eye[0]) / flat, fz = (target[2] - eye[2]) / flat;
    counts.fill(0);
    let n = 0;
    for (let i = 0; i < ids.length; i++) {
      const dx = xs[i] - eye[0], dz = zs[i] - eye[2], depth = dx * fx + dz * fz;
      if (depth > -0.6 && Math.abs(dx * fz - dz * fx) < Math.max(depth, 0) * half + 1.4) {
        const id = ids[i];
        record(id, dx * dx + dz * dz);
        near[n++] = id;
      }
    }
    if (catDistance !== undefined) {
      record(cat, catDistance * catDistance);
      near[n++] = cat;
    }

    if (!n) return sorted.subarray(0, 0);

    // Convert counts to write offsets, then scatter in the original order.
    let offset = 0;
    for (let b = 0; b < BANDS; b++) {
      const count = counts[b];
      counts[b] = offset;
      offset += count;
    }
    for (let i = 0; i < n; i++) {
      const id = near[i];
      sorted[counts[band[id]]++] = id;
    }

    // Only neighbours within a band can be out of order. Strict comparison
    // preserves ties, including Percy's place after equally distant plants.
    for (let i = 1; i < n; i++) {
      const id = sorted[i], d2 = distance[id];
      let j = i;
      while (j > 0 && distance[sorted[j - 1]] > d2) {
        sorted[j] = sorted[j - 1];
        j--;
      }
      sorted[j] = id;
    }
    return sorted.subarray(0, n);
  }

  return { invalidate, casters, visible, distanceSquared: id => distance[id] };
}
