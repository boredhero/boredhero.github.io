// Development benchmark only. Time shader links and three-target first draws separately.
import { build } from "esbuild";
import { trimDrawings } from "../build/drawings.mjs";
import { mkdirSync, writeFileSync, appendFileSync } from "node:fs";
const [experiment, order] = process.argv.slice(2);
const out = "garden-results";
mkdirSync(out, {recursive:true});
const {outputFiles:[{text}]} = await build({
  stdin:{ contents:`
    import garden from './assets/js/ascii/scenes/garden.js';
    import {cardShaders} from './assets/js/ascii/cards.js';
    import {sceneShader,VERTEX} from './assets/js/ascii/shaders.js';
    globalThis.pairs = [ [sceneShader(garden.body),VERTEX], ...Array.from({length:12},(_,i)=>cardShaders(garden,i)) ];
  `,resolveDir:process.cwd()},plugins:[trimDrawings],write:false,format:"iife",bundle:true,minify:true});
if(experiment==="check"){
 const get=eval("("+testVariants.toString()+")");
 globalThis.location={search:""}; eval(text);
 for(const key of ["base","rasp","bram","both"]){
   const [frag]=await get({key});writeFileSync(out+"/"+key+".frag",frag);console.log(key,frag.length);
 }
 process.exit();
}
const {chromium}=await import("playwright-core");
const variant="edge";
for (const key of order==="AB"?["base",experiment]:[experiment,"base"]) {
const browser=await chromium.launch({channel:"msedge",args:["--disable-gpu-shader-disk-cache"],chromiumSandbox:true,ignoreDefaultArgs:["--enable-unsafe-swiftshader"]});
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

  const page=await browser.newPage();
  const when=Date.now();
  page.on('console',m=>log(key+' '+(Date.now()-when)+' '+m.text().slice(0,450)));
  try {
    await page.evaluate(text);
    await page.exposeFunction('save', source=>writeFileSync(out+'/'+key+'.hlsl',source));
    await page.evaluate(testVariants,{key,variant});
  }catch(e){log(key+" "+e.message.slice(0,400));process.exitCode=1}
  await page.close();
await browser.close();
}

async function testVariants({key,variant}){
      let [frag,vert]=pairs[2];
      const baseline=frag;
      if(key==="rasp"||key==="both")frag=frag.replace(/frBlade\(q,node,wing,.*\nfrBlade\(q,node \+way.*;/, `
for(int i=near<ink.front?1:0;i<2;i++){
  bool mid=i==1;
  frBlade(q,mid?node+way*len*0.14:node,mid?way:wing,mid?len:len*0.8,mid?len*broad:len*broad*0.75,
    vec3(0.55,0.85,2.45),mid?0.22:0.16,mid?8.0:7.0,mid?12.0:10.0,pale,mid?near+0.015:near,pad,mid?rgb:rgb*0.92,0.06,ink);
}`);
      if(key==="bram"||key==="both")frag=frag.replace(/bramBlade\(q,hub,across.*\nbramBlade\(q,hub,across.*\nbramBlade\(q,hub\+way.*;/,`
for(int i=near+0.01<ink.front?2:0;i<3;i++){
  bool tip=i==2, side=i==1;
  bramBlade(q,tip?hub+way*len*0.2:hub,tip?way:side?across*s_*0.89+way*0.46:across*s_*0.85-way*0.53,
    len*(tip?0.96:side?0.8:0.56),len*(tip?0.235:side?0.19:0.13),tip?10.0:side?9.0:7.0,tip?near+0.02:side?near+0.01:near,
    pale,pad,rgb*(tip?1.1:side?(s_>0.0?0.94:1.04):0.86),rim,ink);
}`);
      if(key==="truss")frag=frag.replace(/if\(kind !=1.*\nbool cherry=.*\nint each=.*;/,`
const bool big=FAMILY==3;
if(kind!=(big?50:1))return;
bool cherry=!big&&h>1.85;
const int each=big?4:3;
int trusses=big||cherry?2:3;`);
      if(key==="switch"){
        const start=frag.indexOf("bool fruitingPlant("),end=frag.indexOf("bool fruitingFruit(");
        const plant=frag.slice(start,end).replace(/if\(kind==1\)\{/,"switch(kind){case 1:{")
          .replace(/}else if\(kind==(\d+)\)\{/g,"break;}case $1:{")
          .replace("}else return false;","break;}default:return false;}");
        if(!plant.includes("case 10:")||!plant.includes("default:return false;"))throw Error("unexpected plant dispatch");
        frag=frag.slice(0,start)+plant+frag.slice(end);
      }
      if(frag===baseline&&key!=="base")throw Error("missing edit "+key);
      if(!variant)return [frag,vert];
      const gl=document.body.appendChild(document.createElement("canvas")).getContext("webgl2",{antialias:false});
      const ext=gl.getExtension("KHR_parallel_shader_compile");
      const wait=()=>new Promise(resolve=>setTimeout(resolve,10));
      const info=gl.getExtension('WEBGL_debug_renderer_info');
      console.log(variant, gl.getParameter(info.UNMASKED_RENDERER_WEBGL),frag.length);
      if(!gl.getParameter(info.UNMASKED_RENDERER_WEBGL).includes("D3D11"))throw Error("D3D11 required");
      if(!frag.includes("layout(location = 0) out vec4 outWho;"))throw Error("missing picking output");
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
        gl.renderbufferStorage(gl.RENDERBUFFER,gl.RGBA8,2,2);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.RENDERBUFFER,r);buffers.push(gl.COLOR_ATTACHMENT0+i);
      }
      gl.drawBuffers(buffers);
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
      const depth=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,2,2);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
      gl.enable(gl.DEPTH_TEST);
      const scratch=gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER,scratch);gl.renderbufferStorage(gl.RENDERBUFFER,gl.R8,2,2);
      const modes=["draw","masked"];
      for(const mode of modes) {
      if(mode!=="draw") {
        gl.drawBuffers([gl.NONE]);
        gl.readBuffer(gl.NONE);
        for(const attachment of buffers)gl.framebufferRenderbuffer(gl.FRAMEBUFFER,attachment,gl.RENDERBUFFER,null);
        if(mode!=="depth"){
          gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,scratch);
          gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
        }
        gl.colorMask(false,false,false,false);
      }
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("incomplete");
      const t=performance.now();
      if(key==="-1")gl.drawArrays(gl.TRIANGLES,0,3);else gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,1);
      const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
      while(!gl.isContextLost()&&gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED) await wait();
      if(mode==="draw")gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
      const error=gl.getError();console.log(mode,Math.round(performance.now()-t),"error",error,"lost",gl.isContextLost());
      await new Promise(r=>setTimeout(r,100));
      if(error||gl.isContextLost())throw Error("lost or invalid after "+mode);
      }
}
