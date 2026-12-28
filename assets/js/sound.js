// The garden's sounds, heard only while playing. They follow the weather, the hour, the season and where you stand.
// Nothing is made or fetched before play starts with the volume up, and each file waits until it is first needed.
import { effect } from "./garden-effects.js";
import { BED, BEDS, FENCE, GLASS } from "./ascii/garden/plan.js";

const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const NAMES = ["rain", "glass", "wind", "crickets", "cicadas", "minmin", "birds", "thunder", "steps", "pluck"];
// Seconds in a loop. Each file has a little of its other end before and after, so a loop may start anywhere
// inside that spare part and still join up, however much silence a browser leaves at the start of an MP3.
const LOOPS = { rain: 12, glass: 9.6, wind: 14, crickets: 9.22, cicadas: 10 };
const SPARE = 0.1;
// Where each sound is in a file that holds several, with silence between: [start, length] in seconds
const CLIPS = {
  thunder: [[0.15, 9.5], [9.8, 9.5], [19.45, 9.5]], // the last is the farthest away
  birds: [[0.15, 2.7], [3, 2.3], [5.45, 2.55], [8.15, 2.7], [11, 3.4], [14.55, 3.6]], // two robins, two song sparrows, two house wrens
  minmin: [[0.15, 7.7], [8, 7.7], [15.85, 7.7]], // one cicada close by: min, min, min, miiin
  steps: [[0.1, 0.2], [0.4, 0.2], [0.7, 0.2], [1, 0.2]],
  pluck: [[0.1, 0.17], [0.37, 0.17], [0.64, 0.17]],
};
const LOUDEST = 0.8; // the master level at full volume
const EVERY = 100; // milliseconds between updates
const FOOTFALL = Math.PI / 5; // of the walk's stride

export const under = ({ x, z }) => Math.abs(x) < GLASS.half && z > GLASS.from && z < GLASS.to; // the greenhouse roof
export const onBricks = (at) => Math.abs(at.x) < 1 && at.z > FENCE.from && at.z < FENCE.to && !under(at);
export const loudness = (volume) => LOUDEST * volume ** 1.6; // even steps to the ear

// Side of the listener, softened when the source is almost underfoot.
function direction(roam, x, z) {
  const dx = x - roam.x, dz = z - roam.z, yaw = roam.yaw || 0;
  return 0.88 * (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(0.35, Math.hypot(dx, dz));
}

function landing({ x, y, z }) {
  if (!y) return Math.abs(x) < 0.98 + 0.05 * Math.sin(2.3 * z) || under({ x, z }) ? "brick" : "soil";
  for (const [cx, cz] of BEDS) {
    const rim = Math.min(BED.width - Math.abs(x - cx), BED.length - Math.abs(z - cz));
    if (rim >= -0.28) return rim < 0.06 ? "wood" : "soil";
  }
  return "soil";
}

// How loud and how bright everything should be. Fills in and returns to.
export function levels(air, hour, [spring, summer, autumn, winter], inside, to = {}) {
  const { rain, storm, snow, fog } = air, gust = clamp((Math.hypot(...air.breeze) - 0.9) / 13);
  const dry = clamp(1 - rain * 5), still = clamp(1 - (air.wind - 0.35) / 0.4);
  const dull = clamp(1 - 0.6 * snow - 0.4 * Math.max(0, fog - 0.4));
  to.rain = rain > 0.02 ? 0.15 + 0.65 * rain ** 1.3 : 0;
  to.rainFrom = 40 + 900 * (1 - rain) ** 2; // a drizzle is thin and soft
  to.rainUpTo = 4500 + 11500 * rain;
  to.glass = inside && rain > 0.02 ? 0.12 + 0.6 * rain : 0;
  to.wind = 0.9 * gust ** 0.8;
  to.windUpTo = 450 + 3000 * gust;
  to.outside = (inside ? 0.5 : 1) * (1 - 0.35 * snow - 0.2 * Math.max(0, fog - 0.4));
  to.outsideUpTo = inside ? 750 : 2500 + 15500 * dull ** 2;
  const day = clamp((hour - 5) / 0.8) * clamp((20.3 - hour) / 0.8), dawn = clamp(1 - Math.abs(hour - 6.5) / 2.5);
  to.birds = day * (0.7 + 0.5 * dawn) * (spring + 0.85 * summer + 0.35 * autumn + 0.05 * winter) * dry * still * (1 - storm) * (1 - 0.7 * snow) * (1 - 0.5 * fog);
  // Cicadas want a hot, dry day with some sun, and are loudest late in the afternoon
  const heat = clamp((hour - 9) / 2) * clamp((19.8 - hour) / 0.9) * (0.7 + 0.3 * clamp(1 - Math.abs(hour - 16.5) / 3));
  to.cicadas = 0.55 * heat * summer ** 2 * dry * (0.4 + 0.6 * still) * (1 - storm) * (1 - 0.7 * air.cover);
  to.birds *= 1 - 0.8 * to.cicadas; // they rest in the heat
  const night = Math.max(clamp((hour - 19.4) / 1.4), clamp((5.8 - hour) / 0.8));
  to.crickets = 0.62 * night * Math.sqrt(summer) * dry * (0.3 + 0.7 * still) * (1 - storm); // into early autumn, while some summer is left
  return to;
}

// Where the page says the files are, versions included. Pages without the list use the sibling folder.
function addresses() {
  const named = document.querySelector("script[data-sounds]")?.dataset.sounds.split(/\s+/) ?? [];
  return Object.fromEntries(NAMES.map((name) => {
    const url = named.find((path) => path.includes(`/${name}.mp3`));
    return [name, url ? new URL(url, document.baseURI) : new URL(`../sounds/${name}.mp3`, import.meta.url)];
  }));
}

const KEEP = "garden-sound";

export class Sound {
  constructor({ Context = globalThis.AudioContext ?? globalThis.webkitAudioContext, random = Math.random } = {}) {
    Object.assign(this, { Context, random, playing: false, hidden: false, volume: 0.5, muted: false });
    this.to = {};
    this.nearby = {}; // filled during the same pass that places plants, birds and bees
    this.buffers = {}; // name to its decoded sound, null while it is on the way, false after it failed
    this.loops = {};
    this.shots = new Set();
    this.last = {}; // the clip played last, by file
    this.eased = new Map(); // the value each setting is on its way to
    this.due = this.season = this.nextBird = this.nextCall = this.nextStrike = 0;
    this.lit = false;
    this.stride = 0;
    try {
      const kept = JSON.parse(localStorage.getItem(KEEP));
      if (kept?.volume > 0 && kept.volume <= 1) this.volume = kept.volume;
      this.muted = kept?.muted === true;
    } catch { /* private mode: start afresh */ }
  }
  get wanted() { return this.playing && !this.hidden && !this.muted; }
  get running() { return this.wanted && this.context?.state === "running"; }

  // Called whenever play starts or stops, or the page is hidden or shown
  play(playing, hidden = false) {
    if (playing === this.playing && hidden === this.hidden) return;
    if (playing && !this.playing) for (const name of NAMES) if (this.buffers[name] === false) delete this.buffers[name]; // try again
    Object.assign(this, { playing, hidden });
    this.follow();
  }
  set({ volume = this.volume, muted = false }) {
    Object.assign(this, { volume, muted });
    this.follow();
  }
  save() {
    try { localStorage.setItem(KEEP, JSON.stringify({ volume: this.volume, muted: this.muted })); } catch { /* see above */ }
  }
  // Browsers allow sound only after a tap, click or key. Phones may also stop it for a call, until the next one.
  gesture() { if (this.wanted && this.context?.state !== "running") this.follow(true); }

  follow(touched = navigator.userActivation?.hasBeenActive) {
    if (this.wanted) {
      clearTimeout(this.rest);
      this.rest = undefined;
      if (!this.context && (!touched || !this.open())) return;
      if (this.context.state !== "running") this.context.resume()?.catch(() => {}); // the next gesture tries again
      this.ease(this.master.gain, loudness(this.volume), this.started ? 0.12 : 0.7);
      this.started = true;
    } else if (this.context && this.started) {
      this.started = false;
      this.airborne = false;
      this.nearby.leaves = null;
      this.stopBee();
      this.ease(this.master.gain, 0, this.hidden ? 0.08 : 0.25);
      clearTimeout(this.rest);
      this.rest = setTimeout(() => this.sleep(), this.hidden ? 500 : 1600);
    }
  }
  open() {
    if (this.broken || !this.Context) return false;
    try {
      if (navigator.audioSession) navigator.audioSession.type = "ambient"; // on iPhones, plays along with someone's music
      const context = this.context = new this.Context({ latencyHint: "balanced" });
      this.master = this.gain(0, context.destination);
      const limiter = this.limiter = context.createDynamicsCompressor();
      for (const [name, value] of Object.entries({ threshold: -10, knee: 8, ratio: 14, attack: 0.004, release: 0.3 })) limiter[name].value = value;
      limiter.connect(this.master);
      this.mix = this.gain(1, limiter);
      this.outside = this.gain(1, this.mix);
      this.wall = this.filter("lowpass", 18000, this.outside);
      this.rainUpTo = this.filter("lowpass", 9000, this.wall);
      this.rainFrom = this.filter("highpass", 400, this.rainUpTo);
      this.windUpTo = this.filter("lowpass", 900, this.wall);
      this.into = { rain: this.rainFrom, glass: this.mix, wind: this.windUpTo, crickets: this.wall, cicadas: this.wall };
      return true;
    } catch (error) {
      this.broken = true;
      this.context?.close?.()?.catch?.(() => {});
      this.context = undefined;
      this.complain(error);
      return false;
    }
  }
  sleep() {
    this.rest = undefined;
    for (const shot of [...this.shots]) shot.stop();
    this.nextBird = this.nextCall = this.nextStrike = 0;
    this.lit = false;
    this.context.suspend()?.catch(() => {});
  }
  complain(error) {
    if (!this.complained) console.warn("Garden sound unavailable:", error);
    this.complained = true;
  }

  gain(value, to) {
    const node = this.context.createGain();
    node.gain.value = value;
    node.connect(to);
    return node;
  }
  filter(type, frequency, to) {
    const node = this.context.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = type === "lowpass" || type === "highpass" ? -3 : 0; // no peak at the edge
    node.connect(to);
    return node;
  }
  pan(value, to) {
    if (!this.context.createStereoPanner) return to;
    const node = this.context.createStereoPanner();
    node.pan.value = value;
    node.connect(to);
    return node;
  }
  // Every change is eased, and only real changes are sent
  ease(param, value, seconds) {
    const before = this.eased.get(param);
    if (before !== undefined && Math.abs(value - before) <= 0.01 * Math.abs(before)) return;
    this.eased.set(param, value);
    param.setTargetAtTime(value, this.context.currentTime, seconds);
  }

  // Returns the sound once it is here. Asks for it the first time.
  get(name) {
    if (name in this.buffers) return this.buffers[name];
    this.buffers[name] = null;
    this.fetch(name).then((buffer) => { this.buffers[name] = buffer; }, (error) => { this.buffers[name] = false; this.complain(error); });
    return null;
  }
  async fetch(name) {
    this.urls ??= addresses();
    const response = await fetch(this.urls[name]);
    if (!response.ok) throw new Error(`${response.status} for ${name}`);
    return this.context.decodeAudioData(await response.arrayBuffer());
  }

  // Two copies, half a loop apart, one to each side: wide, from a small file
  loop(name, level) {
    let loop = this.loops[name];
    const time = this.context.currentTime;
    if (level < 0.004) {
      if (!loop) return;
      this.ease(loop.gain.gain, 0, 0.4);
      loop.idle ??= time;
      if (time - loop.idle < 4) return;
      for (const source of loop.sources) source.stop(time);
      loop.gain.disconnect();
      this.eased.delete(loop.gain.gain);
      delete this.loops[name];
      return;
    }
    if (!loop) {
      const buffer = this.get(name);
      if (!buffer) return;
      const gain = this.gain(0, this.into[name]), length = LOOPS[name];
      const sources = [-0.75, 0.75].map((side, i) => {
        const source = this.context.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.loopStart = SPARE;
        source.loopEnd = SPARE + length;
        source.connect(this.pan(side, gain));
        source.start(time, SPARE + length * (0.5 * i + 0.4 * this.random()));
        return source;
      });
      loop = this.loops[name] = { gain, sources };
    }
    loop.idle = undefined;
    this.ease(loop.gain.gain, level, name === "glass" ? 0.17 : 0.4);
  }
  // A single looping wingbeat follows the loudest nearby bee.
  buzz(roam) {
    const { buzz, beeX, beeZ } = this.nearby;
    if (!(buzz > 0.005)) {
      this.stopBee();
      return;
    }
    if (!this.bee) {
      const source = this.context.createBufferSource(), pan = this.pan(0, this.wall);
      const gain = this.gain(0, pan);
      source.buffer = this.buffers.bee ??= effect(this.context, "bee");
      source.loop = true;
      source.connect(gain);
      source.start();
      this.bee = { source, gain, pan };
    }
    const { source, gain, pan } = this.bee;
    this.ease(gain.gain, 0.21 * buzz, 0.08);
    this.ease(source.playbackRate, 0.93 + 0.22 * buzz, 0.1);
    if (pan.pan) this.ease(pan.pan, direction(roam, beeX, beeZ), 0.065);
  }
  stopBee() {
    if (!this.bee) return;
    const { source, gain, pan } = this.bee;
    this.bee = undefined;
    this.ease(gain.gain, 0, 0.025);
    for (const param of [gain.gain, source.playbackRate, pan.pan]) this.eased.delete(param);
    source.onended = () => gain.disconnect();
    source.stop(this.context.currentTime + 0.14);
  }

  // Play a synthesized effect or a clip from a file, varying the take.
  shot(name, { clip, level, to = this.mix, delay = 0, rate = 1, side = 0, upTo, bird }) {
    const clips = CLIPS[name];
    const buffer = clips ? this.get(name) : (this.buffers[name] ??= effect(this.context, name));
    if (!buffer) return false;
    const source = this.context.createBufferSource(), pan = this.pan(side, to);
    const gain = this.gain(level, pan), first = upTo ? this.filter("lowpass", upTo, gain) : gain;
    if (bird && pan.pan) this.singer = { bird, pan: pan.pan };
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.connect(first);
    source.onended = () => {
      this.shots.delete(source);
      gain.disconnect();
      if (pan.pan && this.singer?.pan === pan.pan) this.singer = undefined;
      this.eased.delete(pan.pan);
    };
    this.shots.add(source);
    if (clips) {
      clip ??= Math.floor(this.random() * clips.length);
      if (clip === this.last[name]) clip = (clip + 1) % clips.length;
      this.last[name] = clip;
      const [start, length] = clips[clip];
      source.start(this.context.currentTime + delay, start - 0.02, length + 0.08);
    } else source.start();
    return true;
  }
  between(low, high) { return low + (high - low) * this.random(); }

  pluck() { if (this.running) this.shot("pluck", { level: this.between(0.4, 0.55), rate: this.between(0.88, 1.15), side: this.between(-0.15, 0.15) }); }
  thunder({ storm }) {
    const far = clamp(this.random() * (1.3 - 0.5 * storm));
    this.shot("thunder", {
      clip: far > 0.6 ? 2 : Math.floor(this.random() * 2), to: this.wall,
      level: (2.1 - 1.4 * far) * (0.5 + 0.5 * storm), upTo: 350 + 5000 * (1 - far) ** 2,
      delay: 0.4 + 4 * far, // each take rolls in for about 0.7 seconds before its peak
      rate: this.between(0.85, 1.08), side: this.between(-0.5, 0.5),
    });
  }

  // Called for every frame drawn while playing. Most of them return at once.
  update(now, state, play) {
    if (!this.running || !state.roam) {
      this.airborne = false;
      this.nearby.leaves = null;
      this.stride = state.roam?.stride ?? 0; // no catch-up footstep when sound resumes
      return;
    }
    const { roam } = state, leaves = this.nearby.leaves;
    this.nearby.leaves = null;
    if (leaves && now >= (this.nextRustle ?? 0)) {
      const distance = Math.hypot(leaves.x - roam.x, leaves.z - roam.z);
      if (distance < 4) {
        this.shot("rustle", { level: 0.34 * (1 - distance / 4), rate: this.between(0.82, 1.19), side: direction(roam, leaves.x, leaves.z) });
        this.nextRustle = now + 330;
      }
    }
    if (this.airborne && roam.vy === null) {
      this.shot(landing(roam), { level: 0.47, rate: this.between(0.92, 1.08) });
      this.stride = roam.stride; // landing replaces any coincident footstep
    }
    this.airborne = roam.vy != null;
    this.walk(roam);
    if (now < this.due) return;
    this.due = now + EVERY;
    this.buzz(roam);
    if (this.singer) {
      const { bird, pan } = this.singer;
      this.ease(pan, direction(roam, bird.x, bird.z), 0.08);
    }
    const { air } = play.weather, time = this.context.currentTime, inside = under(state.roam);
    if (now >= this.season) { this.seasons = play.seasons(); this.season = now + 1000; }
    const to = levels(air, state.hour, this.seasons, inside, this.to);
    this.ease(this.outside.gain, to.outside, 0.17);
    this.ease(this.wall.frequency, to.outsideUpTo, 0.17);
    this.ease(this.rainFrom.frequency, to.rainFrom, 0.5);
    this.ease(this.rainUpTo.frequency, to.rainUpTo, 0.5);
    this.ease(this.windUpTo.frequency, to.windUpTo, 0.5);
    this.loop("rain", to.rain);
    this.loop("glass", to.glass);
    this.loop("wind", to.wind);
    this.loop("crickets", to.crickets);
    this.loop("cicadas", to.cicadas * (0.72 + 0.28 * Math.sin(time * 0.21))); // the drone swells and sinks
    this.get("pluck"); // the first pick should be heard

    if (air.storm > 0.1) this.get("thunder");
    if (air.flash > 0 && !this.lit) this.thunder(air);
    this.lit = air.flash > 0;
    if (state.calm && air.storm > 0.15) { // no flashes to follow
      if (this.nextStrike && time >= this.nextStrike) { this.thunder(air); this.nextStrike = 0; }
      this.nextStrike ||= time + this.between(5, 20 - 8 * air.storm);
    }

    if (to.cicadas < 0.06) this.nextCall = 0;
    else if (!this.nextCall) { this.get("minmin"); this.nextCall = time + this.between(3, 9); this.calls = 0; }
    else if (time >= this.nextCall) { // the same one calls a few times from its tree, then rests
      if (!this.calls) { this.calls = Math.round(this.between(3, 5)); this.tree = { side: this.between(-0.8, 0.8), rate: this.between(0.96, 1.04), level: this.between(0.6, 1.3), upTo: this.between(6000, 12000) }; }
      const { side, rate, level, upTo } = this.tree;
      this.shot("minmin", { level: level * to.cicadas, side, rate, upTo, to: this.wall });
      this.nextCall = time + (--this.calls ? 7.3 / rate : this.between(14, 40));
    }

    if (to.birds < 0.02) this.nextBird = 0;
    else if (!this.nextBird) { this.get("birds"); this.nextBird = time + this.between(0.5, 3) / to.birds; }
    else if (time >= this.nextBird) {
      const { bird } = this.nearby;
      const near = bird ? 1 - Math.hypot(bird.x - roam.x, bird.z - roam.z) / 12 : this.random() ** 2;
      const side = bird ? direction(roam, bird.x, bird.z) : this.between(-0.85, 0.85);
      this.shot("birds", { level: 0.24 + 0.5 * near, upTo: 5000 + 9000 * near, to: this.wall, rate: this.between(0.94, 1.06), side, bird });
      this.nextBird = time + this.between(3, 10) / to.birds;
    }
  }
  walk(roam) {
    const previous = this.stride;
    this.stride = roam.stride;
    if (this.stride <= previous) return;
    // Give the recording time to arrive before the first foot lands.
    if (this.buffers.steps === undefined && onBricks(roam)) this.get("steps");
    const foot = Math.floor(this.stride / FOOTFALL);
    if (foot === Math.floor(previous / FOOTFALL) || !onBricks(roam)) return;
    this.shot("steps", { level: this.between(0.07, 0.1), upTo: this.between(2200, 3200), rate: this.between(0.85, 1), side: foot % 2 ? 0.12 : -0.12 });
  }

  // For the meter in the menu: the loudness of each pitch, low to high. False while there is nothing to hear.
  listen(on) {
    if (!this.context || on === Boolean(this.ear)) return;
    if (on) {
      this.ear = this.context.createAnalyser();
      this.ear.fftSize = 512;
      this.ear.smoothingTimeConstant = 0.75;
      this.mix.connect(this.ear);
    } else {
      this.mix.disconnect(this.ear);
      this.ear = undefined;
    }
  }
  hear(into) {
    if (!this.running) return false;
    this.listen(true);
    this.ear.getByteFrequencyData(into);
    return true;
  }
}
