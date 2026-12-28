// Side fences only. Each bird holds its landing place from the moment it crouches.
import { FENCE } from "./plan.js";
import { air } from "./weather.js";
import { fragment, vertex } from "./draw/birds.js";

const CARDINAL = 0, BLUEBIRD = 1, SPARROW = 2;
const roosts = [ // side, picket number, species, direction along the fence
  [1, -28, SPARROW, 1], [1, 27, CARDINAL, -1], [1, 24, BLUEBIRD, 1],
  [1, 82, SPARROW, 1], [1, 149, BLUEBIRD, -1], [1, 185, CARDINAL, 1],
  [-1, -45, BLUEBIRD, 1], [-1, 1, CARDINAL, 1], [-1, 45, SPARROW, -1],
  [-1, 106, BLUEBIRD, 1], [-1, 166, SPARROW, -1], [-1, 169, SPARROW, 1],
];
const along = i => (i + 0.5) * 0.24; // centre of the same picket as in scenes/garden.js
const CROUCH = 0.16, LAND = 0.15;

function leave(bird, flock, time, dz) {
  const away = dz < 0 ? -1 : 1;
  for (const step of [14, 9, -14, -9, 20, -20]) {
    const to = bird.at + step * away, z = along(to);
    if (z < FENCE.from + 0.4 || z > FENCE.to - 0.4) continue;
    // Don't land on a neighbour or pass through another flight.
    const low = Math.min(to, bird.at) - 2, high = Math.max(to, bird.at) + 2;
    if (flock.some(b => {
      if (b === bird || b.side !== bird.side) return false;
      if (b.at === b.to) return Math.abs(b.at - to) < 3;
      return Math.min(b.at, b.to) <= high && Math.max(b.at, b.to) >= low;
    })) continue;
    bird.to = to;
    bird.start = time;
    bird.duration = Math.abs(step) * 0.082;
    bird.dir = Math.sign(to - bird.at);
    return;
  }
}

export function fenceBirds(focal) {
  const flock = roosts.map(([side, at, species, dir]) => ({ side, at, species, dir, to: at, start: 0, duration: 0 }));
  const poses = new Float32Array(8 * flock.length);
  let last;
  return {
    vertex: vertex(flock.length), fragment, poses, count: 0,
    update({ time, sky, calm, halfWidth, nearby }, { eye, target }) {
      const moving = !calm && time > last;
      last = time;
      this.count = 0;
      if (nearby) nearby.bird = null;
      let closest = 12 ** 2;
      if (sky[3] > 0.5 || air.rain > 0.25 || air.snow > 0.5 || air.storm > 0.1) return;
      const dx = target[0] - eye[0], dz = target[2] - eye[2], flat = Math.hypot(dx, dz);
      const fx = dx / flat, fz = dz / flat;
      // Allow for a high jump and for reflections below the ground when looking down.
      const dy = target[1] - eye[1], tilt = Math.abs(dy) / Math.hypot(flat, dy);
      const half = halfWidth / focal;
      for (const bird of flock) {
        const x = bird.side * FENCE.half - eye[0];
        if (bird.at !== bird.to && (calm || time >= bird.start + CROUCH + bird.duration + LAND)) bird.at = bird.to;
        const z = along(bird.at) - eye[2];
        if (moving && bird.at === bird.to && x * x + z * z < 1) leave(bird, flock, time, z);

        const age = time - bird.start, flying = bird.at !== bird.to;
        // Decide touchdown at the same precision as the vertex shader.
        const t = flying ? Math.fround(Math.min(1, Math.max(0, (age - CROUCH) / bird.duration))) : 0;
        const here = z + t * (along(bird.to) - along(bird.at));
        if (nearby) {
          // An ongoing song follows its bird through a flight and behind the listener.
          bird.x = bird.side * (FENCE.half + (flying ? 0.38 * Math.sin(t * Math.PI) : 0));
          bird.z = eye[2] + here;
          if (!flying && x * x + here * here < closest) {
            closest = x * x + here * here;
            nearby.bird = bird;
          }
        }
        const deep = fx * x + fz * here;
        if (deep < -0.5 || x * x + here * here > 16 * 16) continue;
        if (Math.abs(fz * x - fx * here) > (deep + (eye[1] + 2.5) * tilt) * half + 0.8) continue;
        const dip = !flying ? 0 : t === 0 ? Math.sin(Math.PI * age / CROUCH)
          : t === 1 ? 0.6 * Math.sin(Math.PI * (age - CROUCH - bird.duration) / LAND) : 0;
        const i = 8 * this.count++;
        // At touchdown the wings fold and the shader draws at the first picket.
        // Keep reserving the route until the landing dip has finished.
        poses[i] = t === 1 ? bird.to : bird.at;
        poses[i + 1] = bird.to;
        poses[i + 2] = bird.side;
        poses[i + 3] = t;
        poses[i + 4] = bird.species;
        poses[i + 5] = -bird.dir * bird.side;
        poses[i + 6] = dip;
        poses[i + 7] = calm ? 0 : time;
      }
    },
  };
}
