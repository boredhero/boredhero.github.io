// One sessionStorage write per pick. Spread neighbouring plants and berries
// over a fixed number of groups, so reload never needs a lookup per fruit.
const GROUPS = 32;
const group = (id, slot) => (id + slot) % GROUPS;

export function pickTimes(plants, regrow) {
  const key = `picked-${plants.length}`;
  let storage;
  try { storage = sessionStorage; } catch { /* storage may be blocked */ }
  function read(name) {
    try { return JSON.parse(storage.getItem(name)); } catch { return null; }
  }
  const validTime = (time, now = Date.now()) => Number.isSafeInteger(time) && time > 0 && time <= now;
  // Keep the original save intact, even if a later write fails. New groups
  // override its timestamps and each carries the tab's original start time.
  const old = storage && read(key);
  let started = validTime(old?.started) ? old.started : undefined;
  const groups = Array.from({ length: GROUPS }, (_, i) => {
    const data = storage && read(`${key}:${i}`);
    if (!Array.isArray(data) || !validTime(data[0])) return [];
    started ??= data[0];
    return data;
  });
  started ??= Date.now();

  // Each group is [started, id, slot, time, id, slot, time, ...].
  function restore(seconds) {
    const now = Date.now();
    const apply = (id, slot, time, index) => {
      if (!Number.isInteger(id) || !Number.isInteger(slot) || slot < 0) return false;
      const plant = plants[id];
      if (!plant || (index !== undefined && group(id, slot) !== index)) return false;
      const slots = plant.crop.whole || plant.crop.holiday ? 1 : plant.slots.length + (plant.crop.small || 0);
      if (slot >= slots || !validTime(time, now) || now - time > regrow * 1000) return false;
      if (index !== undefined && old) {
        const previous = old[`${id}.${slot}`];
        if (validTime(previous, now) && previous > time) return false;
      }
      plant.picked[slot] = seconds - (now - time) / 1000;
      return true;
    };
    if (old && typeof old === "object") for (const [name, time] of Object.entries(old)) {
      const parts = /^(\d+)\.(\d+)$/.exec(name);
      if (parts) apply(Number(parts[1]), Number(parts[2]), time);
    }
    groups.forEach((data, index) => {
      let next = 1;
      for (let i = 1; i + 2 < data.length; i += 3) {
        const id = data[i], slot = data[i + 1], time = data[i + 2];
        if (!apply(id, slot, time, index)) continue;
        data[next++] = id;
        data[next++] = slot;
        data[next++] = time;
      }
      data.length = next;
      data[0] = started;
    });
  }

  function remember(id, slot) {
    if (!storage) return;
    const index = group(id, slot), data = groups[index];
    let i = 1;
    while (i < data.length && (data[i] !== id || data[i + 1] !== slot)) i += 3;
    data[i] = id;
    data[i + 1] = slot;
    data[i + 2] = Date.now();
    try { storage.setItem(`${key}:${index}`, JSON.stringify(data)); } catch { /* keep playing in memory */ }
  }
  return { started, restore, remember };
}
