import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { trimDrawing, trimDrawings, trimTemplates } from "../build/drawings.mjs";
import art, { FAMILIES } from "../assets/js/ascii/garden/draw/cards.js";

// GLSL ES 3.00 §§3.5, 4.1 and 5.1. Match the longest number or operator
// first. Preserve entire directive lines, and compare tokens line by line.
const token = /[a-zA-Z_]\w*|0[xX][\da-fA-F]+[uU]?|(?:\d+\.\d*|\.\d+)(?:[eE][+-]?\d+)?[fF]?|\d+[eE][+-]?\d+[fF]?|\d+[uU]?|<<=|>>=|\+\+|--|<<|>>|<=|>=|==|!=|&&|\|\||\^\^|[+\-*\/%&^|]=|\S/g;
const lines = source => source.split("\n").map(line =>
  /^\s*#/.test(line) ? [line] : line.split("//")[0].match(token) || [],
);

test("tight spacing cannot combine operators, numbers, names or comment delimiters", () => {
  const code = [
    "  #define INCR(a) a + 1 // keep",
    "  float add(float a, float b) { return a + b; }",
    "  int add(int a, int b) { return a + b; }",
    "  float x = 1.e-6 + .25f - -3E+2; x = x + ++x;",
    "  uint y = 0xFe + 2u; y >>= 1u; y <<= 2u;",
    "  x = a / / b; x = a / * b; x = a < < b; x = a - --b;",
    "  x = add( 1.0, 0.5 ); // short",
  ].join("\n");
  const result = trimDrawing(code);
  assert.deepEqual(lines(result), lines(code));
  assert.ok(result.endsWith("x=add(1.0,0.5);"));
  assert.ok(result.includes("0xFe +2u"));
  for (const [a, b] of [["1. e-3", "1.e-3"], ["a + +b", "a++b"], ["1 .0", "1.0"], ["float a", "floata"]]) {
    assert.notDeepEqual(lines(a), lines(b));
  }
});

test("drawing cleanup preserves line endings, directives and token boundaries", () => {
  assert.equal(
    trimDrawing("  // leaf\r\n  #define SCALE 1.0 // keep\r  float x = - -1.0; // shade\n  \t"),
    "\r\n  #define SCALE 1.0 // keep\rfloat x= - -1.0;\n",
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
  assert.deepEqual(lines(after.vertex), lines(before.vertex));
  for (let i = 0; i < FAMILIES; i++) {
    const raw = before.fragment(i), compact = after.fragment(i);
    assert.ok(compact.length < raw.length, `family ${i} was not trimmed`);
    assert.deepEqual(lines(compact), lines(raw), `family ${i} changed`);
  }
});

test("only marked GLSL literals are trimmed, with interpolation and source boundaries intact", () => {
  const source = [
    'const url = "https://example.org/a//b";',
    'const art = `//  /\\  //\n    // / //\n`;',
    'const shader = /* glsl */ `  prefix ',
    '  #define KEEP 1 // directive',
    '  // removed',
    '  float scale = ${size}; // interpolation',
    '  float x = - -1.0; // shade',
    '  // https://example.org/attribution',
    '  suffix  `;',
  ].join("\r\n");
  const result = trimTemplates(source);
  const quoted = 'const prefix = "/* glsl */ `";\n// retain this comment\nconst text = `line\n  // ASCII\n`;';
  assert.equal(trimTemplates(quoted), quoted);
  assert.equal(result, source.replace("/* glsl */ ", "").replace("  // removed", "").replace("  float x = - -1.0; // shade", "float x= - -1.0;"));
  for (const body of ["/* block */", "\\n", "${inner(`literal`)}", "${a +\nb}", "${fn({ nested: true })}"]) {
    const unknown = "const code = /* glsl */ `\n  // keep\n" + body + "\n`;";
    assert.equal(trimTemplates(unknown), unknown);
  }
});

async function compilePrograms(plugins) {
  const { outputFiles } = await build({
    stdin: {
      resolveDir: "assets/js/ascii",
      contents: `
        import { cardShaders } from "./cards.js";
        import { sceneShader, VERTEX, TEXT, CACHED_TEXT, STROKES, GLYPHS, MARKS } from "./shaders.js";
        import garden from "./scenes/garden.js";
        import pillars from "./scenes/pillars.js";
        import pittsburgh from "./scenes/pittsburgh.js";
        import plasma from "./scenes/plasma.js";
        const { cards } = garden;
        export const alphabet = [GLYPHS, MARKS, garden.falling.letters];
        export const programs = [
          ...[garden, pillars, pittsburgh, plasma].map(scene => sceneShader(scene.body)),
          VERTEX, TEXT, CACHED_TEXT, STROKES, ...garden.shaders, ...garden.falling.shaders, ...cards.contacts.shaders,
          ...Array.from({ length: cards.families + cards.wildlife.length }, (_, i) => cardShaders(garden, i)).flat(),
        ];`,
    },
    plugins, format: "esm", bundle: true, minify: true, write: false,
  });
  const code = Buffer.from(outputFiles[0].contents).toString("base64");
  return import("data:text/javascript;base64," + code);
}

test("every assembled shader preserves code on each line and every glyph stays identical", async (t) => {
  globalThis.location = { search: "" };
  t.after(() => { delete globalThis.location; });
  const before = await compilePrograms([]), after = await compilePrograms([trimDrawings]);
  assert.deepEqual(after.alphabet, before.alphabet);
  assert.equal(after.programs.length, before.programs.length);
  assert.match(after.programs[2], /OpenStreetMap contributors, ODbL/);
  for (const [i, raw] of before.programs.entries()) {
    assert.deepEqual(lines(after.programs[i]), lines(raw), `shader ${i} changed`);
  }
});
