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
      const original=frag;
      if(variant==="break"||variant==="edgeBreak") frag=frag.replace("if(in_<1.0)return;","if(in_<1.0)break;");
      if(variant==="hoist") frag=frag.replace("if(dry<0.3 && uSeason.x<0.3)for(int i=0;i<3;i++)", "if(cherry && dry<0.3 && uSeason.x<0.3)for(int i=0;i<3;i++)").replace("if(!cherry || shown<0.2","if(shown<0.2");
      if(["break","edgeBreak","hoist"].includes(variant)&&original===frag)throw Error("missing match");
      const line=p=>"frLine(q,"+p+",lift,0.0,thick,pad,0.84,rgb,near,ink)";
      const before="bool on="+line("from")+";\nif("+line("to")+")on=true;\nif(on)ink.c.y=SKIN;";
      const after={
        short:"if("+line("to")+"||"+line("from")+")ink.c.y=SKIN;",
        direct:"if("+line("from")+")ink.c.y=SKIN; if("+line("to")+")ink.c.y=SKIN;",
        loop:"for(int k=0;k<2;++k)if("+line("k==0?from:to")+")ink.c.y=SKIN;",
        guard:"if(near<ink.front)return;"+before,
        joint:"if(dot(e,e)>=1.0){"+before+"}"
      }[variant];
      if(after) {
        frag=frag.replace(before,after);
        if(frag===original)throw Error("missing truss");
      }
      const bounds="front<ink.front || q.y<min(a.y,b.y)-pad || q.y>max(a.y,b.y)+max(bend,0.0)*1.2+pad+wide";
      if(variant==="range")frag=frag.replace("if(s<0.0 || s>1.0)return false;","if(s!=clamp(s,0.0,1.0))return false;");
      if(variant==="bounds")frag=frag.replace(bounds,"any(lessThan(vec3(front,q.y,max(a.y,b.y)+max(bend,0.0)*1.2+pad+wide),vec3(ink.front,min(a.y,b.y)-pad,q.y)))");
      if(variant==="split")frag=frag.replace(bounds,bounds.replaceAll(" || ",")return false;if("));
      if(variant==="ripe")frag=frag.replace("if(ripe <0.02)continue;","if(ripe>=0.02){").replace("if(in_<1.0)return;","if(in_<1.0)return;}");
      if(variant==="single")frag=frag.replace(before,"if("+line("from")+")ink.c.y=SKIN;");
      if(variant==="peel"||variant==="outer"){
        const marker="if(dry<0.3 && uSeason.x<0.3)for(int i=0;i<3;i++){";
        const p=frag.indexOf(marker);
        const b=frag.indexOf("frTruss(q,a,",p);
        if(p<0||b<0) throw Error("missing truss group");
        const e=frag.indexOf("}",b);
        const body=frag.slice(p+marker.length,e);
        if(variant==="outer") frag=frag.slice(0,p)+"if(dry<0.3 && uSeason.x<0.3){"+[0,1,2].map(i=>"{const int i="+i+";"+body.replace(/if\((!cherry.*)\)continue;/,"if(!($1)){")+"}}").join("")+frag.slice(e);
        else frag=frag.slice(0,p)+"if(dry<0.3 && uSeason.x<0.3){for(int i=0;i<2;i++){"+body+"}{const int i=2;"+body.replace(/if\((!cherry.*)\)continue;/,"if(!($1)){")+"}}"+frag.slice(e);
      }
      if(["range","bounds","split","ripe","peel","single"].includes(variant)&&frag===original) throw Error("missing target");
      if(variant==="index") frag=frag.replace("for(int j=0;j<7;j++){\nfloat f=float(j),side", "for(int j=first;j<first+7;j++){\nfloat f=float(j-first),side").replace("ripeness(first+j)","ripeness(j)").replace("frPart=first+j+1;","frPart=j+1;");
      if(variant==="last"||variant==="early"){
        const start=frag.indexOf("if(kind==1){",frag.indexOf("bool fruitingPlant("));
        const next=frag.indexOf("}else if(kind==20){",start);
        const end=frag.indexOf("}else return false;",next);
        if(start<0||next<0||end<0)throw Error("plant");
        if(variant==="last")frag=frag.slice(0,start)+frag.slice(next+6,end)+"}else "+frag.slice(start,next)+frag.slice(end);
        else frag=frag.slice(0,next)+"return true;}"+frag.slice(next+6);
      }
      if(variant==="limit")frag=frag.replace("if(in_<1.0)return;","if(in_<1.0)j=7;");
      if(variant==="flatten")frag=frag.replace("for(int j=0;j<7;j++){\nfloat f=float(j),side","for(int j=0;j<7;j++){\nfloat f=float(j),side").replace("if(ripe <0.02)continue;", "if(ripe>=0.02){").replace("if(in_<1.0)return;", "if(in_<1.0)break;}");
      if(["index","limit","flatten"].includes(variant)&&frag===original) throw Error("missing target");
      if(variant==="pick"||variant==="dot")frag=frag.replace(/float picked\s*=\s*(texelFetch[^;]+?)\[i\s*%\s*4\];/,"vec4 times=$1; int bit_=i&3; float picked="+(variant==="pick"?"bit_==0?times.x:bit_==1?times.y:bit_==2?times.z:times.w;":"dot(times,vec4(equal(ivec4(bit_),ivec4(0,1,2,3))));"));
      if(variant==="height")frag=frag.replace("if(ripe <0.02)continue;","if(ripe <0.02 || abs(d.y-at.y)>max(r*2.5,pad*3.0))continue;");
      if(variant==="noAngle")frag=frag.replace("atan(way.y,way.x+1e-5)/3.14159+1.0","0.5");
      if(variant==="noStalk") stub("trussStalks","");
      if(variant==="straight"){
        frag=frag.replace("void trussJoin(",`float segment(vec2 q,vec2 a,vec2 b,float thick,float pad){
           vec2 way=b-a;
           float s=dot(q-a,way)/max(dot(way,way),1e-5);
           vec2 side=normalize(vec2(-way.y,way.x)+vec2(1e-5,0.0));
           float off=abs(dot(q-(a+way*s),side))/max(thick,pad*0.75);
           return s<0.0||s>1.0||q.y<min(a.y,b.y)-pad||q.y>max(a.y,b.y)+pad+thick?2.0:off;
        }
        void trussJoin(`).replace(before,`if(near<ink.front)return;
          float x=segment(q,from,lift,thick,pad),y=segment(q,to,lift,thick,pad);
          float off=y<=1.0?y:x;vec2 way=lift-(y<=1.0?to:from);
          if(off<=1.0){ink.c=vec4(0.84*(1.0-0.6*smoothstep(0.3,1.0,off)),SKIN,0.0,atan(way.y,way.x+1e-5)/3.14159+1.0);ink.rgb=rgb;ink.front=near;}`);
      }
      if(["straight","pick","dot","noAngle","height"].includes(variant)&&frag===original)throw Error("no match");
      if(variant==="tomato") {
        const start=frag.indexOf("}else if(kind==20){");
        frag=frag.slice(0,start)+frag.slice(frag.indexOf("}else return false;",start));
      }
      if(variant==="inner"||variant==="one"){
        const marker="for(int j=0;j<7;j++){";
        const p=frag.indexOf(marker,frag.indexOf("void frTruss("));
        const e=frag.indexOf("}",frag.indexOf("if(in_<1.0)return;",p));
        const body=frag.slice(p+marker.length,e);
        frag=frag.slice(0,p)+Array.from({length:variant==="one"?1:7},(_,i)=>"{const int j="+i+";"+body.replace("if(ripe <0.02)continue;","if(ripe>=0.02){")+"}}").join("")+frag.slice(e+1);
      }
      if(variant==="dynamic")frag=frag.replace("if(dry<0.3 && uSeason.x<0.3)for(int i=0;i<3;i++)","if(dry<0.3 && uSeason.x<0.3)for(int i=0;i<(cherry?3:0);i++)").replace("if(!cherry || shown<0.2","if(shown<0.2");
      if(variant==="local")frag=frag.replace(/\ntrussJoin\(q,a\+[^;]+;/,"\\nInk localInk=ink;$&").replace(/(trussJoin\(q,a\+[^;]+),ink\);/,"$1,localInk);ink=localInk;").replace("\\nInk localInk","\nInk localInk");
      if(["outer","tomato","inner","one","dynamic","local"].includes(variant)&&frag===original)throw Error("no match");
      if(["nested","oneExit","finalExit","midExit"].includes(variant)){
        const a=frag.indexOf("bool frLine("),b=frag.indexOf("}",a);
        let body=frag.slice(a,b);
        if(variant==="oneExit"||variant==="nested")body=body.replace("if("+bounds+")return false;","if(!("+bounds+")){").replace("if(s<0.0 || s>1.0)return false;","if(s>=0.0 && s<=1.0){").replace("if(off>1.0)return false;", "if(off<=1.0){").replace("return true;","return true;}}}return false;");
        if(variant==="oneExit")body=body.replace("{","{bool hit=false;").replace("return true;}}}return false;","hit=true;}}}return hit;");
        if(variant==="finalExit")body=body.replace("if(off>1.0)return false;","if(off<=1.0){").replace("return true;","}return off<=1.0;");
        if(variant==="midExit")body=body.replace("if(s<0.0 || s>1.0)return false;","").replace("if(off>1.0)return false;","if(s<0.0 || s>1.0 || off>1.0)return false;");
        frag=frag.slice(0,a)+body+frag.slice(b);
      }
      if(variant==="noJoint")frag=frag.replace(/if\(dot\(e,e\)<1.0 && near>=ink.front\)\{ink.c=vec4\(0.7\+0.14[^}]+\}/,"");
      if(variant==="noLines")frag=frag.replace(before,"");
      if(["nested","oneExit","finalExit","midExit","noJoint","noLines"].includes(variant)&&frag===original)throw Error("no match");
      if(variant==="strict") frag=frag.replace(/void main\(\)\s*\{/, '$& if(isnan(gl_FragCoord.x))discard;');
      if(variant==="bound") frag=frag.replace(/#version 300 es/, '$&\nuniform highp int uZero;').replace(/(for\s*\(\s*int\s+\w+\s*=\s*-?\d+\s*;\s*\w+\s*<\s*)(\d+|BEDS|BEAMS)\b/g, '$1uZero+$2');
      function stub(name,body) {
        const pos=frag.search(new RegExp("\\b"+name+"\\s*\\([^;{}]+\\)\\s*\\{"));
        if(pos<0) throw Error("missing "+name);
        let start=frag.indexOf("{",pos),end=start+1,n=1;
        while(n&&end<frag.length) {if(frag[end]==="{") n++; else if(frag[end]==="}") n--; end++;}
        frag=frag.slice(0,start+1)+body+frag.slice(end-1);
      }
      if(variant==="noMirror") stub("reflected","return vec4(0);");
      if(variant==="noSky") stub("beyond","return vec4(0);");
      if(variant==="noHouse") stub("cottage","return false;");
      if(variant==="noNoise") stub("noise","return 0.5;");
      if(variant==="noFruit") stub("produce","return false;");
      if(variant==="noPlant") stub("plant","return Ink(vec4(0),vec3(0),0.);");
      if(variant==="slot") stub("marketSlot","return 0;");
      if(variant==="lod") frag=frag.replace(/\btexture\((uLampOnly|uLight),\s*uv\)/g,'textureLod($1,uv,0.0)');
      const prog=gl.createProgram(), shaders=[];
      for(const [type,source] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]) {
        const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(prog,shader);shaders.push(shader);
      }

      const debug=gl.getExtension("WEBGL_debug_shaders");
      if(debug) await save(debug.getTranslatedShaderSource(shaders[1])||"empty");
      console.log("source translated");
      if(variant==="native")return;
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
      const t=performance.now();
      if(key==="-1")gl.drawArrays(gl.TRIANGLES,0,3);else gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,1);
      const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
      while(!gl.isContextLost()&&gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED) await wait();
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
      console.log("draw",Math.round(performance.now()-t),"error",gl.getError(),"lost",gl.isContextLost());
      await new Promise(r=>setTimeout(r,500));
      if(gl.isContextLost())throw Error("lost after draw");
    },{key,variant});
  }catch(e){log(key+" "+e.message.slice(0,400));process.exitCode=1}
  await page.close();
}
await browser.close();
