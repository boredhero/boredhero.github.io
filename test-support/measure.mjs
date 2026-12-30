// Run against a production build, using the browser installed on the runner.
import { chromium } from "playwright-core";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname } from "node:path";
import { once } from "node:events";

const channel = process.argv[2];
if (!["chrome", "msedge"].includes(channel)) throw new Error("Expected chrome or msedge");
const output = `garden-results/${channel}`;
mkdirSync(output, { recursive: true });

const types = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json", ".webp": "image/webp", ".png": "image/png",
  ".ico": "image/x-icon", ".mp3": "audio/mpeg",
};
const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url, "http://localhost");
  const file = pathname.endsWith("/") ? pathname + "index.html" : pathname;
  const type = types[extname(file)];
  if (!type || !/^(\/[\w-][\w.-]*)+$/.test(file)) return response.writeHead(404).end();
  try {
    const bytes = await readFile("dist" + file);
    response.writeHead(200, { "Content-Type": type }).end(bytes);
  } catch {
    response.writeHead(404).end();
  }
});

// Trace the actual canvas. Extra GL status queries can stall compilation themselves.
function traceGraphics() {
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (...args) {
    const gl = getContext.apply(this, args);
    if (this.id !== "ascii" || args[0] !== "webgl2") return gl;
    if (!gl) {
      console.debug("garden: WebGL2 unavailable");
      return gl;
    }
    const debug = gl.getExtension("WEBGL_debug_renderer_info");
    console.debug("garden: renderer", gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER));
    this.addEventListener("webglcontextlost", () => console.debug("garden: context lost"));
    const programs = new Map();
    const linked = new Set();
    gl.drawArraysInstanced = () => {
      if (!window.startedWarm) console.debug("garden: first warm draw intercepted", linked.size, programs.size);
      window.startedWarm = { links: linked.size, programs: programs.size, lost: gl.isContextLost() };
    };
    const { getExtension, linkProgram, getProgramParameter, fenceSync, deleteSync } = gl;
    let parallel;
    gl.getExtension = function (name) {
      const extension = getExtension.call(this, name);
      if (name === "KHR_parallel_shader_compile") {
        parallel = extension;
        console.debug("garden: parallel queries", Boolean(parallel));
      }
      return extension;
    };
    gl.linkProgram = function (program) {
      programs.set(program, programs.size + 1);
      console.debug("garden: link", programs.get(program));
      return linkProgram.call(this, program);
    };
    gl.getProgramParameter = function (program, name) {
      const result = getProgramParameter.call(this, program, name);
      if (name === parallel?.COMPLETION_STATUS_KHR && result) console.debug("garden: complete", programs.get(program));
      if (name === this.LINK_STATUS && result) linked.add(program);
      if (name === this.LINK_STATUS) console.debug("garden: link status", programs.get(program), result);
      return result;
    };
    gl.fenceSync = function (...args) {
      console.debug("garden: fence");
      return fenceSync.apply(this, args);
    };
    gl.deleteSync = function (sync) {
      console.debug("garden: release fence");
      return deleteSync.call(this, sync);
    };
    return gl;
  };
}

server.listen(0, "127.0.0.1");
await once(server, "listening");
const browser = await chromium.launch({ channel, chromiumSandbox: true, ignoreDefaultArgs:["--enable-unsafe-swiftshader"] });
try {
  const page=await browser.newPage({viewport:{width:1366,height:768}});
  const label=process.argv[3], start=Date.now();
  const log=msg=>{
    const line=[label,Date.now()-start,msg].join(" ");
    console.log(line); appendFileSync(output+"/times.txt",line+"\n");
  };
  page.on("console", msg=>log(msg.text()));
  page.on("pageerror",e=>log(e.message));
  await page.addInitScript(traceGraphics);
  await page.goto("http://127.0.0.1:"+server.address().port+"/",{waitUntil:"domcontentloaded"});
  await page.mouse.click(1080,375);
  await page.waitForFunction(()=>window.startedWarm,null,{timeout:660000});
  const final=await page.evaluate(()=>window.startedWarm);
  log(JSON.stringify(final));
  if (final.lost || final.links!==final.programs || final.links<12) throw Error("not linked");
} finally { await browser.close();server.close(); }
