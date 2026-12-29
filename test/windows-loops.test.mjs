import assert from "node:assert/strict";
import test from "node:test";
import { gardenLoops } from "../assets/js/ascii/garden/loops.js";
import { trimTemplates } from "../build/drawings.mjs";

test("Windows keeps the same loop limits in both preview and production shaders", () => {
  const source = [
    "  body: gardenLoops(/* glsl */ `",
    "    for (int j = -1; j <= 1; j++) {",
    "      for (int i = 0; i < 12; i++) shade(i, j);",
    "    }",
    "    for (int i = first; i < 5; i++) shade(i, 0);",
    "`),",
  ].join("\n");
  const production = trimTemplates(source);
  assert.ok(production.includes("for(int i=0;i<12;i++)"));
  for (const text of [source, production]) {
    const shader = text.split("`")[1];
    assert.equal(gardenLoops(shader, false), shader);
    const windows = gardenLoops(shader, true);
    assert.equal(windows.match(/uLoopStart \+ /g).length, 2);
    assert.equal(windows.replace("uniform highp int uLoopStart;\n", "").replaceAll("uLoopStart + ", ""), shader);
  }
});
