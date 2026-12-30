// Development benchmark only. Time shader links and three-target first draws separately.
import { chromium } from "playwright-core";
import { build } from "esbuild";
import { trimDrawings } from "../build/drawings.mjs";
import { mkdirSync, writeFileSync, appendFileSync } from "node:fs";
const [variant, list] = process.argv.slice(2);
const out = "garden-results";
mkdirSync(out, {recursive:true});
const {outputFiles:[{text}]} = await build({
  stdin:{ contents:`
    import garden from './assets/js/ascii/scenes/garden.js';
    import {cardShaders} from './assets/js/ascii/cards.js';
    import {sceneShader,VERTEX} from './assets/js/ascii/shaders.js';
    globalThis.pairs = [ [sceneShader(garden.body),VERTEX], ...Array.from({length:10},(_,i)=>cardShaders(garden,i)) ];
  `,resolveDir:process.cwd()},plugins:[trimDrawings],write:false,format:"iife",bundle:true,minify:true});
const browser=await chromium.launch({channel:variant.startsWith("edge")?"msedge":"chrome",chromiumSandbox:true,ignoreDefaultArgs:["--enable-unsafe-swiftshader"]});
function log(line) { console.log(line); appendFileSync(out+"/times.txt",line+"\n"); }
// The hosted browser resets its first WebGL context during startup.
const warm=await browser.newPage();
await warm.evaluate(async()=>{
 const gl=document.body.appendChild(document.createElement("canvas")).getContext("webgl2");
 gl.clear(gl.COLOR_BUFFER_BIT);
 gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
 await new Promise(r=>setTimeout(r,2200));
 return gl.isContextLost();
}).then(lost=>log("initial context lost "+lost));
await warm.close();
for(const key of list.split(",")) {
  const page=await browser.newPage();
  const when=Date.now();
  page.on('console',m=>log(key+' '+(Date.now()-when)+' '+m.text().slice(0,450)));
  try {
    await page.evaluate(text);
    await page.exposeFunction('save', source=>writeFileSync(out+'/'+key+'.hlsl',source));
    await page.evaluate(async ({key,variant})=>{
      let [frag,vert]=pairs[Number(key)+1];
      const gl=document.body.appendChild(document.createElement("canvas")).getContext("webgl2",{antialias:false});
      const ext=gl.getExtension("KHR_parallel_shader_compile");
      const wait=()=>new Promise(resolve=>setTimeout(resolve,10));
      const info=gl.getExtension('WEBGL_debug_renderer_info');
      console.log(variant, gl.getParameter(info.UNMASKED_RENDERER_WEBGL),frag.length);
      if(!gl.getParameter(info.UNMASKED_RENDERER_WEBGL).includes("D3D11"))throw Error("expected D3D11");
      const away=variant.toLowerCase().endsWith("away");
      const orig=frag;
      if(away)frag=frag.replace(/layout\(location = 0\) out vec4 outCell;\nlayout\(location = 1\) out vec4 outDye;\nlayout\(location = 2\) out float outAway;/,
        "layout(location = 0) out float outAway;\nlayout(location = 1) out vec4 outDye;\nlayout(location = 2) out vec4 outCell;");
      if(["vector","packed"].includes(variant)){
        const p=frag.indexOf("return mix(mix(hash(i)"),e=frag.indexOf(";",p);
        if(p<0)throw Error("missing noise");
        const calc=variant==="vector"?"vec4 d=x*(x+45.32)+y*(y+45.32);":`
          vec2 a=vec2(x.x,y.x),b=vec2(x.y,y.x),c=vec2(x.x,y.z),v=vec2(x.y,y.z);
          vec4 d=vec4(dot(a,a+45.32),dot(b,b+45.32),dot(c,c+45.32),dot(v,v+45.32));`;
        frag=frag.slice(0,p)+`vec2 lo=fract(i*vec2(123.34,456.21)),hi=fract((i+1.0)*vec2(123.34,456.21));
          vec4 x=vec4(lo.x,hi.x,lo.x,hi.x),y=vec4(lo.y,lo.y,hi.y,hi.y);
          ${calc}
          vec4 h=fract((x+d)*(y+d));
          return mix(mix(h.x,h.y,u.x),mix(h.z,h.w,u.x),u.y)`+frag.slice(e);
      }
      if(orig===frag&&!variant.toLowerCase().endsWith("base")) throw Error("no variant applied");
      const prog=gl.createProgram(), shaders=[];
      for(const [type,source] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]) {
        const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(prog,shader);shaders.push(shader);
      }

      const debug=gl.getExtension("WEBGL_debug_shaders");
      if(debug) await save(debug.getTranslatedShaderSource(shaders[1])||"empty");
      console.log("source translated");
      const start=performance.now();
      gl.linkProgram(prog);
      gl.flush();
      while(ext&&!gl.isContextLost()&&!gl.getProgramParameter(prog,ext.COMPLETION_STATUS_KHR)) await wait();
      const ok=gl.getProgramParameter(prog,gl.LINK_STATUS);
      const link=performance.now()-start;
      console.log('link',Math.round(link),ok);
      if(!ok) throw Error([gl.getProgramInfoLog(prog),...shaders.map(s=>gl.getShaderInfoLog(s))].join(" "));
      gl.useProgram(prog);
      gl.bindFramebuffer(gl.FRAMEBUFFER,gl.createFramebuffer());
      const buffers=[];
      for(let i=0;i<3;i++){
        const r=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,r);
        gl.renderbufferStorage(gl.RENDERBUFFER,i===(away?0:2)?gl.R8:gl.RGBA8,2,2);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.RENDERBUFFER,r);buffers.push(gl.COLOR_ATTACHMENT0+i);
      }
      gl.drawBuffers(buffers); gl.readBuffer(buffers[away?2:0]); if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error("framebuffer");
      let slot=0;
      for(let i=0;i<gl.getProgramParameter(prog,gl.ACTIVE_UNIFORMS);i++) {
        const {name,type}=gl.getActiveUniform(prog,i);
        const target=type===gl.SAMPLER_2D?gl.TEXTURE_2D:type===gl.SAMPLER_3D?gl.TEXTURE_3D:0;
        if(!target) continue;
        gl.activeTexture(gl.TEXTURE0+slot);gl.bindTexture(target,gl.createTexture());
        if(target===gl.TEXTURE_2D) gl.texStorage2D(target,1,gl.RGBA8,1,1);
        else gl.texStorage3D(target,1,gl.RGBA8,1,1,1);
        gl.uniform1i(gl.getUniformLocation(prog,name),slot++);
      }
      gl.viewport(0,0,1,1);
      gl.uniform1f(gl.getUniformLocation(prog,"uScale"),1);
      gl.uniform2f(gl.getUniformLocation(prog,"uCell"),1,1);
      const t=performance.now();
      if(key==="-1")gl.drawArrays(gl.TRIANGLES,0,3);else gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,1);
      const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
      while(!gl.isContextLost()&&gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED) await wait();
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
      const err=gl.getError();console.log("draw",Math.round(performance.now()-t),"error",err,"lost",gl.isContextLost());
      await new Promise(r=>setTimeout(r,500));
      if(err||gl.isContextLost())throw Error("lost after draw");
    },{key,variant});
  }catch(e){log(key+" "+e.message.slice(0,400));process.exitCode=1}
  await page.close();
}
await browser.close();
