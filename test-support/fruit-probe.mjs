import { build } from "esbuild";
import { trimDrawings } from "../build/drawings.mjs";
import { mkdirSync, appendFileSync } from "node:fs";
import {chromium} from "playwright-core";
const {outputFiles:[{text}]} = await build({
 stdin:{contents:`
 import {createDrawOrder} from './assets/js/ascii/garden/order.js';
 import garden from './assets/js/ascii/scenes/garden.js';
 import {Renderer} from './assets/js/ascii/renderer.js';
 import {Cards} from './assets/js/ascii/cards.js';
 import {LEVELS} from './assets/js/ascii/quality.js';
 globalThis.env={createDrawOrder,garden, Renderer, Cards, level:LEVELS.at(-1)};
 `,resolveDir:process.cwd()},plugins:[trimDrawings],write:false,format:"iife",bundle:true,minify:true});
const channel=process.argv[2],linux=channel==="linux";
const browser=await chromium.launch({...(linux?{executablePath:process.env.HOME+'/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome',args:['--enable-gpu','--use-angle=vulkan']}:{channel}),chromiumSandbox:true,ignoreDefaultArgs:["--enable-unsafe-swiftshader"]});
mkdirSync("garden-results",{recursive:true});
const log=line=>{console.log(line);appendFileSync("garden-results/visual.txt",line+"\n")};
try{
 const pre=await browser.newPage();
 await pre.evaluate(async()=>{const gl=document.createElement("canvas").getContext("webgl2");gl.clear(gl.COLOR_BUFFER_BIT);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));await new Promise(r=>setTimeout(r,2200))});
 await pre.close();
 const page=await browser.newPage();
 page.on('console',m=>log(m.text().slice(0,500)));
 await page.evaluate("Math.random=(()=>{let s=32;return ()=>((s=Math.imul(1664525,s)+1013904223>>>0)/2**32)})();"+text);
 await page.evaluate(async channel=>{
 const {garden, Renderer,Cards,level}=env;
 garden.play.setDate(new Date(2026,5,12));
 const canvas=document.body.appendChild(document.createElement('canvas'));
 canvas.style.cssText="width:720px;height:480px";
 const r=new Renderer(canvas),gl=r.gl;
 const name=gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
 console.log(name);if(channel!=="linux"&&!name.includes("D3D11"))throw Error("D3D11 required");
 r.scene=garden;r.resize(level,true);
 const a=garden.cards,b=a.forD3D11();
 const orig=new Cards(r,{...garden,id:"base",cards:a});
 const next=new Cards(r,{...garden,id:"candidate",cards:b});
 const bare=new Cards(r,{...garden,id:"bare",cards:{...b,art:{...b.art,fragment:(family,shape)=>{
   const src=b.art.fragment(family,shape);
   return shape>1 ? src.replace("ink=plant(q/grow,", "it.z=0.0;ink=plant(q/grow,") : src;
 }}}});
 const check=()=>{const e=gl.getError();if(e||gl.isContextLost())throw Error("GL issue "+e)};
 const {array,width,height}=a.data;
 let ids=Array.from({length:height},(_,i)=>i).filter(i=>a.family(i)===1&&array[i*width*4+16]>0);
 const groups=[...new Set(ids.map(i=>b.family(i)))];if(groups.length!==7)throw Error("groups "+groups);
 const order=env.createDrawOrder(Array.from({length:height},(_,i)=>({x:array[i*width*4],z:array[i*width*4+1]})),id=>a.family(id)===1&&array[id*width*4+16]>0);
 for(const c of channel==="chrome"?[orig,next,bare]:[bare,next,orig]){
  const begin=performance.now();
  for(const group of c===orig?[1]:groups){
    c.warm([group]);await r.settled(10);check();
    console.log("ready",c.scene.id,group,Math.round(performance.now()-begin));
  }
 }
 const u={uSeason:garden.play.seasons(),uPack:[0],uGust:[0,0,0,0],uGale:[0,0,0,0],uExtras:[1,1,1]};
 const s={step:0,time:5,turn:0,pitch:0,scroll:0,pointer:[0,0],pointerOn:0,halfWidth:2,roam:{}};
 const run=(c,read)=>{
   const view=garden.camera(s);
   c.begin();c.drawBatches(ids,s,view,u);c.end();
   if(read){
     let data=[];
     for(let i=0;i<3;i++){gl.readBuffer(gl.COLOR_ATTACHMENT0+i);let x=new Uint8Array(r.cols*r.rows*4);gl.readPixels(0,0,r.cols,r.rows,gl.RGBA,gl.UNSIGNED_BYTE,x);data.push(x)}
     gl.readBuffer(gl.COLOR_ATTACHMENT0);check();return data;
   }
 };
 const shapes=new Set();
 const positions=[[4.63,5.8,0.32,-0.13],[0,17.55,0.97,-0.28],[-0.24,8.4,-1.2,-0.58],[-3.74,10.92,-1.22,-0.22],[-3.94,13.61,-1.43,-0.37],[-0.26,13.8,-1.3,-0.3],[-0.35,11.37,-1.02,-0.3]];
 positions.unshift([0,-1.6,0,0],[0,23,0,0]);
 const aim=([x,z,yaw,pitch])=>{
   s.roam={x,z,yaw,y:0,stride:0,vy:null,pace:[0,0],spin:0};s.pitch=pitch;
   const {eye,target}=garden.camera(s);
   ids=order.visible(eye,target,0.95/Math.cos(pitch));
 };
 for(const pos of positions){
   aim(pos);const [x,z]=pos;
   const A=run(orig,true),B=run(next,true),C=run(bare,true);
   console.log("visible",pos[0],pos[1],ids.length,new Set([...ids].map(id=>b.family(id))).size);
   if(C.some((row,k)=>row.some((v,i)=>v!==B[k][i])))console.log("bare mismatch",pos[0],pos[1]);
   for(let i=0;i<A[0].length;i+=4)if(A[0][i+3])shapes.add(array[(A[0][i]+256*A[0][i+1])*4*width+4]);
   console.log("delta",x,z,JSON.stringify(A.map((row,k)=>{let diff=0,max=0;for(let i=0;i<row.length;i++)if(row[i]!==B[k][i]){diff++;max=Math.max(max,Math.abs(row[i]-B[k][i]))}return [diff,max]})));
 }
 if(shapes.size!==7)throw Error("visible shapes "+[...shapes]);
 const variants=[orig,next,bare];
 for(let i=0;i<14;i++){
   for(let k=0;k<3;k++){
     const c=variants[(i+(i%2===0?k:2-k))%3];
     let sum=0;
     for(const pos of positions){
       aim(pos);
       const t=performance.now();
       for(let j=0;j<3;j++)run(c,false);
       gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
       sum+=(performance.now()-t)/3;check();
     }
     console.log("sample",i,c.scene.id,sum/positions.length);
   }
 }
 console.log('PASS');
 },channel);
}finally{await browser.close()}
