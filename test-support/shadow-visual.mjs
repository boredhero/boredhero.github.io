import { build } from "esbuild";
import { appendFileSync, mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname } from "node:path";
import { once } from "node:events";
const channel=process.argv[2], phone=channel==="phone";
const old=(await build({stdin:{contents:(await readFile("test-support/shadow-old.js","utf8"))+"\nwindow.OldShadows=SunShadows;",resolveDir:process.cwd()+"/assets/js/ascii/garden"},bundle:true,write:false,format:"iife"})).outputFiles[0].text;
const src=await readFile('dist/assets/js/background.js','utf8');
const hook=/([\w$]+)\.draw\(([\w$]+),([\w$]+)\(\)\)/g;
if(src.match(hook)?.length!==1)throw Error('Unexpected paint');
const code=old+"\n;"+await readFile("test-support/shadow-page.js","utf8")+"\n;"+src.replace(hook,'(window.__garden={r:$1,s:$2,quality:$3},$&)').replaceAll('performance.now()/1e3','(window.simTime)');
mkdirSync('garden-results',{recursive:true});
const t=Date.now();
function log(line){const msg=(Date.now()-t)+" "+line; console.log(msg);appendFileSync("garden-results/visual.txt",msg+"\n")}
const types = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json", ".webp": "image/webp", ".png": "image/png",
  ".ico": "image/x-icon", ".mp3": "audio/mpeg",
};
const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url, "http://localhost");
  if(pathname==="/log"){log(new URL(request.url,"http://localhost").searchParams.get("v"));return response.end("OK")}
  if(pathname==="/start")return response.writeHead(302,{Location:"/?hour=13&percyspot=8&weather=rain,0.7,0.85"}).end();
  const file = pathname.endsWith("/") ? pathname + "index.html" : pathname;
  const type = types[extname(file)];
  if (!type || !/^(\/[\w-][\w.-]*)+$/.test(file)) return response.writeHead(404).end();
  try {
    const bytes = file==="/assets/js/background.js"?code:await readFile("dist" + file);
    response.writeHead(200, { "Content-Type": type }).end(bytes);
  } catch {
    response.writeHead(404).end();
  }
});
server.listen(0,"127.0.0.1"); await once(server,"listening");
const url="http://127.0.0.1:"+server.address().port+"/start"; log(url);
if(!phone){
const {chromium}=await import("playwright-core");
const browser=await chromium.launch({channel,chromiumSandbox:true,ignoreDefaultArgs:["--enable-unsafe-swiftshader"]});
try{
const warm=await browser.newPage();
await warm.evaluate(async()=>{const gl=document.createElement('canvas').getContext('webgl2');gl.clear(gl.COLOR_BUFFER_BIT);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4)); await new Promise(r=>setTimeout(r,2200))});await warm.close();
const page=await browser.newPage({viewport:{width:680,height:420}});
page.on('console',m=>{if(!m.text().startsWith("TEST")) log(m.text().slice(0,250))});
page.on("pageerror",e=>log(e.stack));
await page.goto(url,{waitUntil:"commit"});
await page.waitForFunction(()=>window.testDone,null,{polling:1000,timeout:3000000});
const result=await page.evaluate(()=>window.testDone);
if(result!=="PASS")throw Error(result);
}finally{await browser.close();server.close()}
}
