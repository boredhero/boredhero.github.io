// Short scene pass for drivers that struggle to compile the full garden.
// The camera, card pass, weather, foliage lighting and walking geometry stay shared.
import { CARDS_IN_SCENE } from "../cards.js";
import { BED, BEDS, FENCE, GATE } from "./plan.js";
import { FOCAL } from "./play.js";
import { LAMPS } from "./light.js";
import { AIR } from "./storm.js";

const centers = BEDS.map(([x, z]) => `vec2(${x}, ${z})`).join(", ");

export const COMPACT_SCENE = /* glsl */ `
${CARDS_IN_SCENE}
${AIR}
${LAMPS}
uniform vec4 uSeason, uSunAt, uMoonAt, uPercy;
uniform float uPack, uNight;
uniform int uLoopStart; // zero by default, keeps loop counts dynamic on D3D
uniform vec3 uGlowLow, uGlowHigh;
uniform highp sampler3D uLight, uLampOnly;
const vec2 beds[${BEDS.length}] = vec2[](${centers});
const vec3 halfBed = vec3(${BED.width}, ${BED.height / 2}, ${BED.length});

vec4 horizon(vec3 ray) {
  float az = atan(ray.x, ray.z), y = max(0.0, ray.y);
  vec2 p = vec2(az, y);
  float ridge = 0.04 + 0.08 * noise(vec2(az * 8.0, 2)) + 0.045 * noise(p * 54.0);
  if (ray.y < ridge) {
    dye = vec4(dayNight(vec3(0.28,0.56,0.42), vec3(0.2,0.28,0.52), vec3(0.5,0.32,0.52)), 0.94);
    return vec4(0.18 + 0.3 * noise(p * 70.0), FLOW_GRASS, 0.0, 0.24);
  }
  float up = smoothstep(0.0, 0.65, y);
  vec2 drift = ray.xz / (y + 0.25) * 2.0 - uCarried * 0.02;
  float curl = noise(drift + noise(drift * 1.8 + uTime * 0.02));
  float cloud = smoothstep(0.76, 1.02, curl + uAir.x * 0.85);
  vec3 blue = dayNight(mix(vec3(0.86,0.95,1),vec3(0.27,0.55,0.96),up),
    mix(vec3(0.44,0.44,0.84),vec3(0.23,0.3,0.73),up), mix(uGlowLow,uGlowHigh,up));
  vec3 grey = mix(vec3(0.96),vec3(0.48,0.51,0.7),0.55 * uNight + 0.4 * uGale.x);
  dye = vec4(mix(blue, grey, cloud), 0.96);
  vec4 c = vec4(0.18 + 0.31 * curl + 0.3 * uSky.y, FLOW_SKY, 0.0, 0.09 * sin(az * 12.0 + curl * 6.0));
  bool night = uSunAt.y < -1.0;
  vec4 disc = night ? uMoonAt : uSunAt;
  vec2 d = (p - vec2(disc.x, atan(disc.y))) / disc.z;
  float r = length(d);
  if (r < 1.0) {
    float phase = disc.w * 6.28318;
    float lit = night ? step(0.0, dot(vec2(d.x, sqrt(max(0.0,1.0-r*r))),vec2(sin(phase),-cos(phase)))) : 1.0;
    dye.rgb = mix(blue, night ? vec3(1,0.98,0.89) : vec3(1,0.81,0.42), lit);
    c = vec4(0.18 + lit * (0.64 + 0.17 * curl), LIGHT, 0.1, 0);
  } else if (night && hash(floor(p * 160.0)) > 0.992 && cloud < 0.45) {
    dye.rgb = vec3(1,0.95,0.72);
    c = vec4(0.85, SPARK, 0, 0);
  }
  c.x += 0.26 * exp(-r) + 0.5 * uAir.w;
  return c;
}

vec4 scene(vec2 p) {
  vec3 f = normalize(uTarget - uEye), right = normalize(cross(vec3(0,1,0),f));
  vec3 ray = normalize(right * p.x + cross(f,right) * p.y + f * ${FOCAL} + vec3(1e-5));
  float best = cardAt(ray, f);
  vec4 c = cardInk();
  dye = vec4(cardColor().rgb, 0.95);
  float pad = cellHeight() * 0.5 / ${FOCAL};
  bool floorHit = false;
  float t = -uEye.y / ray.y;
  if (t > 0.0 && t < min(best, 70.0)) {
    best = t;
    floorHit = true;
    vec3 q = uEye + t * ray;
    float grain = noise(q.xz * 15.0);
    bool path = abs(q.x) < 0.98 || indoors(q);
    if (path) {
      vec2 k = q.xz * vec2(3.6,7);
      k.x += 0.5 * mod(floor(k.y),2.0);
      vec2 edge = abs(fract(k) - 0.5);
      float joint = step(0.446,max(edge.x,edge.y)) * (1.0-smoothstep(4.0,15.0,t));
      c = vec4(0.38 + 0.36 * hash(floor(k)) + 0.12 * grain - 0.23 * joint, BRICK, 0, 0);
      dye.rgb = mix(vec3(0.87,0.49,0.38), vec3(0.88,0.76,0.7), joint);
      if (!indoors(q) && uAir.y * noise(q.xz * 2.2) > 0.42) {
        c = vec4(0.42 + 0.25 * grain, WATER, 0, 0);
        dye.rgb = vec3(0.59,0.71,0.96);
      }
    } else {
      c = vec4(0.28 + 0.45 * grain, FLOW_GRASS, 0, 0.22 + 0.08 * sin(q.z + uTime));
      dye.rgb = mix(vec3(0.48,0.81,0.36),vec3(0.92,0.58,0.24),uSeason.z);
    }
    if (!indoors(q) && max(uPack, uSeason.w) + 0.25 * grain > (path ? 1.12 : 0.64)) {
      c = vec4(0.78 + 0.2 * grain, SNOW, 0, 0);
      dye.rgb = vec3(0.88,0.92,1);
    }
  }

  // Find the nearest board before spending any work on its surface.
  int hit = -1;
  vec3 inv = 1.0 / ray, extent = abs(inv) * halfBed;
  if (ray.y < 0.0) for (int i = uLoopStart; i < ${BEDS.length}; i++) {
    vec3 mid = (vec3(beds[i].x,halfBed.y,beds[i].y) - uEye) * inv;
    vec3 a = mid - extent, b = mid + extent;
    float near_ = max(a.x,max(a.y,a.z));
    if (near_ > 0.0 && near_ < best && near_ <= min(b.x,min(b.y,b.z))) {
      hit = i;
      best = near_;
    }
  }
  if (hit >= 0) {
    vec3 q = uEye + ray * best;
    vec2 rim = halfBed.xz - abs(q.xz - beds[hit]);
    bool top = q.y > ${BED.height} - 0.001;
    floorHit = top;
    if (top && min(rim.x,rim.y) > 0.06) {
      c = vec4(0.25 + 0.32 * noise(q.xz * 16.0), SOIL, 0, 0);
      dye.rgb = vec3(0.69,0.45,0.34);
    } else {
      float grain = noise(vec2((q.x+q.z) * 3.0,q.y * 65.0));
      c = vec4(0.38 + 0.38 * grain - 0.26 * step(abs(q.y-halfBed.y),0.009),WOOD,0,0);
      dye.rgb = vec3(0.86,0.65,0.46);
    }
    if (top && !indoors(q) && max(uSeason.w,uPack) > 0.48) {
      c = vec4(0.86,SNOW,0,0);
      dye.rgb = vec3(0.87,0.95,1);
    }
  }

  // Pickets, greenhouse bars and the two slopes of its transparent roof.
  float glassAt = 1e6;
  for (int i = uLoopStart; i < 10; i++) {
    bool fence = i < 4, end = i % 4 < 2, roof = i >= 8;
    float side = i % 2 == 0 ? -1.0 : 1.0;
    float wall = fence ? (side < 0.0 ? ${FENCE.from} : ${FENCE.to}) : (side < 0.0 ? GLASS_FROM : GLASS_TO);
    t = roof ? (4.0 - uEye.y - 0.423 * side * uEye.x) / (ray.y + 0.423 * side * ray.x)
      : end ? (wall - uEye.z) / ray.z : (side * (fence ? ${FENCE.half} : GLASS_HALF) - uEye.x) / ray.x;
    if (t <= 0.05 || t >= best) continue;
    vec3 q = uEye + t * ray;
    float run = end ? q.x : q.z;
    if (fence) {
      if (q.y > 1.05 || q.y < 0.0 || (i == 1 && abs(q.x) < ${GATE})) continue;
      if (end ? abs(q.x) > ${FENCE.half} : (q.z < ${FENCE.from} || q.z > ${FENCE.to})) continue;
      float slat = abs(fract(run / 0.24)-0.5);
      if ((slat > 0.29 || q.y > 1.04 - slat*0.32) && min(abs(q.y-0.3),abs(q.y-0.75)) > 0.04) continue;
    } else {
      if (abs(q.x) > GLASS_HALF + 0.001 || q.z < GLASS_FROM - 0.001 || q.z > GLASS_TO + 0.001 ||
          q.y > 4.001 - 0.423 * abs(q.x) || (roof && side * q.x < 0.0) || (end && abs(q.x) < 0.95 && q.y < 2.25)) continue;
      float frame = min(abs(fract(run + 0.5)-0.5), abs(fract((roof ? q.x : q.y) + 0.5)-0.5));
      if (q.y > 0.45 && frame > 0.035) { glassAt = min(t,glassAt); continue; }
    }
    best = t;
    floorHit = false;
    c = vec4(0.58 + 0.19 * hash(vec2(floor(run * 4.0),1)), WOOD, 0, 0);
    dye.rgb = fence ? vec3(0.91,0.82,0.78) : vec3(0.47,0.63,0.57);
  }

  t = (52.5 - uEye.z) / ray.z;
  vec3 house = uEye + ray * t;
  if (t > 0.0 && t < best && abs(house.x) < 4.6 && house.y < 5.4 - abs(house.x)*0.5) {
    best = t;
    floorHit = false;
    bool roof = house.y > 3.0, door = abs(house.x) < 0.69 && house.y < 2.35;
    vec2 windowAt = abs(vec2(abs(house.x)-2.2,house.y-1.58));
    bool lit = max(windowAt.x,windowAt.y) < 0.6 && min(windowAt.x,windowAt.y) > 0.06;
    c = vec4(lit ? 1.0 : 0.61, lit ? LIGHT : roof ? ROOF : WOOD, 0, 0);
    dye.rgb = lit ? vec3(1,0.77,0.3) : roof || door ? vec3(0.57,0.32,0.37) : vec3(0.89,0.76,0.53);
  }

  // Hang the bulbs from the same curve as lampAt, supported every four bulbs.
  for (int i = 0; i < 2; i++) {
    t = ((i == 0 ? -1.05 : 1.05) - uEye.x) / ray.x;
    if (t < 0.3 || t > min(best,22.0)) continue;
    vec3 q = uEye + t * ray;
    if (growLamp(q.z) || q.z < LAMPS_FROM || q.z > LAMPS_TO) continue;
    float width = max(0.019, pad * t * 0.55 / max(abs(ray.x), 0.05));
    bool post = abs(mod(q.z + 2.3,4.6) - 2.3) < width && q.y < 2.36 && q.y > 0.0;
    float wire = lampAt(q.z,1.0).y + 0.06;
    if (!post && abs(q.y - wire) > pad * t) continue;
    best = t;
    floorHit = false;
    c = vec4(post ? 0.62 : 0.5, post ? WOOD : SOLID, 0.1, 0);
    dye.rgb = vec3(0.86,0.68,0.58);
  }

  if (best > 1000.0) c = horizon(ray);
  else if (c.y != EYE && c.y != LIGHT && c.y != SPARK) {
    vec3 q = uEye + best * ray;
    vec3 uv = onMap(q - ray * 0.08);
    vec3 light = mix(textureLod(uLight,uv,0.0).rgb,textureLod(uLampOnly,uv,0.0).rgb,uNight);
    light *= light * 2.0;
    if (floorHit) c.x *= 0.52 + 0.48 * smoothstep(0.08,0.5,length(q.xz-uPercy.xz));
    c.x *= mix(1.05,0.44,uNight) + dot(light,vec3(0.3,0.5,0.2)) + uAir.w * 0.65;
    dye.rgb *= mix(vec3(1),vec3(0.68,0.71,1),uNight) + light * 0.7;
  }
  float halo = 0.0;
  vec3 glow = vec3(1,0.78,0.44);
  for (int i = uLoopStart; i < 26; i++) {
    float z = (floor(uEye.z / LAMP_GAP) + sign(ray.z) * (float(i/2)-1.0) + 0.5) * LAMP_GAP;
    if (z < LAMPS_FROM || z > LAMPS_TO) continue;
    float side = i % 2 == 0 ? -1.0 : 1.0;
    vec3 v = lampAt(z,side) - uEye;
    t = dot(v,ray);
    if (t < 0.1 || t > best) continue;
    float d = length(v-ray*t) / max(0.058,pad*t);
    if (d >= 3.6) continue;
    vec3 bulb = bulbColor(z,side);
    float shine = exp(-0.55 * d * d) * uNight;
    if (shine > halo) { halo = shine; glow = bulb; }
    if (d < 1.0) { best = t; c = vec4(1.0-0.35*d,LIGHT,0.3,0); dye.rgb = mix(vec3(1,0.97,0.86),bulb,d); }
  }
  c.x += 0.5 * halo;
  dye.rgb = mix(dye.rgb,glow,halo);
  if (glassAt < best) dye.rgb = mix(dye.rgb,vec3(0.56,0.84,1),0.18);
  float fog = 1.0 - exp(-min(best,45.0) * uAir.z * 0.16);
  dye.rgb = mix(dye.rgb,mix(vec3(0.84,0.86,1),vec3(0.36,0.38,0.58),uNight),fog);
  c.x = mix(c.x,0.45,fog);
  away = best;
  return c;
}`;
