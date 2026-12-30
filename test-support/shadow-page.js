;(()=>{
const start=performance.now(),log=(...v)=>{const m=JSON.stringify([Math.round(performance.now()-start),...v]);console.log("TEST",m);return fetch("/log?v="+encodeURIComponent(m))};
const D=Date, fixed=+new D(2026,6,21,13);
window.Date=class extends D{constructor(...a){super(...(a.length?a:[fixed]))}static now(){return fixed}};
let seed=12345;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
window.simTime=42;
const raf=window.requestAnimationFrame.bind(window);
window.requestAnimationFrame=fn=>window.__garden?0:raf(fn);
const wait=ms=>new Promise(res=>setTimeout(res,ms));
addEventListener('error',e=>log("error",e.message));
addEventListener('webglcontextlost',()=>log("context lost"),true);
async function run(){
log('loaded');
while(!window.__garden)await wait(150);
await document.fonts.ready;
const {r,s,quality}=window.__garden;
document.querySelector('#scene-quality').value='ultra';
const q=quality();r.resize(q,true);r.mix=1;
const gl=r.gl,w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,c=r.cardsOf(r.scene);
const info=gl.getExtension("WEBGL_debug_renderer_info"),name=info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
const win=navigator.userAgent.includes("Windows");
log(name,w,h,q.name,s.hour,document.visibilityState);
const check=()=>{const e=gl.getError();if(e||gl.isContextLost()||!gl.getParameter(gl.COLOR_WRITEMASK).every(Boolean))throw Error("bad GL state "+e)};
const orig=new window.OldShadows(r,r.scene.cards),next=c.shadows;
const cases={master:orig,auto:next};
if(!win){
 const forced=new next.constructor(r,r.scene.cards); forced.allocate();
 forced.matchOutput(forced.plants);forced.matchOutput(forced.percy);forced.masked=true;cases.forced=forced;
}
const draw=(m,refresh=true)=>{r.fresh=true;c.shadows=m;if(refresh)m.eye=null;r.draw(s,q)};
const read=(w,h)=>{const buf=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buf);return buf};
const diff=(a,b)=>{let count=0,max=0;if(a.length!==b.length)throw Error("size");for(let i=0;i<a.length;i++)if(a[i]!==b[i]){count++;max=Math.max(max,Math.abs(a[i]-b[i]))}return {count,max}};
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b))).map(x=>x.toString(16).padStart(2,"0")).join("");
function capture(m){
 draw(m);
 const buffers={canvas:read(w,h)};
 for(const [key,target] of [["scene",r.textures.now],["cards",c.out],["reflection",c.mirror]]){
  if(!target)continue;
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,target.fb);
  for(let i=0;i<3;i++){
   gl.readBuffer(gl.COLOR_ATTACHMENT0+i);
   buffers[key+i]=read(target.cols||r.cols,target.rows||r.rows);
  }
  gl.readBuffer(gl.COLOR_ATTACHMENT0);
 }
 gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);check();
 return buffers;
}
const errors=[];
const compare=(pos,label,a,b)=>{
 const delta={};
 for(const k in a){delta[k]=diff(a[k],b[k]);if(delta[k].count)errors.push([pos,label,k,delta[k]])}
 log(pos,label,delta);
};
s.step=0;s.time=42;
for(const [pos,x,z,yaw,pitch] of [["path",0,-1.6,0,0],["tomatoes",4.61,5.65,0,-0.18],["pools",0,4,0,-0.35]]){
 s.roam={x,z,yaw,y:0,stride:0,vy:null,pace:[0,0],spin:0};s.pitch=pitch;s.turn=0;
 draw(next);draw(next);read(1,1);check();
 const base=capture(orig);
 if(!base.canvas.some((v,i)=>i%4!==3&&v!==base.canvas[i%4]))throw Error("blank");
 log(pos,await digest(base.canvas),!!c.mirror);
 for(const [label,m] of Object.entries(cases))if(m!==orig)compare(pos,label,base,capture(m));
 await wait(50);
}
const median=a=>[...a].sort((x,y)=>x-y)[a.length>>1];
for(const refresh of [false,true]){
 const stats=Object.fromEntries(Object.keys(cases).map(k=>[k,[]]));
 const n=win?1:4;
 for(let i=0;i<8;i++){
  const order=Object.entries(cases);if(i%2)order.reverse();
  for(const [label,m] of order){
   const t=performance.now();
   for(let j=0;j<n;j++)draw(m,refresh);
   read(1,1);const ms=(performance.now()-t)/n;check();if(i)stats[label].push(ms);
   await wait(12);
  }
 }
 log("frame ms",refresh?"redraw":"cached",Object.fromEntries(Object.entries(stats).map(([k,a])=>[k,median(a)])),stats);
}
const p=gl.createProgram();
for(const [type,body] of [[gl.VERTEX_SHADER,"void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}"],[gl.FRAGMENT_SHADER,"precision highp float;precision highp int;uniform highp sampler2D tex;out vec4 col;void main(){uint v=floatBitsToUint(texelFetch(tex,ivec2(gl_FragCoord.xy),0).r);col=vec4((uvec4(v)>>uvec4(0u,8u,16u,24u))&255u)/255.;}"]]){
 const shader=gl.createShader(type);gl.shaderSource(shader,"#version 300 es\n"+body);gl.compileShader(shader);gl.attachShader(p,shader);
}
gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
gl.useProgram(p);gl.bindVertexArray(null);gl.activeTexture(gl.TEXTURE0);gl.disable(gl.DITHER);gl.disable(gl.DEPTH_TEST);
for(const key of ["plants","percy"]){
 const {width,height}=orig[key];const fb=gl.createFramebuffer(),rb=gl.createRenderbuffer();
 gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.RGBA8,width,height);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,rb);gl.viewport(0,0,width,height);
 let base;
 for(const [label,m] of Object.entries(cases)){
  gl.bindFramebuffer(gl.FRAMEBUFFER,m[key].fb);
  const masked=gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE)===gl.RENDERBUFFER;
  if(masked!==(label==="forced"||label==="auto"&&win))throw Error("wrong path "+key+label);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.bindTexture(gl.TEXTURE_2D,m[key].depth);
  gl.drawArrays(gl.TRIANGLES,0,3);const buf=read(width,height);check();
  const data=new Float32Array(buf.buffer);let written=0;for(const v of data)if(v<1)written++;
  log(key,label,width,height,masked,written,await digest(buf));
  if(!written)errors.push("empty "+key);if(base)compare(key,label,{depth:base},{depth:buf});else base=buf;
 }
}
if(errors.length)throw Error(JSON.stringify(errors));
}
run().then(async()=>{await log("PASS");window.testDone="PASS"}).catch(async e=>{await log("FAIL",e.message,e.stack);window.testDone=e.message||"FAIL"});
})();
