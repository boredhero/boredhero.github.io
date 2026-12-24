// Shared by the painted fruit highlights and the scene's light-dependent shading.
export const MATERIAL_STRENGTH = 0.68;

export const MATERIAL_LIGHTING = `
vec3 safeUnit(vec3 v) { return v * inversesqrt(max(dot(v, v), 0.00001)); }

void shadeMaterial(vec3 q, vec3 rd, vec3 right, vec3 up, bool carded, bool ground, bool fence,
                   vec3 boardNormal, float fruitY, LampLight lamps, float sun, inout vec4 c) {
  bool blade = carded && (c.y == LEAFY || c.y == VEIN || c.y == DAB);
  bool bloom = carded && c.y == PETAL;
  bool fruit = carded && fruitY > 0.0 && (c.y == SKIN || c.y == BERRY || c.y == SEED);
  bool brick = ground && c.y == BRICK;
  bool wood = !carded && c.y == WOOD;
  if (!(blade || bloom || fruit || brick || wood)) return;

  // The bake gives us lamp colour and intensity. Approximate direction with a
  // continuous line above the path so highlights don't jump between bulbs.
  float rail = indoors(q) ? 2.15 : 1.05;
  vec3 bulb = safeUnit(vec3(rail * clamp(q.x, -1.0, 1.0) - q.x, 2.23 - q.y, 0.0));
  float lamp = lamps.baked / (0.34 + lamps.baked), pointer = 1.75 * lamps.lantern;
  vec3 light = safeUnit(sun * skyDirection + lamp * bulb + pointer * lamps.direction + vec3(0, 0.005, 0));
  float power = min(1.2, sun + 0.85 * lamp + pointer);
  const float amount = ${MATERIAL_STRENGTH};
  float gain = amount * power;

  if (blade || bloom) {
    float back = sun * max(0.0, dot(skyDirection, rd)) + lamp * max(0.0, dot(bulb, rd)) + pointer * max(0.0, dot(lamps.direction, rd));
    if (bloom) {
      float glow = amount * min(1.0, 0.18 * power + 0.94 * back);
      c.x *= 1.0 + 0.43 * glow * (1.0 - 0.74 * smoothstep(0.56, 1.0, c.x));
      dye.rgb *= mix(vec3(1), vec3(1.16, 1.055, 0.93), glow);
      dye.rgb = mix(dye.rgb, vec3(1.0, 0.86, 0.62), 0.15 * glow);
      return;
    }

    // The stroke angle and painted brightness describe the ridge of a leaf.
    float angle = 3.141593 * c.w;
    vec3 ridge = cos(angle) * right + sin(angle) * up;
    float glint = 1.0 - smoothstep(0.02, 0.50, abs(dot(safeUnit(light - rd), ridge)));
    glint *= smoothstep(0.20, 0.68, c.x) * (c.y == VEIN ? 1.0 : 0.78);
    float wax = gain * glint, transmission = amount * min(back, 1.0);
    c.x *= 1.0 + 0.32 * wax + 0.31 * transmission - 0.045 * gain;
    dye.rgb *= mix(vec3(1), vec3(1.18, 1.12, 0.73), transmission);
    dye.rgb = mix(dye.rgb, vec3(0.94, 1.0, 0.81), 0.21 * wax);
  } else if (fruit) {
    // Reconstruct a rounded surface from the two coordinates stored by finish().
    vec2 xy = vec2((0.5 - c.w) / 0.18, (fruitY - 0.5) * 2.5);
    vec3 normal = safeUnit(right * xy.x + up * xy.y - rd * sqrt(max(0.025, 1.0 - dot(xy, xy))));
    float facing = clamp(dot(normal, light), -1.0, 1.0);
    float spec = max(0.0, dot(normal, safeUnit(light - rd)));
    float gloss = smoothstep(0.84, 0.99, spec) * gain * (1.0 - 0.54 * smoothstep(0.58, 0.97, c.x));
    c.x *= 1.0 + gain * (0.34 * facing - 0.07);
    c.x += gloss * 0.26;
    dye.rgb *= 1.0 + 0.13 * gain * facing;
    dye.rgb = mix(dye.rgb, vec3(1, 0.96, 0.83), 0.43 * gloss);
  } else if (brick) {
    // Matte at shallow angles, preserving the filtered mortar pattern.
    float overhead = clamp(light.y, 0.0, 1.0);
    float grazing = 1.0 - smoothstep(0.0, 0.58, abs(rd.y));
    c.x *= 1.0 - gain * (0.065 + 0.15 * grazing + 0.09 * (1.0 - overhead));
    dye.rgb *= mix(vec3(1), vec3(1.025, 0.965, 0.935), gain);
  } else if (wood) {
    vec3 n = fence ? safeUnit(vec3(-rd.x, 0, -rd.z)) : boardNormal;
    float facing = max(0.0, dot(n, light));
    float grain = smoothstep(0.16, 0.71, c.x);
    c.x *= 1.0 + gain * (0.32 * facing - 0.18 + 0.075 * grain);
    dye.rgb *= mix(vec3(1), vec3(1.065, 1.015, 0.925), gain * grain);
  }
}`;
