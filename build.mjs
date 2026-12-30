import { hash } from "node:crypto";
import { cp, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "esbuild";
import { trimDrawings } from "./build/drawings.mjs";
import { fillPage, finishApp } from "./build/garden-app.mjs";
import { responsivePhotos } from "./build/photos.mjs";

// Keep stable paths for the raw preview and the Pages artifact.
await rm("dist", { recursive: true, force: true });
const files = [
  "CNAME", "LICENSE.txt", "roman_dinner",
  "assets/files", "assets/fonts", "assets/images", "assets/sounds",
];
// Keep the former background and favicon, and the notes on the sounds, in source only.
const archived = new Set([
  resolve("assets/images/old-page-bj.jpg"),
  resolve("assets/images/author_image.ico"),
  resolve("assets/sounds/README.md"),
]);
const scripts = [["background", "esm"], ["benchmark", "esm"], ["foliage-worker", "esm"], ["site", "iife"]];
await Promise.all([
  ...files.map((path) => cp(path, `dist/${path}`, { recursive: true, filter: (src) => !archived.has(resolve(src)) })),
  cp("garden/manifest.webmanifest", "dist/garden/manifest.webmanifest"),
  // Full CSS minification can round translucent colors to 8-bit alpha.
  build({ entryPoints: ["assets/css/site.css"], outdir: "dist/assets/css", minifyWhitespace: true }),
  ...scripts.map(([entry, format]) => build({
    entryPoints: [`assets/js/${entry}.js`],
    plugins: entry === "background" ? [trimDrawings] : [],
    outdir: "dist/assets/js",
    format,
    bundle: true,
    minify: true,
  })),
]);

// Hash the files we actually ship. Resolve the fonts before hashing the
// stylesheet so its URLs agree with the page's preloads.
async function version(file) {
  return hash("sha256", await readFile(`dist/${file}`)).slice(0, 16);
}

const index = await readFile("index.html", "utf8");
const pages = {
  "index.html": await responsivePhotos(index),
  "garden/index.html": fillPage(await readFile("garden/index.html", "utf8"), index),
};
let css = await readFile("dist/assets/css/site.css", "utf8");
for (const font of new Set(css.match(/fonts\/[\w.-]+\.woff2/g))) {
  const url = `${font}?v=${await version("assets/" + font)}`;
  css = css.replaceAll(`../${font}`, `../${url}`);
  for (const page in pages) pages[page] = pages[page].replaceAll(`assets/${font}`, `assets/${url}`);
}
await writeFile("dist/assets/css/site.css", css);

// Both pages share the same assets. Read each once, after the CSS is final.
const asset = /assets\/(?:css|js|sounds)\/[\w.-]+\.(?:css|js|mp3)/g;
const assets = new Set(Object.values(pages).flatMap((html) => html.match(asset) ?? []));
const versions = await Promise.all([...assets].map(async (file) => [file, await version(file)]));
await Promise.all(Object.entries(pages).map(([page, html]) => {
  for (const [file, id] of versions) html = html.replaceAll(file, `${file}?v=${id}`);
  return writeFile(`dist/${page}`, html);
}));
await finishApp("dist"); // last, since it takes a checksum of the files above
