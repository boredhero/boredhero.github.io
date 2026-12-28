// Short mono effects. Build each buffer once on first use and pan it at playback.
const RATE = 16000, TAU = 2 * Math.PI;
export function effect(context, name) {
  const buffer = context.createBuffer(1, name === "bee" ? RATE / 4 : RATE / 2, RATE);
  const samples = buffer.getChannelData(0);
  if (name === "bee") {
    // The flutter and all the overtones complete whole cycles at the seam.
    for (let i = 0; i < samples.length; i++) {
      const a = TAU * i / samples.length, wing = 50 * a + 0.7 * Math.sin(a) + 0.18 * Math.sin(7 * a);
      samples[i] = (0.86 + 0.14 * Math.sin(11 * a)) * (0.48 * Math.sin(wing) + 0.23 * Math.sin(2 * wing) +
        0.12 * Math.sin(3 * wing) + 0.09 * Math.sin(5 * wing) + 0.04 * Math.sin(8 * wing));
    }
    return buffer;
  }

  let seed = 170003;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const noise = () => 2 * random() - 1;
  // Short bursts of filtered noise for brushing foliage or grit underfoot.
  function brush(start, length, color, gain) {
    let low = 0, high = 0;
    const offset = Math.round(start * RATE);
    for (let i = 0; i < length * RATE; i++) {
      high += color * (noise() - high);
      low += 0.17 * color * (high - low);
      const u = i / (length * RATE);
      samples[offset + i] += gain * (high - low) * Math.min(1, u * 5) * (1 - u);
    }
  }
  if (name === "rustle") {
    brush(0, 0.49, 0.54, 0.31);
    for (let i = 0; i < 40; i++) {
      const start = random() * 0.35;
      brush(start, 0.014 + random() ** 2 * 0.13, 0.4 + 0.5 * random(), 0.38 * (1 - start * 2));
    }
    return buffer;
  }

  // Heel, then toe. Wood rings, brick clicks and soft ground absorbs the impact.
  for (const [delay, gain] of [[0, 1], [0.063, 0.6]]) {
    const offset = Math.round(delay * RATE);
    let thump = 0;
    for (let i = 0; i < 0.35 * RATE; i++) {
      const t = i / RATE, a = TAU * t;
      thump += 0.11 * (noise() - thump);
      const body = (0.28 * Math.sin(a * (83 + 52 * Math.exp(-42 * t))) + 0.55 * thump) * Math.exp(-30 * t);
      const impact = name === "wood" ? 0.21 * Math.sin(a * 205) * Math.exp(-18 * t) + 0.14 * Math.sin(a * 467) * Math.exp(-31 * t)
        : name === "brick" ? 0.24 * Math.sin(a * 690) * Math.exp(-111 * t) + 0.19 * noise() * Math.exp(-81 * t) : 0;
      samples[offset + i] += gain * Math.min(1, t * 900) * (body + impact);
    }
  }
  if (name !== "wood") for (let i = 0; i < 24; i++)
    brush(random() * 0.12, 0.024 + 0.07 * random(), name === "brick" ? 0.8 : 0.26, 0.15);
  return buffer;
}
