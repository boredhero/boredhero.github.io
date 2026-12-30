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
 for(const key of process.argv.slice(3)){
   const [frag]=await get({key});writeFileSync(out+"/"+key+".frag",frag);console.log(key,frag.length);
 }
 process.exit();
}
const {chromium}=await import("playwright-core");
const variant=order||"msedge";
for (const key of experiment.split("-")) {
const browser=await chromium.launch({channel:variant,args:["--disable-gpu-shader-disk-cache"],chromiumSandbox:true,ignoreDefaultArgs:["--enable-unsafe-swiftshader"]});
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
      const pos=frag.indexOf("bool fruitingPlant("),end=frag.indexOf("bool fruitingFruit(");
      const plant=frag.slice(pos,end);
      const change=x=>frag=frag.replace(plant,x);
      if(key==="arc")frag=frag.replace(/bool on=false;\nvec2 a=from;[\s\S]+?return on;/,`
if(front<ink.front)return false;
vec2 b=caneAt(from,to,bend,1.0);
for(int i=7;i>=1;--i){
float s=float(i)/7.0;
vec2 a=i==1?from:caneAt(from,to,bend,float(i-1)/7.0), over=(b-a)*0.06;
if(frLine(q,a-over,b+over,0.0,mix(w0,w1,s),pad,lum,rgb,front,ink))return true;
b=a;
}
return false;`);
      if(key==="seq")change(plant.replaceAll("}else if(kind==","return true;}if(kind==").replace("}else return false;","}"));
      if(key==="flat")change(plant.replaceAll("}else if(kind==","}if(kind==").replace("}else return false;","}"));
      if(key==="loop")change(plant.replace("if(kind==1)", "do {if(kind==1)").replaceAll("}else if(kind==","break;}if(kind==").replace("}else return false;","} }while(false);"));
      if(key==="bounds")frag=frag.replace(/for\(int (\w+)=0;(\w+)<(\d+);/g,'for(int $1=int(min(0.0,uScale));$2<$3;');
      if(key.startsWith("g")){
        const kinds=key.slice(1).split("_").map(Number);
        change(plant.replace(/if\(kind==(\d+)\)/g,(m,v)=>kinds.includes(+v)?m:"if(false)"));
        if(!kinds.includes(1))frag=frag.replace(/trussStalks\(q\/grow,.*;/,"");
      }
      if(key==="gold")frag=frag.replace("bool gold=own.g>0.6;","").replace("bool redBerry(","bool redBerry(bool gold,").replace("hit=redBerry(q,at","hit=redBerry(true,q,at").replace("hit=redBerry(q,to","hit=redBerry(false,q,to");
      if(key==="guards")frag=frag.replace(/if\(([^\n]+?)\)(return(?: false)?;|continue;)/g,(m,c,r)=>{
        const args=c.split(" || ");
        return args.length<2 || args.length>4||c.includes("&&")||c.includes("return")?m:"if(any(bvec"+args.length+"("+args.join(",")+")))"+r;
      }).replace("blade && rib<0.3","all(bvec2(blade,rib<0.3))");
      if(key==="shade"){
        const a=frag.indexOf("float h=v/max(w,"), b=frag.indexOf("\n}",a);
        const shade=frag.slice(a,b);
        frag=frag.replace(shade,`
ink.c=vec4(s,-1.0,v,w);
ink.rgb=rgb;
bladeSize=vec4(dir,len,wide);
bladeStyle=vec3(veins,pale,gloss);`)
          .replace("void frBlade(",`
vec4 bladeSize=vec4(0);
vec3 bladeStyle=vec3(0);
void finishBlade(float pad,inout Ink ink){
float s=ink.c.x, v=ink.c.z, av=abs(v), w=ink.c.w, near=ink.front, len=bladeSize.z, wide=bladeSize.w;
float veins=bladeStyle.x, pale=bladeStyle.y, gloss=bladeStyle.z;
vec2 dir=bladeSize.xy;
vec3 rgb=ink.rgb;
bool rim=ink.c.y == -2.0;
${shade}
if(rim)ink.c.x*=0.6;
}
void frBlade(`).replace("if(ink.front !=was)ink.c.x*=0.6;", "if(ink.front !=was)ink.c.y= -2.0;").replace(plant,plant.replace("}else return false;","}else return false;\nif(ink.c.y<0.0)finishBlade(pad,ink);"));
      }
      if(key==="noarc")frag=frag.replace(/bool on=false;\nvec2 a=from;[\s\S]+?return on;/,"return false;");
      if(key==="noleaf")frag=frag.replace(/(void frBlade\(.*?\{)[\s\S]+?\n}/,"$1}");
      if(key==="notruss")frag=frag.replace(/trussStalks\(q\/grow,.*;/,"");
      if(key==="angle")frag=frag.replace("vec4(lum*(1.0-0.6*smoothstep(0.3,1.0,off)),STROKE,0.0,atan(way.y,way.x+1e-5)/3.14159+1.0)","vec4(-lum*(1.0-0.6*smoothstep(0.3,1.0,off)),STROKE,way.x+1e-5,way.y)").replace("if(part==0)part=frPart;","if(part==0)part=frPart; if(ink.c.x<0.0)ink.c=vec4(-ink.c.x,ink.c.y,0.0,atan(ink.c.w,ink.c.z)/3.14159+1.0);");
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
