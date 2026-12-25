import { cp, rm } from "node:fs/promises";
import { build } from "esbuild";
import { trimDrawings } from "./build/drawings.mjs";

// Keep the same URLs in the source tree and the Pages artifact.
await rm("dist", { recursive: true, force: true });
const files = [
  "index.html", "CNAME", "LICENSE.txt", "roman_dinner",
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
