;(()=>{
const times={},now=()=>Math.round(performance.now());
const log=(stage,...args)=>{times[stage]=now();console.log("STAGE",stage,times[stage],...args)};
log("script");
const D=Date,fixed=+new D(2026,6,21,13);
window.Date=class extends D{constructor(...a){super(...(a.length?a:[fixed]))}static now(){return fixed}};
let seed=12345;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
window.simTime=42;
addEventListener("webglcontextlost",()=>{window.testDone={error:"context lost",times}},true);
window.traceReady=r=>{
 if(times.ready)return;
 log("ready");
 const gl=r.gl, ext=r.parallel, lookup=new Map();
 const compile=r.compile;
 r.compile=function(...args){
  const start=now(),made=compile.apply(this,args);
  if(!lookup.has(made.p))lookup.set(made.p,{start,key:args[2]||args[0].length});
  return made;
 };
 const query=gl.getProgramParameter;
 gl.getProgramParameter=function(p,key){
  const ok=query.call(this,p,key);
  if(ok&&ext&&key===ext.COMPLETION_STATUS_KHR&&lookup.has(p)){
   const {start,key:name}=lookup.get(p);
   console.log("LINK",name,start,now(),now()-start);
  }
  return ok;
 };
 const link=r.compilePrograms;
 r.compilePrograms=async function(...args){
  log("linkBegin",args[0].length);
  await link.apply(this,args);
  log("linkEnd");
  gl.getProgramParameter=query;r.compile=compile;
 };
};
window.warmMark=()=>log("warm");
window.first=()=>{if(!times.draw)log("draw")};
window.finish=r=>{
 if(times.frame)return;
 const {gl}=r;
 gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
 log("frame");
 const m=r.cardsOf(r.scene).shadows,info=gl.getExtension("WEBGL_debug_renderer_info"),renderer=info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
 const buf=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
 gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,buf);
 const err=gl.getError(),lost=gl.isContextLost();
 const blank=!buf.some((v,i)=>i%4!==3&&v!==buf[i%4]);
 const {script,linkBegin,linkEnd,warm,draw,frame}=times;
 const result={times,renderer,masked:!!m.masked,plants:!!m.plants,err,lost,blank,link:linkEnd-linkBegin,warm:draw-warm,before:draw-script,draw:frame-draw,total:frame-script,navigation:frame};
 crypto.subtle.digest('SHA-256',buf).then(hash=>{result.hash=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,"0")).join("");window.testDone=result});
};
})();
