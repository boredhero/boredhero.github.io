// When everything was picked, kept in localStorage so closing the garden doesn't regrow it. One write per pick:
// neighbouring plants and berries are spread over a fixed number of groups, so reload never needs a lookup per fruit.
const GROUPS = 32;
const group = (id, slot) => (id + slot) % GROUPS;
const open = (name) => { try { return globalThis[name]; } catch { return undefined; } }; // storage may be blocked

export function pickTimes(plants, regrow) {
  const key = `picked-${plants.length}`, name = (index) => `${key}:${index}`;
  const storage = open("localStorage"), visit = open("sessionStorage");
  function read(from, item) {
    try { return JSON.parse(from.getItem(item)); } catch { return null; }
  }
  const validTime = (time, now = Date.now()) => Number.isSafeInteger(time) && time > 0 && time <= now;

  // Little ones ripen from here on. Only this visit remembers it, so the next one finds them at every stage again.
  let started = read(visit, "garden-started");
  if (!validTime(started)) {
    started = Date.now();
    try { visit.setItem("garden-started", String(started)); } catch { /* keep playing in memory */ }
  }

  // Each group is [id, slot, time, id, slot, time, ...]. Leaves out what has grown back or makes no sense.
  function load(index) {
    const saved = read(storage, name(index)), data = [], now = Date.now();
    if (!Array.isArray(saved)) return data;
    for (let i = 0; i + 2 < saved.length; i += 3) {
      const [id, slot, time] = saved.slice(i, i + 3);
      if (!Number.isInteger(id) || !Number.isInteger(slot) || slot < 0 || group(id, slot) !== index) continue;
      const plant = plants[id];
      if (!plant || !validTime(time, now) || now - time > regrow * 1000) continue;
      const slots = plant.crop.whole || plant.crop.holiday ? 1 : plant.slots.length + (plant.crop.small || 0);
      if (slot < slots) data.push(id, slot, time);
    }
    return data;
  }

  function restore(seconds) {
    const now = Date.now();
    for (let index = 0; index < GROUPS; index++) {
      const data = load(index);
      for (let i = 0; i < data.length; i += 3) plants[data[i]].picked[data[i + 1]] = seconds - (now - data[i + 2]) / 1000;
    }
  }

  function remember(id, slot) {
    const index = group(id, slot), data = load(index); // another tab may have picked something since
    let i = 0;
    while (i < data.length && (data[i] !== id || data[i + 1] !== slot)) i += 3;
    data[i] = id;
    data[i + 1] = slot;
    data[i + 2] = Date.now();
    try { storage.setItem(name(index), JSON.stringify(data)); } catch { /* keep playing in memory */ }
  }
  return { started, restore, remember };
}
