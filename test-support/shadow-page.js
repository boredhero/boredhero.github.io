;(()=>{
const start=performance.now(),log=(...v)=>{const m=JSON.stringify([Math.round(performance.now()-start),...v]);console.log("TEST",m);return fetch("/log?v="+encodeURIComponent(m))};
const D=Date, fixed=+new D(2026,6,21,13);
window.Date=class extends D{constructor(...a){super(...(a.length?a:[fixed]))}static now(){return fixed}};
let seed=12345;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
window.simTime=42;
addEventListener("webglcontextlost",()=>log("context lost"),true);
let begin;
window.first=r=>{
 if(begin)return;
 const {gl}=r,info=gl.getExtension("WEBGL_debug_renderer_info");
 log("before first draw",gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
 const m=r.cardsOf(r.scene).shadows,draw=m.draw;
 m.draw=function(...args){
  m.draw=draw;
  gl.finish();const t=performance.now();
  draw.apply(this,args);
  const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
  const poll=()=>{
   if(!gl.isContextLost()&&gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED)return setTimeout(poll,10);
   log("shadow fence",!!m.masked,performance.now()-t);
  };poll();
 };
 begin=performance.now();
};
window.finish=r=>{
 if(window.started)return;window.started=true;
 const {gl}=r;
 gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
 const ms=performance.now()-begin,err=gl.getError(),m=r.cardsOf(r.scene).shadows;
 log("first frame read",ms,!!m.masked,!!m.plants,err).then(()=>{window.testDone=!err&&m.plants&&!gl.isContextLost()?"PASS":"GL error"});
};
log("loaded");
})();
