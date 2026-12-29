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
    // Count draws to the canvas, excluding offscreen passes and shader warmup.
    const { bindFramebuffer, drawArrays } = gl;
    let onscreen = true;
    window.gardenFrames = 0;
    gl.bindFramebuffer = function (target, buffer) {
      if (target !== gl.READ_FRAMEBUFFER) onscreen = !buffer;
      return bindFramebuffer.call(this, target, buffer);
    };
    gl.drawArrays = function (...args) {
      const result = drawArrays.apply(this, args);
      if (onscreen) window.gardenFrames++;
      return result;
    };
    const programs = new Map();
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

// Re-enter while the camera is still catching up with a large scroll.
// The bare class alone can change even if rendering freezes on the click.
async function scrollAndEnter(page, log) {
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Escape");
    await page.locator("html.bare").waitFor({ state: "detached", timeout: 10_000 });
    await page.mouse.move(1340, 370);
    const before = await page.evaluate(() => scrollY);
    await page.mouse.wheel(0, i % 2 ? -1240 : 1240);
    await page.waitForFunction(y => scrollY !== y, before, { timeout: 10_000 });
    await page.mouse.click(1340, 370);
    const start = await page.evaluate(() => window.gardenFrames);
    await page.waitForFunction(frame => document.documentElement.matches(".playable.bare") &&
      window.gardenFrames >= frame + 3, start, { timeout: 15_000 });
    log(`scroll and enter ${i + 1} rendered three more frames`);
  }
}

async function check(browser, mode, name, route) {
  const prefix = `${output}/${mode}-${name}`;
  writeFileSync(prefix + ".log", "");
  const start = Date.now();
  function log(message) {
    const line = `${Date.now() - start} ms  ${message}`;
    appendFileSync(prefix + ".log", line + "\n");
    console.log(`[${mode} ${name}] ${line}`);
  }
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  let unavailable = false;
  const errors = [];
  page.on("console", (message) => {
    if (message.text() === "garden: WebGL2 unavailable") unavailable = true;
    log(`${message.type()} ${message.text()}`);
  });
  page.on("pageerror", (error) => { errors.push(error); log(error.stack); });
  page.on("requestfailed", (request) => log(`${request.url()} ${request.failure()?.errorText}`));
  page.on("response", (response) => {
    if (response.status() >= 400) log(`${response.status()} ${response.url()}`);
  });
  try {
    log(`${channel} ${browser.version()} ${route} ${process.env.GITHUB_SHA ?? "local"}`);
    await page.addInitScript(traceGraphics);
    await page.goto(`http://127.0.0.1:${server.address().port}${route}`, { waitUntil: "domcontentloaded" });
    if (name === "portfolio") {
      await page.mouse.click(1080, 375);
      log("clicked the meadow");
    }
    const state = await page.waitForSelector("html.no-ascii, #ascii.ready", { state: "attached", timeout: 90_000 });
    if (await state.evaluate((element) => element.classList.contains("no-ascii"))) {
      if (!unavailable || errors.length) throw new Error("Renderer failed during startup");
      log("no WebGL2 context");
      return "unavailable";
    }
    log("canvas ready");
    await page.locator("#meadow").waitFor({ state: "detached", timeout: 30_000 });
    const root = name === "plasma" ? "html" : "html.playable.bare";
    await page.locator(`${root} #scene-controls`).waitFor({ state: "visible", timeout: 30_000 });
    log("controls visible");
    if (name === "portfolio") {
      await page.screenshot({ path: prefix + "-entry.png" });
      await scrollAndEnter(page, log);
    }
    if (errors.length) throw errors[0];
    return "passed";
  } catch (error) {
    log(error.stack);
    return "failed";
  } finally {
    await page.screenshot({ path: prefix + ".png", timeout: 30_000 }).catch((error) => {
      log(error.message);
      process.exitCode = 1;
    });
    await page.close();
  }
}

async function run() {
  // Playwright normally opts into software WebGL. First observe the browser's own choice.
  for (const mode of ["default", "d3d11-warp", "swiftshader"]) {
    const browser = await chromium.launch({
      channel, chromiumSandbox: true,
      ignoreDefaultArgs: ["--enable-unsafe-swiftshader"],
      args: mode === "default" ? [] : ["--use-gl=angle", `--use-angle=${mode}`],
    });
    try {
      const result = await check(browser, mode, "portfolio", "/");
      if (result === "unavailable") continue;
      // Keep the lightweight comparison and standalone app results even if the portfolio stalled.
      const plasma = await check(browser, mode, "plasma", "/?scene=plasma");
      const app = await check(browser, mode, "garden", "/garden/");
      if ([result, plasma, app].some((status) => status !== "passed")) {
        throw new Error(`${channel} (${mode}): portfolio ${result}, plasma ${plasma}, garden ${app}`);
      }
      console.log(`Passed in ${channel} (${mode})`);
      return;
    } finally {
      await browser.close();
    }
  }
  throw new Error("No WebGL2 context in any mode");
}

server.listen(0, "127.0.0.1");
await once(server, "listening");
try {
  await run();
} finally {
  server.close();
}
