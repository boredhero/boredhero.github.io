// The gap between the greenhouse and the pumpkin row is a clear run all
// the way to either side fence, even when the crops are full grown.
import { FENCE, GLASS } from "./plan.js";
import { air } from "./weather.js";
import { fragment, vertex } from "./draw/fox.js";

const Z = GLASS.to + 0.78, EDGE = FENCE.half - 1.08, REST = -0.08;
const clamp = x => Math.max(0, Math.min(1, x));

export function autumnFox(focal) {
  const poses = new Float32Array(12), contact = new Float32Array(4);
  let x = REST, goal = x, start = x, since = 0, last;
  return {
    vertex, fragment, poses, count: 0,
    update({ time, calm, hour, halfWidth }, { eye, target }, uniforms) {
      this.count = 0;
      contact[3] = 0;
      uniforms.uFox = contact;
      const moving = !calm && time > last;
      last = time;
      if (uniforms.uSeason[2] < 0.45 || air.rain > 0.28 || air.storm > 0.1 || air.snow > 0.1) {
        x = start = goal = REST;
        return;
      }
      const dx = eye[0] - x, dz = eye[2] - Z;
      if (Math.abs(dz) > 23) { // return to the path out of sight
        x = start = goal = REST;
        return;
      }
      const cat = uniforms.uPercy;
      const catNear = (cat[0] - x) ** 2 + (cat[2] - Z) ** 2 < 0.85 ** 2;
      const close = dx * dx + dz * dz < 1.52 ** 2;
      if (moving && x === goal && (close || catNear)) {
        // Run away from whoever came too near. At the fence, return to the path.
        goal = x === REST ? ((catNear ? cat[0] : eye[0]) < x ? EDGE : -EDGE) : REST;
        start = x;
        since = time;
      }
      let run = 0, stride = 0;
      if (x !== goal) {
        const span = Math.abs(goal - start), travelled = calm ? span : Math.min(span, Math.max(0, time - since) * 3.2);
        run = clamp(Math.min(travelled, span - travelled) / 0.48);
        stride = travelled * 7.8;
        x = travelled === span ? goal : start + Math.sign(goal - start) * travelled;
      }

      const fx = target[0] - eye[0], fz = target[2] - eye[2], flat = Math.hypot(fx, fz);
      const ahead = ((x - eye[0]) * fx - dz * fz) / flat;
      const across = ((x - eye[0]) * fz + dz * fx) / flat;
      const dy = target[1] - eye[1], tilt = Math.abs(dy) / Math.hypot(flat, dy);
      if (ahead < -1 || ahead > 22 || Math.abs(across) > (ahead + (eye[1] + 1) * tilt) * halfWidth / focal + 1.1) return;
      const t = calm ? 0 : time;
      // The card faces the eye. Turning the camera in place leaves its axis alone.
      const facing = (goal - start) * (Z - eye[2]) < 0 ? -1 : 1;
      // Rest through the middle of the day, one ear still listening for Percy.
      const alert = Math.max(run, clamp((Math.abs(hour - 13) - 1) / 2), clamp((3.4 - Math.hypot(dx, dz)) / 1.4));
      const wind = clamp(air.wind * 1.8);
      poses.set([x, Z, facing, run, stride, alert, wind, t,
        Math.sin(t * 0.94), Math.sin(t * 2.2), Math.sin(t * 3.1), Math.cos(t * 4.1)]);
      contact.set([x, Z, facing, 1 - 0.6 * run]);
      this.count = 1;
    },
  };
}
