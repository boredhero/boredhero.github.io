// Small card programs for drivers that struggle with the detailed layered drawings.
// Keep the full pose, card and picking inputs. The silhouettes use just one pass.
import { GAIT, outlines } from "./percy.js";

const base = /* glsl */ `
bool tooClose() {
  float d = 1.0 / gl_FragCoord.w;
  return d < 0.65 && hash(gl_FragCoord.xy) > smoothstep(0.35, 0.65, d);
}
const vec3 cream = vec3(1,.94,.82), rose = vec3(1,.3,.38), gold = vec3(1,.8,.28);
`;

export const COMPACT_PERCY = /* glsl */ `
${base}
${GAIT}
${outlines}
uniform vec4 uPercy, uPercyState, uPercyLook, uPercyMore, uPercyMood;
uniform float uHoliday, uPercySize;
bool draw(vec2 q, float pad, out vec4 ink, out vec4 color, out int part) {
  part = 0;
  if (tooClose()) return false;
  pad /= uPercySize;
  int pose = int(uPercy.w + .5);
  q.x *= uPercyState.x;
  bool sleep_ = pose == 2 || pose == 6, walk = pose >= 3 && pose <= 5;
  float phase = uPercyState.z * 6.2832, sway = uPercyMore.z;
  float bob = walk ? .008*sin(phase*2.) : .005*sin(uTime*1.7);
  vec2 neck = vec2(0,.40), size = vec2(.18,.185);
  if (pose == 1) neck = vec2(.145,.30);
  if (sleep_) neck = vec2(pose == 2 ? .105 : .218,.115);
  if (pose == 3) neck = vec2(.23,.342);
  if (pose == 1 || pose == 3 || sleep_) size = vec2(.268,.132);
  vec2 center = vec2(0,size.y + (walk ? .09 : .0));
  float body = oval(q,center,size);
  vec2 tip = walk ? vec2(-size.x-.05+sway,.55) : vec2(-size.x-.19,.095+sway);
  vec2 root = vec2(-size.x*.67,walk ? .25 : .07);
  vec2 curl = vec2(-size.x-.06,walk ? .35 : .035);
  float tail = min(limb(q,root,curl,.034),limb(q,curl,tip,.034));
  float side = q.x < 0. ? -1. : 1.;
  float anchor = side * (pose == 3 ? .145 : .065);
  vec2 foot = vec2(anchor,.027);
  if (walk) {
    vec2 stride = pose == 3 ? passingPaw(anchor,phase + (side > 0. ? 1.9 : .0)) : facingPaw(side,phase);
    foot = vec2(stride.x,.027+.04*stride.y);
  }
  if (pose == 1 || pose == 6) foot.x = .32*side;
  if (pose == 0) foot += vec2(side*.18,.28)*max(.0,uPercyPaw*side);
  float paw = limb(q,vec2(anchor,.155),foot,.035);
  float d = min(min(body,paw),tail);
  vec3 orange = vec3(1,.62,.27), rust = vec3(.81,.36,.14), dark = vec3(.17,.09,.10);
  vec3 rgb = mix(orange,rust,step(.38,sin(body < .0 ? abs(q.x)*61.+sin(q.y*14.) : (q.x+q.y)*80.)));
  if (length(q-foot)<.048 || (pose != 4 && oval(q,neck-vec2(0,.147),vec2(.088,.105))<.0)) rgb = cream;
  ink = vec4(.84,FUR,.06,.5);
  vec2 h = q-neck-vec2(.02*uPercyState.w*sin(uTime*2.),bob)-.015*uPercyLook.xy;
  float a = uPercyLook.w;
  h = mat2(cos(a),-sin(a),sin(a),cos(a))*h;
  float x = abs(h.x), y = h.y;
  float ear = max(abs(x-.078-.32*y)-.064+.34*y,max(-y,.0+y-.16));
  float face = oval(h,vec2(0),vec2(.16,.119));
  if (min(ear,face)<.0) {
    d = min(ear,face);
    rgb = x + .12*y < .07 && y>.046 && cos(x*126.)>.3 ? rust : orange;
    if (face>.0 && ear<-.012) rgb = vec3(1,.54,.49);
    if (pose != 4) {
      if (length(vec2(x-.031,y+.045))<.046) rgb = cream;
      if (abs(y+.024)<.012 && x<.018+.5*(y+.024)) rgb = rose;
      vec2 eye = vec2(x-.067,y-.011);
      bool closed = sleep_ || uPercyState.y>.6 || uPercyMood.x>.7;
      if (length(eye/max(vec2(.036,closed ? .006 : .026),vec2(.7,1.)*min(.032,pad)))<1.) {
        bool slit = closed || (pad < .011 && abs(eye.x-sign(h.x)*uPercyLook.x*.01)<.009);
        rgb = slit ? dark : vec3(.51,1,.35);
        ink.xy = vec2(slit ? .39 : 1.22,SOLID);
      }
    }
  }
  if (pose != 4 && x>.08 && x<.219 && abs(abs(y+.045)-.13*(x-.06))<.003) {
    d = -.015; rgb = cream;
  }
  if (uHoliday>.5 && y>.098 && y<.30 && abs(h.x+.28*(y-.10)) < .77*(.30-y)) {
    d = -.03;
    rgb = uHoliday == 1. ? vec3(.55,.32,.87) : y<.128 || y>.268 ? cream : rose;
  }
  ink.x *= .62+.38*smoothstep(.0,.018,-d);
  color = vec4(rgb,0);
  return d < .0;
}`;

export const COMPACT_DECOR = /* glsl */ `
${base}
SHARED vec4 vHow;
bool draw(vec2 q, float pad, out vec4 ink, out vec4 color, out int part) {
  part = 0;
  if (tooClose()) return false;
  vec4 body = texelFetch(uCards,ivec2(0,vId),0);
  vec4 it = texelFetch(uCards,ivec2(1,vId),0);
  int k = int(it.x+.5);
  float h = max(body.z*vHow.x,.001), y = q.y/h;
  float u = (q.x-vHow.z*y*y)/h, x = abs(u), t = uTime + it.y*17.;
  vec3 green = vec3(.23,.75,.39), blue = vec3(.31,.57,1), coal = vec3(.23,.16,.23);
  vec3 tone = texelFetch(uCards,ivec2(3,vId),0).rgb;
  vec3 rgb = cream;
  float r = length(vec2(x,y-.5));
  bool on = false, lit = false;
  if (k == 100) { // Carved pumpkin
    on = length(vec2(x*.83,y-.425)) < .425 || (x<.045 && y<1.);
    lit = length(vec2(x-.185,y-.55))<.083 || (x<.31 && abs(y-.23-x*x)<.043);
    rgb = lit ? gold : y>.85 ? green : vec3(1,.38+.1*cos(x*38.),.12);
  } else if (k == 101) {
    y -= .06*sin(t);
    on = y>.1+.036*cos(x*27.) && length(vec2(x,max(.0,y-.69)))<.27;
    if (length(vec2(x-.097,y-.68))<.048 || length(vec2(x,y-.56))<.039) rgb=coal;
  } else if (k == 102 || k == 121) { // Fir with drooping branches, or a sapling
    bool tree = k == 102;
    float tier = fract((y+.15*x*x)*5.);
    on = x<.031 || (tree ? y>.12 && x<.44*(1.-y)*(1.-.46*tier) : length(vec2(x,y-.69))<.295);
    rgb = y<.12 ? vec3(.71,.46,.28) : green*(.75+.25*tier);
    if (tree) {
      bool star = abs(y-.97)+x < .073;
      lit = star || (on && y>.14 && cos(u*43.+floor(y*8.))>.78 && sin(y*51.+x*4.)>.48);
      on = on || star;
      if (lit) rgb = star || sin(u*23.)>.0 ? gold : rose;
    }
  } else if (k == 103 || k == 108) {
    bool bunny = k == 108;
    float head = bunny ? .59 : .74;
    on = length(vec2(x,y-.294))<.30 || length(vec2(x,y-head))<.216;
    if (bunny) on = on || length(vec2(x-.1,(y-.825)*.35))<.065;
    if (abs(y-head+.173)<.038) rgb = rose;
    if (length(vec2(x-.08,y-head))<.035 || (!bunny && y>.85 && x<.155)) rgb = coal;
    if (length(vec2(x,y-head+.07))<.04) rgb = vec3(1,.46,.16);
  } else if (k == 104) {
    on = abs(length(vec2(u,max(y-.75,.0)))-.18)<.056 && (u<.0 || y>.66);
    if (sin(39.*y+16.*u)>.0) rgb=rose;
  } else if (k == 105 || k == 120) {
    float radius = length(vec2(x,y-(k==105 ? .5 : .0)));
    on = abs(radius-(k==105 ? .39 : .83))<.135;
    rgb = k==105 ? (sin(38.*x+13.*y)>.76 ? rose : green) : .61+.39*cos(radius*22.+vec3(0,2,4));
  } else if (k == 106 || k == 111 || k == 125) {
    bool egg = k==106;
    float width = egg ? .42-.13*y : .155;
    on = length(vec2(x/width,(y-(egg ? .5 : .756))/(egg ? .49 : .226)))<1.;
    rgb = k==125 ? (cos(y*35.)>.85 ? gold : rose) : egg && sin(y*23.+cos(u*14.))>.46 ? cream : tone;
    if (!egg && y<.54 && x<max(.009,pad/h)) { on=true; rgb=gold; }
  } else if (k == 109 || k == 110 || k == 112) {
    on = x<max(.02,pad/h) && y<.82;
    float a = atan(y-.715,u+.00001);
    if (k == 109) {
      on = on || (x<.42 && y>.46);
      rgb = u<-.08 && y>.71 ? blue : sin(y*54.)>.0 ? rose : cream;
    } else if (length(vec2(x,y-.715))<.17+.13*sin(4.*a+t*3.)) {
      on=true; lit=k==112;
      rgb=lit ? gold : sin(a*2.+t*1.5)>.0 ? rose : blue;
    }
  } else if (k == 116 || k == 117 || k == 118) {
    on = x<.026 || length(vec2(x-.185,y-.72))<.253 || (y>.24 && y<.72 && x<.91*(y-.24));
    rgb = k==118 || y<.24 ? green : k==117 ? rose : tone;
  } else if (k == 113 || k == 115 || k == 126) {
    float wave = fract((u+.5)*4.);
    on = x<body.w/body.z && y<.92 && y>.21+.96*abs(wave-.5);
    rgb = y>.855 ? gold : k==126 || sin(u*12.56)>.0 ? rose : blue;
  } else if (k == 122) {
    on = r<.5;
    rgb = sin(u*16.+cos(y*16.))+cos(y*11.)>.0 ? green : blue;
  } else { // Baskets, pots, cake and harvest decorations
    on = length(vec2(x*.76,y-.54))<.54;
    rgb = y>.56 ? (k==114 ? cream : gold) : k==119 ? coal : k==114 ? rose : vec3(.92,.52,.26);
    if (k==124 && length(vec2(x-.072,y-.68))<.043) rgb=coal;
  }
  ink = lit ? vec4(1.15,LIGHT,.23,0) : vec4(.94-.31*x,SKIN,0,.5);
  color=vec4(rgb,0);
  return on && y>=.0 && y<=1.04;
}`;
