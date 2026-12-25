import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { trimDrawing, trimDrawings } from "../build/drawings.mjs";
import art, { FAMILIES } from "../assets/js/ascii/garden/draw/cards.js";

test("drawing cleanup preserves line endings, directives and token boundaries", () => {
  assert.equal(
    trimDrawing("  // leaf\r\n  #define SCALE 1.0 // keep\r  float x = - -1.0; // shade\n  \t"),
    "\r\n  #define SCALE 1.0 // keep\rfloat x = - -1.0;\n",
  );
  for (const source of [
    "  /* line one\n  // line two */ float x;\n",
    "  #define X \\\n  1.0 // continuation\n",
    '  "https://example.org"\n',
  ]) assert.equal(trimDrawing(source), source);
});

test("each bundled family retains its drawing, interpolated values and source lines", async () => {
  const { outputFiles } = await build({
    entryPoints: ["assets/js/ascii/garden/draw/cards.js"],
    plugins: [trimDrawings],
    format: "esm",
    bundle: true,
    minify: true,
    write: false,
  });
  const code = Buffer.from(outputFiles[0].contents).toString("base64");
  const { default: bundled } = await import("data:text/javascript;base64," + code);
  const cards = { cat: 123, regrow: 1234, bed: 0.34 };
  const before = art(cards), after = bundled(cards);
  const lines = (src) => src.split("\n").map((line) => line.split("//")[0].trim());
  assert.equal(after.vertex, before.vertex);
  for (let i = 0; i < FAMILIES; i++) {
    const raw = before.fragment(i), compact = after.fragment(i);
    assert.ok(compact.length < raw.length, `family ${i} was not trimmed`);
    assert.deepEqual(lines(compact), lines(raw), `family ${i} changed`);
  }
});
