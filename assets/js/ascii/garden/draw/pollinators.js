// A sprite row in two 32-bit words, one nibble per character. Fold the
// butterfly's two mirrored wings around its body. The bee only lifts its wings.
import { LIMIT, POLLINATOR } from "../pollinators.js";

const wing = [
  "        *##*",
  "    *##OO#*#",
  "  ##YYO#OO##",
  " #YOOO#OO#*#",
  "#YOO##OOO##",
  "#O##ROO##*",
  "###RR###",
  "#YOO#OO##",
  " #YO#RO#*#",
  " #RO#RO##",
  "  #R#O#*",
  "   #*##",
];
const bee = [
  "  000   00",
  " 0  o0 0 o0",
  " 0ooo0oo0",
  "  oooooo",
  "   ##Y##Y###",
  "  #YY##YY##*#",
  "###YY##YY####",
  "  ##Y##YY###",
  "    #  # #",
];
function rows(name, art) {
  const word = (row) => row.split("").reduce((n, c, i) => n + " #*OYRo0".indexOf(c) * 16 ** i, 0);
  return `const uvec2 ${name}[${art.length}] = uvec2[](${art.map((s) => `uvec2(${word(s.slice(0, 8))}u,${word(s.slice(8))}u)`).join(",")});`;
}

export const uniforms = `uniform float uPx;
uniform vec2 uFlights[${LIMIT * 3}];`;
export const flight = `
  if (kind == ${POLLINATOR}) {
    int i = gl_InstanceID * 3;
    vec3 off = vec3(uFlights[i], uFlights[i + 1].x) - uEye;
    float deep = dot(off, ahead);
    if (deep < 0.24) return;
    float species = uFlights[i + 1].y;
    vAway = length(off);
    vMiddle = vec2(dot(off, aside), dot(off, above)) * uFocal * uScale / deep + uCenter;
    float w = max(0.8 * uPx, pixels(species == 2.0 ? 0.011 : 0.009, deep));
    vec2 cell = vec2(w, 1.65 * w);
    vShape = vec4(uKind, species, uFlights[i + 2]);
    vTone = vec4(cell, smoothstep(0.24, 0.45, deep), 0.0);
    vOnto = vec4(0);
    vec2 reach = (species == 2.0 ? vec2(12.5, 6.0) : vec2(6.5, 6.0)) * cell;
    gl_Position = vec4((vMiddle + q * reach) / uCanvas * 2.0 - 1.0, 0.0, 1.0);
    return;
  }`;

export const insect = (at) => `
  if (kind == ${POLLINATOR}) {
    ${rows("wing", wing)}
    ${rows("bee", bee)}
    vec2 pos = d / vTone.xy, grid = floor(pos + vec2(0.5, 0.0));
    bool monarch = vShape.y == 2.0;
    float flap = vShape.z;
    int col, row = 5 - int(grid.y);
    uvec2 pattern;
    if (monarch) {
      col = int(floor((abs(grid.x) - 1.0) / (0.35 + 0.65 * flap)));
      if (col >= 12 || row < 0 || row >= 12) discard;
      pattern = wing[row];
      if (col < 0) {
        if (row < 2 || row > 10) discard;
        pattern = uvec2(1u); col = 0;
      }
    } else {
      col = 6 + int(grid.x * vShape.y);
      if (row < 4) row = 4 - int(ceil(float(4 - row) / (0.5 + 0.5 * flap)));
      if (row < 0 || row >= 9 || col < 0 || col >= 13) discard;
      pattern = bee[row];
    }
    uint code = (pattern[col / 8] >> uint((col % 8) * 4)) & 15u;
    if (code == 0u) discard;
    vec3 shade = code == 1u ? vec3(0.18, 0.09, 0.21) : code == 2u ? vec3(1.0, 1.0, 0.87) :
      code == 3u ? vec3(1.0, 0.57, 0.12) : code == 4u ? vec3(1.0, 0.86, 0.25) :
      code == 5u ? vec3(1.0, 0.29, 0.13) : code == 6u ? vec3(0.53, 0.83, 1.0) : vec3(0.88, 1.0, 1.0);
    int glyph = code == 1u ? ${at("s")} : code == 2u ? ${at("@")} : code == 4u ? ${at("&")} : code == 7u ? ${at("o")} : ${at("8")};
    float ink = letter(glyph, (fract(pos + vec2(0.5, 0.0)) - 0.5) * vec2(0.52, 0.88), vTone.y * 1.14);
    float alpha = uShown * vTone.z * vShape.w;
    outColor = vec4(min(shade * (0.46 + ink * 0.84), 1.0) * alpha, alpha);
    return;
  }`;
