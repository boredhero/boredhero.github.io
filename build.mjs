import { hash } from "node:crypto";
import { cp, readFile, rm, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { trimDrawings } from "./build/drawings.mjs";

// Keep stable paths for the raw preview and the Pages artifact.
await rm("dist", { recursive: true, force: true });
const files = [
  "CNAME", "LICENSE.txt", "roman_dinner",
  "assets/files", "assets/fonts", "assets/images",
];
for (const path of files) {
  await cp(path, `dist/${path}`, { recursive: true });
}

// Full CSS minification can round translucent colors to 8-bit alpha.
await build({
  entryPoints: ["assets/css/site.css"],
  outdir: "dist/assets/css",
  minifyWhitespace: true,
});

for (const [entry, format] of [["background", "esm"], ["foliage-worker", "esm"], ["site", "iife"]]) {
  await build({
    entryPoints: [`assets/js/${entry}.js`],
    plugins: entry === "background" ? [trimDrawings] : [],
    outdir: "dist/assets/js",
    format,
    bundle: true,
    minify: true,
  });
}

// Hash the files we actually ship. Resolve the fonts before hashing the
// stylesheet so its URLs agree with the page's preloads.
async function version(file) {
  return hash("sha256", await readFile(`dist/${file}`)).slice(0, 16);
}

let html = await readFile("index.html", "utf8");
let css = await readFile("dist/assets/css/site.css", "utf8");
for (const font of new Set(css.match(/fonts\/[\w.-]+\.woff2/g))) {
  const url = `${font}?v=${await version("assets/" + font)}`;
  css = css.replaceAll(`../${font}`, `../${url}`);
  html = html.replaceAll(`assets/${font}`, `assets/${url}`);
}
await writeFile("dist/assets/css/site.css", css);

for (const file of new Set(html.match(/assets\/(?:css|js)\/[\w.-]+\.(?:css|js)/g))) {
  html = html.replaceAll(file, `${file}?v=${await version(file)}`);
}
await writeFile("dist/index.html", html);
