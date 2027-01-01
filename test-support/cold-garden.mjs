import { chromium } from "playwright-core";
import { mkdirSync,appendFileSync,writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname } from "node:path";
import { once } from "node:events";
import { cpus } from "node:os";
const [channel,order]=process.argv.slice(2);
mkdirSync("garden-results",{recursive:true});
const log=(...xs)=>{console.log(...xs);appendFileSync("garden-results/paired.txt",xs.join(" ")+"\n")};
log(channel,order,cpus()[0].model,cpus().length);
async function run(label){
const root="dist";
const src=await readFile(root+'/assets/js/background.js','utf8');
const hook=/([\w$]+)\.draw\(([\w$]+),([\w$]+)\(\)\)/g;
const ready=/async ready\([\w$,]+\)\{/g;
const warm=/[\w$]+\?\.warming\(\)/g;
for(const k of [hook,ready,warm])if(src.match(k)?.length!==1)throw Error("Unexpected hook "+k);
const code=await readFile("test-support/cold-page.js","utf8")+"\n;"+src.replace(ready,'$&window.traceReady(this);').replace(warm,'(window.warmMark(),$&)').replace(hook,'(window.first(),$&,window.finish($1))').replaceAll('performance.now()/1e3','(window.simTime)');
const types = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json", ".webp": "image/webp", ".png": "image/png",
  ".ico": "image/x-icon", ".mp3": "audio/mpeg",
};
const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url, "http://localhost");
  if(pathname==="/start")return response.writeHead(302,{Location:"/?benchmark=1&month=6.15&hour=13&percyspot=8&weather=rain,0.7,0.85"}).end();
  const file = pathname.endsWith("/") ? pathname + "index.html" : pathname;
  const type = types[extname(file)];
  if (!type || !/^(\/[\w-][\w.-]*)+$/.test(file)) return response.writeHead(404).end();
  try {
    const bytes = file==="/assets/js/background.js"?code:await readFile(root + file);
    response.writeHead(200, { "Content-Type": type }).end(bytes);
  } catch {
    response.writeHead(404).end();
  }
});
server.listen(0,"127.0.0.1"); await once(server,"listening");
const url="http://127.0.0.1:"+server.address().port+"/start";
const options={channel,chromiumSandbox:true,ignoreDefaultArgs:["--enable-unsafe-swiftshader"],args:["--disable-gpu-shader-disk-cache"],viewport:{width:680,height:420}};
if(channel==="linux"){options.channel="chrome";options.args.push("--use-angle=swiftshader","--enable-unsafe-swiftshader")}
if(channel==="local"){delete options.channel;options.executablePath=process.env.HOME+'/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome';options.args.push('--enable-gpu','--use-angle=vulkan')}
const ctx=await chromium.launchPersistentContext("",options);
try{
const warm=ctx.pages()[0]||await ctx.newPage();
await warm.evaluate(async()=>{const gl=document.createElement('canvas').getContext('webgl2');gl.clear(gl.COLOR_BUFFER_BIT);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4)); await new Promise(r=>setTimeout(r,2200))});
const page=await ctx.newPage();await warm.close();
page.on('console',m=>log(label,m.text().slice(0,280)));page.on("pageerror",e=>log(label,e.stack));
await page.goto(url,{waitUntil:"commit"});
await page.waitForFunction(()=>window.testDone,null,{polling:1000,timeout:2400000});
const result=await page.evaluate(()=>window.testDone);
log(label,JSON.stringify(result));writeFileSync("garden-results/"+label+".json",JSON.stringify(result,null,2));
if(result.error||result.err||result.lost||result.blank||!result.plants||!result.total||channel!=="linux"&&(!result.renderer.includes("D3D11")||!result.masked))throw Error("check "+label);
await page.locator('aside[aria-label="Garden benchmark"] summary').click();
await page.waitForFunction(()=>{try{return JSON.parse(document.querySelector('aside pre').textContent).status!=="running"}catch{return false}},null,{timeout:90000});
const d=page.waitForEvent('download');await page.locator('a[download]').click();await (await d).saveAs("garden-results/"+label+"-benchmark.json");
const data=JSON.parse(await readFile("garden-results/"+label+"-benchmark.json","utf8"));
log(JSON.stringify({status:data.status, timings:data.timings, frames:data.frames, graphics:data.graphics, programs:data.programs.length}));
if(data.status!=="complete"||data.programs.length!==(channel==="linux"?18:24))throw Error("incomplete or wrong card count");
const expected=(await readFile('dist/index.html','utf8')).match(/background\.js\?v=([0-9a-f]{16})/)[1];
if(data.version!==2 || data.rendererBuild!==expected || data.initialQuality!=="high" || !data.autoQuality || data.timings.firstDrawWaitMs+data.timings.firstDrawSubmitMs!==data.timings.firstDrawMs || data.programs.some(p=>!Number.isInteger(p.startMs)))throw Error("bad benchmark metadata");
if(channel!=="linux"){
 const ids=data.programs.filter(p=>p.kind==="card").map(p=>p.cardFamily);
 if(!data.warmups||ids.length!==data.warmups.length||!data.warmups.every((v,i)=>v.cardFamily===ids[i]&&v.artwork&&Number.isInteger(v.submitMs)&&Number.isInteger(v.elapsedMs)&&v.elapsedMs>=v.submitMs))throw Error("bad warmups");
 log("warmups",JSON.stringify(data.warmups));
}else if("warmups" in data)throw Error("unexpected warmups");
return result;
} finally {await ctx.close();server.close()}
}
await run("candidate");
