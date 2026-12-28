import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import test from "node:test";
globalThis.location ??= { search: "" };
globalThis.document ??= { querySelector: () => null, baseURI: "https://garden.example/" };
const { levels, loudness, onBricks, Sound, under } = await import("../assets/js/sound.js");
const { bars } = await import("../assets/js/sound-menu.js");

const FILES = ["rain", "glass", "wind", "crickets", "cicadas", "minmin", "birds", "thunder", "steps", "pluck"];
const SUMMER = [0, 1, 0, 0], WINTER = [0, 0, 0, 1];
const calmAir = { rain: 0, storm: 0, wind: 0.1, snow: 0, fog: 0, cover: 0, flash: 0, breeze: [-0.3, 0] };
const sky = (changes = {}) => ({ ...calmAir, ...changes });
const settle = async () => { for (let i = 0; i < 5; i++) await new Promise(setImmediate); };

// Remembers what was asked of it, and stands in for the browser's audio.
class FakeContext {
  static made = [];
  constructor() { Object.assign(this, { state: "running", currentTime: 0, nodes: [], destination: {} }); FakeContext.made.push(this); }
  node(kind) {
    const param = () => ({ value: 0, sent: 0, setTargetAtTime(value) { this.value = value; this.sent++; } });
    const node = { kind, to: [], gain: param(), frequency: param(), Q: param(), pan: param(), playbackRate: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() };
    Object.assign(node, {
      connect: (other) => node.to.push(other), disconnect: () => { node.to = []; },
      start: (...at) => { node.started = at; }, stop: () => { node.stopped = true; node.onended?.(); }, getByteFrequencyData: (into) => into.fill(99),
    });
    this.nodes.push(node);
    return node;
  }
  createGain() { return this.node("gain"); }
  createBiquadFilter() { return this.node("filter"); }
  createStereoPanner() { return this.node("pan"); }
  createDynamicsCompressor() { return this.node("limiter"); }
  createBuffer(channels, length, sampleRate) {
    const samples = new Float32Array(length);
    return { channels, length, sampleRate, data: "", getChannelData: () => samples };
  }
  createBufferSource() { return this.node("source"); }
  createAnalyser() { return this.node("ear"); }
  async decodeAudioData(data) { return { data }; }
  async resume() { this.state = "running"; }
  async suspend() { this.state = "suspended"; }
}

function garden(t, { kept, broken, touched = true } = {}) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  FakeContext.made = [];
  const asked = [], store = new Map(kept ? [["garden-sound", kept]] : []);
  const give = (name, value) => { const was = Object.getOwnPropertyDescriptor(globalThis, name); Object.defineProperty(globalThis, name, { value, configurable: true, writable: true }); t.after(() => (was ? Object.defineProperty(globalThis, name, was) : delete globalThis[name])); };
  give("localStorage", { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) });
  give("navigator", { userActivation: { hasBeenActive: touched } });
  give("fetch", async (url) => { asked.push(url.pathname.match(/(\w+)\.mp3/)[1]); return broken ? { ok: false, status: 404 } : { ok: true, arrayBuffer: async () => url.pathname }; });
  const sound = new Sound({ Context: FakeContext, random: () => 0.5 });
  const state = { hour: 12, calm: false, roam: { x: 0, z: 8, stride: 0 } }, play = { weather: { air: sky() }, seasons: () => SUMMER };
  let now = 0;
  return {
    sound, state, play, asked, store,
    get context() { return FakeContext.made[0]; },
    playing(name) { return this.context.nodes.filter((node) => node.kind === "source" && node.started && !node.stopped && node.buffer.data.includes(`/${name}.mp3`)); },
    async run(seconds) {
      for (let i = 0; i < seconds * 10; i++) {
        now += 100;
        if (sound.context?.state === "running") sound.context.currentTime += 0.1;
        sound.update(now, state, play);
        await settle();
      }
    },
  };
}

test("rain, wind and the greenhouse set the levels", () => {
  const at = (changes, inside = false, hour = 12, seasons = SUMMER) => levels(sky(changes), hour, seasons, inside);
  const dry = at({}), drizzle = at({ rain: 0.12 }), downpour = at({ rain: 1 }), indoors = at({ rain: 1 }, true);
  assert.equal(dry.rain, 0);
  assert.ok(drizzle.rain > 0 && drizzle.rain < downpour.rain / 3);
  assert.ok(drizzle.rainUpTo < downpour.rainUpTo && drizzle.rainFrom > downpour.rainFrom);
  assert.equal(downpour.glass, 0);
  assert.ok(indoors.glass > 0.5 && indoors.outside < downpour.outside && indoors.outsideUpTo < 1000 && downpour.outsideUpTo > 10000);
  assert.equal(at({}, true).glass, 0);
  assert.ok(at({ breeze: [-9, 0] }).wind > at({ breeze: [-3, 0] }).wind && dry.wind === 0);
  const snowy = at({ snow: 1 });
  assert.ok(snowy.outside < dry.outside && snowy.outsideUpTo < dry.outsideUpTo);
  assert.ok(under({ x: 0, z: 20 }) && !under({ x: 0, z: 8 }) && !under({ x: 5, z: 20 }));
  assert.ok(onBricks({ x: 0.5, z: 8 }) && !onBricks({ x: 2, z: 8 }) && !onBricks({ x: 0, z: 20 }));
});

test("birds sing by day and crickets by night, in their seasons and in fair weather", () => {
  const at = (hour, seasons = SUMMER, changes = {}) => levels(sky(changes), hour, seasons, false);
  for (const hour of [6, 9, 13, 18]) assert.ok(at(hour).birds > 0.25 && at(hour).crickets === 0, hour);
  for (const hour of [0, 3, 22]) assert.ok(at(hour).birds === 0 && at(hour).crickets > 0.2, hour);
  assert.ok(at(8, WINTER).birds < 0.1 && at(8, WINTER).birds < at(8, [0, 0, 1, 0]).birds && at(8, [0, 0, 1, 0]).birds < at(8, [1, 0, 0, 0]).birds);
  assert.equal(at(23, WINTER).crickets, 0);
  assert.equal(at(9, SUMMER, { rain: 0.5 }).birds, 0);
  assert.equal(at(23, SUMMER, { rain: 0.5 }).crickets, 0);
  assert.equal(at(9, SUMMER, { wind: 0.9 }).birds, 0);
});

test("nothing is made or fetched before play, without a gesture, or with the volume off", async (t) => {
  const g = garden(t, { touched: false });
  await g.run(1);
  g.sound.gesture();
  assert.equal(FakeContext.made.length, 0); // reading
  g.sound.play(true);
  await g.run(1);
  assert.equal(FakeContext.made.length, 0); // the app starts playing by itself
  g.sound.set({ muted: true });
  g.sound.gesture();
  await g.run(1);
  assert.equal(FakeContext.made.length + g.asked.length, 0);
  g.sound.set({ volume: 0.4 });
  g.sound.gesture();
  await g.run(1);
  assert.equal(FakeContext.made.length, 1);
  assert.ok(g.asked.includes("pluck") && !["rain", "glass", "wind", "thunder", "crickets"].some((name) => g.asked.includes(name)));
});

test("each file is fetched once, when it is needed, and drumming starts under the glass", async (t) => {
  const g = garden(t);
  g.state.hour = 8; // too early for cicadas, whose drone never settles
  g.play.weather.air = sky({ rain: 0.8 });
  g.sound.play(true);
  await g.run(1);
  assert.equal(g.playing("rain").length, 2);
  assert.ok(!g.asked.includes("glass"));
  g.state.roam.z = 24;
  await g.run(1);
  assert.equal(g.playing("glass").length, 2);
  assert.ok(g.sound.wall.frequency.value < 1000);
  g.play.weather.air = sky();
  await g.run(6);
  assert.equal(g.playing("rain").length + g.playing("glass").length, 0); // stopped once unheard
  assert.equal(new Set(g.asked).size, g.asked.length);
  const sent = g.context.nodes.reduce((sum, node) => sum + node.gain.sent + node.frequency.sent, 0);
  await g.run(2);
  assert.equal(g.context.nodes.reduce((sum, node) => sum + node.gain.sent + node.frequency.sent, 0), sent); // settled
});

test("thunder follows a flash after a while, once, and is heard without flashes too", async (t) => {
  const g = garden(t);
  g.play.weather.air = sky({ rain: 0.8, storm: 0.8 });
  g.sound.play(true);
  await g.run(4);
  assert.equal(g.playing("thunder").length, 0);
  g.play.weather.air.flash = 0.7;
  await g.run(0.5);
  g.play.weather.air.flash = 0;
  await g.run(1);
  const [clap, ...more] = g.playing("thunder");
  assert.equal(more.length, 0);
  const delay = clap.started[0] - 4;
  assert.ok(delay > 0.4 && delay < 5, delay);
  g.state.calm = true;
  await g.run(16);
  assert.ok(g.playing("thunder").length >= 2);
});

test("songs come one at a time, and a pick and each step are heard", async (t) => {
  const g = garden(t);
  g.sound.play(true);
  await g.run(30);
  const songs = g.playing("birds");
  assert.ok(songs.length >= 2 && songs.length < 9, songs.length);
  for (let i = 1; i < songs.length; i++) assert.notEqual(songs[i].started[1], songs[i - 1].started[1]);
  g.sound.pluck();
  assert.equal(g.playing("pluck").length, 1);
  const walk = async (metres) => { for (let i = 0; i < metres * 5; i++) { g.state.roam.stride += 0.2 * 0.62; await g.run(0.1); } };
  await walk(2);
  const before = g.playing("steps").length;
  await walk(5);
  const steps = g.playing("steps").length;
  assert.ok(steps - before >= 4 && steps - before <= 6);
  g.state.roam.x = 3;
  await walk(5);
  assert.equal(g.playing("steps").length, steps);
});

test("brick movement loads footsteps before the first footfall without playing early", async (t) => {
  const g = garden(t);
  g.sound.play(true);
  await g.run(1);
  assert.ok(!g.asked.includes("steps"));
  g.state.roam.stride = 0.01;
  await g.run(0.1);
  assert.equal(g.asked.filter((name) => name === "steps").length, 1);
  assert.equal(g.playing("steps").length, 0);
  g.state.roam.stride = Math.PI / 5;
  await g.run(1);
  assert.equal(g.playing("steps").length, 1);
  g.state.roam.stride = 0; // a new walk
  await g.run(0.1);
  assert.equal(g.playing("steps").length, 1);
  assert.equal(g.asked.filter((name) => name === "steps").length, 1);
});

test("silent and off-path movement never loads footsteps or queues a late step", async (t) => {
  const g = garden(t);
  const at = async (stride) => { g.state.roam.stride = stride; await g.run(0.1); };
  g.sound.play(true);
  g.state.roam.x = 2;
  await at(1);
  g.state.roam.x = 0;
  g.state.roam.z = 24;
  await at(2);
  g.state.roam.z = 8;
  g.sound.set({ muted: true });
  await at(3);
  g.sound.set({ muted: false });
  g.sound.play(true, true);
  await at(4);
  g.sound.play(false);
  await at(5);
  g.sound.play(true);
  await at(5);
  assert.ok(!g.asked.includes("steps"));
  await at(5.01);
  assert.ok(g.asked.includes("steps"));
  assert.equal(g.playing("steps").length, 0);
  await at(5.1);
  assert.equal(g.playing("steps").length, 1);
});

test("a late footstep recording waits for the next footfall", async (t) => {
  const g = garden(t);
  g.sound.play(true);
  await g.run(1);
  let finish;
  t.mock.method(g.context, "decodeAudioData", (data) => new Promise(resolve => { finish = () => resolve({ data }); }));
  g.state.roam.stride = 0.01;
  await g.run(0.1);
  g.state.roam.stride = 0.7;
  await g.run(0.1);
  assert.equal(g.playing("steps").length, 0);
  finish();
  await g.run(0.2);
  assert.equal(g.playing("steps").length, 0);
  g.state.roam.stride = 1.3;
  await g.run(0.1);
  assert.equal(g.playing("steps").length, 1);
  assert.equal(g.asked.filter((name) => name === "steps").length, 1);
});

test("it fades out on pause, on leaving and when hidden, then rests until it is wanted again", async (t) => {
  const g = garden(t), level = () => g.sound.master.gain.value;
  g.sound.play(true);
  await g.run(1);
  for (const [playing, hidden] of [[false, false], [true, true]]) {
    assert.equal(level(), loudness(0.5));
    g.sound.play(playing, hidden);
    assert.equal(level(), 0);
    assert.equal(g.context.state, "running"); // still fading
    t.mock.timers.tick(2000);
    assert.equal(g.context.state, "suspended");
    const nodes = g.context.nodes.length;
    await g.run(2);
    assert.equal(g.context.nodes.length, nodes);
    g.sound.play(true, false);
    await settle();
    assert.equal(g.context.state, "running");
  }
  g.sound.play(false);
  g.sound.play(true); // back before the fade was over
  t.mock.timers.tick(5000);
  assert.equal(g.context.state, "running");
  assert.equal(FakeContext.made.length, 1);
});

test("a download that fails or a browser without sound is harmless, and says so once", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const g = garden(t, { broken: true });
  g.play.weather.air = sky({ rain: 1, storm: 1, flash: 0.5, breeze: [-9, 0] });
  g.sound.play(true);
  await g.run(3);
  g.sound.pluck();
  assert.equal(warn.mock.callCount(), 1);
  assert.equal(g.asked.filter((name) => name === "rain").length, 1);
  const without = new Sound({ Context: class { constructor() { throw new Error("no sound here"); } } });
  without.play(true);
  without.update(1e6, g.state, g.play);
  without.pluck();
  without.play(false);
});

test("the volume and mute are remembered", (t) => {
  const g = garden(t);
  assert.deepEqual([g.sound.volume, g.sound.muted], [0.5, false]);
  g.sound.set({ volume: 0.3, muted: true });
  g.sound.save();
  const next = new Sound({ Context: FakeContext });
  assert.deepEqual([next.volume, next.muted], [0.3, true]);
  for (const odd of ["nonsense", "null", '{"volume":7}', '{"volume":"loud"}']) {
    g.store.set("garden-sound", odd);
    assert.equal(new Sound({ Context: FakeContext }).volume, 0.5, odd);
  }
  localStorage.getItem = localStorage.setItem = () => { throw new Error("private"); };
  new Sound({ Context: FakeContext }).save();
});

test("the meter is written in characters and rises with the sound", () => {
  const count = (text) => text.split("=").length;
  const still = bars(27), quiet = bars(27, () => 0), loud = bars(27, () => 1);
  for (const text of [still, quiet, loud]) assert.match(text, /^(?:[= ]{27}\n){4}={27}$/);
  assert.ok(count(quiet) < count(still) && count(still) < count(loud));
});

test("the recordings are small, all credited, and named in both pages", () => {
  const notes = readFileSync("assets/sounds/README.md", "utf8");
  assert.ok(FILES.reduce((sum, name) => sum + statSync(`assets/sounds/${name}.mp3`).size, 0) < 900_000);
  for (const [page, up] of [["index.html", ""], ["garden/index.html", "../"]]) {
    const named = readFileSync(page, "utf8").match(/data-sounds="([^"]+)"/)[1].split(" ");
    assert.deepEqual(named, FILES.map((name) => `${up}assets/sounds/${name}.mp3`));
  }
  for (const name of FILES) assert.ok(notes.includes(`\`${name}.mp3\``), name);
  assert.ok(!/rel="preload"[^>]*\.mp3/.test(readFileSync("index.html", "utf8")));
});

test("cicadas drone on hot dry days only, and one calls a few times before it rests", async (t) => {
  const at = (hour, season = SUMMER, air = {}) => levels(sky(air), hour, season, false).cicadas;
  for (const hour of [11, 14, 17]) assert.ok(at(hour) > 0.15, hour);
  for (const hour of [0, 6, 21]) assert.equal(at(hour), 0, hour);
  for (const season of [WINTER, [1, 0, 0, 0], [0, 0, 1, 0]]) assert.equal(at(14, season), 0);
  assert.equal(at(14, SUMMER, { rain: 0.5 }), 0);
  assert.ok(at(14, SUMMER, { cover: 1 }) < 0.4 * at(14));
  const g = garden(t);
  g.state.hour = 15;
  g.sound.play(true);
  await g.run(60);
  assert.equal(g.playing("cicadas").length, 2);
  const calls = g.context.nodes.filter((node) => node.kind === "source" && node.started && node.buffer.data.includes("/minmin.mp3")).map((node) => node.started[0]);
  assert.ok(calls.length >= 4);
  assert.ok(calls.slice(1, 4).every((time, i) => time - calls[i] > 7 && time - calls[i] < 8));
  assert.ok(calls.length === 4 || calls[4] - calls[3] > 13);
});

test("bees and birds are audible behind the listener and swap ears when turning", async (t) => {
  const g = garden(t);
  const { sound, state } = g, { nearby } = sound;
  sound.play(true);
  state.hour = 8.3;
  Object.assign(state.roam, { x: 0, z: 13.3, yaw: 0, y: 0, vy: null, pace: [0, 0] });
  const { default: scene } = await import("../assets/js/ascii/scenes/garden.js");
  scene.play.setDate(new Date(2026, 6, 15));
  Object.assign(state, { nearby, time: 40, sky: [0, 1, 0, 0], halfWidth: 1.95, step: 0,
    date: new Date(2026, 6, 15), pointer: [0, 0], pitch: 0 });
  function draw(kind = "clear") {
    scene.play.weather.choose({ kind, strength: 0.8, wind: 0.15 });
    const view = scene.camera(state), uniforms = scene.uniforms(state, view);
    scene.cards.update(state);
    for (const visitor of scene.cards.wildlife) visitor.update(state, view, uniforms);
  }
  draw();
  await g.run(0.2);
  const first = sound.bee;
  assert.ok(first.gain.gain.value > 0 && first.pan.pan.value > 0);
  assert.ok(nearby.bird && nearby.bird.x < 0);
  sound.nextBird = 0.21;
  await g.run(0.2);
  assert.ok(sound.singer.pan.value < 0);
  state.roam.yaw = Math.PI;
  draw();
  await g.run(0.2);
  assert.equal(sound.bee, first);
  assert.ok(first.pan.pan.value < 0 && sound.singer.pan.value > 0);
  draw("storm");
  await g.run(0.2);
  assert.equal(sound.bee, undefined);
  assert.ok(first.source.stopped);
  assert.ok(!sound.eased.has(first.pan.pan));
  assert.equal(nearby.bird, null);
});

test("a landing replaces the step on that frame and uses the surface underfoot", async (t) => {
  const g = garden(t);
  const { sound, state: { roam } } = g;
  sound.play(true);
  let last = 0;
  for (const [x, y, z, surface] of [[0, 0, 3.4, "brick"], [1.03, 0.34, 3.4, "wood"],
    [2.15, 0.34, 3.4, "soil"], [4, 0, 3.4, "soil"], [0, 0, 22, "brick"]]) {
    Object.assign(roam, { x, y, z, vy: -2 });
    await g.run(0.1);
    const before = sound.shots.size;
    assert.equal(before, last);
    roam.vy = null;
    roam.stride++;
    await g.run(0.2);
    assert.equal(sound.shots.size, ++last);
    assert.equal([...sound.shots].at(-1).buffer, sound.buffers[surface]);
  }
  assert.equal(g.playing("steps").length, 0);
  assert.ok(!g.asked.some(name => ["soil", "wood", "brick"].includes(name)));
});

test("rustles are directional and limited, and muting prevents stale sounds", async (t) => {
  const g = garden(t);
  const { sound, state: { roam } } = g;
  sound.play(true);
  Object.assign(sound.nearby, { beeX: 1, beeZ: 8, buzz: 0.7 });
  for (let i = 0; i < 10; ++i) {
    sound.nearby.leaves = { x: -1, z: 8 };
    await g.run(0.1);
  }
  assert.equal(sound.shots.size, 3);
  for (const shot of sound.shots) {
    assert.equal(shot.buffer, sound.buffers.rustle);
    assert.ok(shot.to[0].to[0].pan.value < 0);
  }
  const bee = sound.bee;
  roam.vy = -1;
  await g.run(0.1);
  sound.set({ muted: true });
  assert.ok(bee.source.stopped);
  sound.nearby.leaves = { x: 1, z: 8 };
  await g.run(0.4);
  roam.vy = null;
  sound.set({ muted: false });
  await g.run(0.2);
  assert.equal(sound.shots.size, 3);
  assert.equal(sound.bee.source.buffer, bee.source.buffer);
  sound.play(true, true);
  assert.equal(sound.bee, undefined);
});

test("generated effects stay within range, are distinct and use bounded memory", async (t) => {
  const g = garden(t), { effect } = await import("../assets/js/garden-effects.js");
  g.sound.play(true);
  let bytes = 0;
  const clips = [];
  for (const name of ["bee", "rustle", "brick", "wood", "soil"]) {
    const data = effect(g.context, name).getChannelData(0);
    bytes += data.byteLength;
    assert.ok(data.every(v => Math.abs(v) < 1));
    assert.ok(data.some(v => Math.abs(v) > 0.1));
    assert.equal(data[0], 0);
    if (name !== "bee") assert.equal(data.at(-1), 0);
    if (name === "bee") assert.ok(Math.abs(data[1] + data.at(-1)) < 0.01);
    for (const clip of clips) assert.notDeepEqual(data, clip);
    clips.push(data);
  }
  assert.equal(bytes, 144000);
});

test("an ongoing song follows its bird to the next picket", async (t) => {
  const g = garden(t);
  const { sound, state } = g, { fenceBirds } = await import("../assets/js/ascii/garden/birds.js");
  const birds = fenceBirds(1.95);
  Object.assign(state, { nearby: sound.nearby, hour: 8.3, sky: [0, 1, 0, 0], halfWidth: 1.95 });
  Object.assign(state.roam, { x: 7, z: -7.2, yaw: Math.PI / 2 });
  const draw = time => {
    const { x, z } = state.roam;
    birds.update({ ...state, time }, { eye: [x, 1.42, z], target: [x + 1, 1.42, z] });
  };
  const { air } = await import("../assets/js/ascii/garden/weather.js");
  Object.assign(air, sky());
  sound.play(true);
  draw(0);
  await g.run(0.1);
  sound.nextBird = 0.15;
  await g.run(0.2);
  const { bird, pan } = sound.singer;
  assert.ok(pan.value < 0);
  state.roam.x = 7.64;
  draw(0.3); // the bird takes off
  state.roam.z = -5.5;
  draw(2);
  await g.run(0.1);
  assert.ok(bird.z > state.roam.z && pan.value < 0);
});
