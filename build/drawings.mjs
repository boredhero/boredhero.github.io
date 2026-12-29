import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

// Only these modules export pure GLSL strings. Read the evaluated exports
// so interpolation and JavaScript source never go through a shader regex.
const drawings = /[/\\]garden[/\\](cottage|draw[/\\](beans|decor|field|fox|fruiting|greens|herbs|kit|leafy|market|meadow|peppers|percy))\.js$/;

// Remove horizontal gaps beside single-token delimiters, or between an
// operator and a word or number. Never join operators (+ +, / *, < <),
// numeric pieces or identifiers. Leave potential exponent signs alone.
const delimiterGap = /[ \t]+(?=[()\[\]{},;])|(?<=[()\[\]{},;])[ \t]+/g;
const operatorGap = /(?<=[\w.])(?<![eEpP])[ \t]+(?=[?:=+*\/<>-])|(?<=[?:=+*\/<>-])[ \t]+(?=[\w.])/g;

export function trimDrawing(source) {
  // Leave unfamiliar syntax alone. Newlines keep shader error lines stable.
  if (source.includes("/*") || source.includes("\\")) return source;
  return source.replace(/[^\r\n]+/g, (line) => {
    if (/^\s*#|:\/\/|ODbL|copyright|@license/i.test(line) || line.includes("${")) return line;
    const start = line.indexOf("//");
    const code = start < 0 ? line : line.slice(0, start);
    if (/["']/.test(code)) return line;
    return code.trim().replace(delimiterGap, "").replace(operatorGap, "");
  });
}

// Mixed modules opt in one literal at a time. Accept only simple, single-line
// substitutions. Escapes, nested templates and block comments stay untouched.
const shader = /\/\* glsl \*\/ `((?:[^`\\$]|\$\{[^{}`$\\\r\n]*\})*)`/g;
export function trimTemplates(source) {
  return source.replace(shader, (literal, body, offset) => {
    // A marker quoted in text or a comment is not a declaration.
    const prefix = source.slice(source.lastIndexOf("\n", offset) + 1, offset);
    if (!/^(?: +body: (?:gardenLoops\()?|(?:export )?const \w+ = (?:[\w(){}, ]+ => )?)$/.test(prefix)) return literal;
    // Leave both ends intact: these can join another snippet mid-line.
    const first = body.indexOf("\n") + 1, last = body.lastIndexOf("\n");
    if (first >= last || body.includes("/*")) return literal;
    return "`" + body.slice(0, first) + trimDrawing(body.slice(first, last)) + body.slice(last) + "`";
  });
}

export const trimDrawings = {
  name: "trim-drawings",
  setup(build) {
    build.onLoad({ filter: drawings, namespace: "file" }, async ({ path }) => {
      const art = await import(pathToFileURL(path));
      // Fall back to esbuild's normal loader if this is no longer a set of shader snippets.
      if (!Object.values(art).every((s) => typeof s === "string" && s.includes("\n"))) return;
      const contents = Object.entries(art).map(([name, source]) => {
        const declaration = name === "default" ? "export default" : `export const ${name} =`;
        return `${declaration} ${JSON.stringify(trimDrawing(source))};`;
      });
      return { contents: contents.join("\n") };
    });
    build.onLoad({ filter: /[/\\]ascii[/\\].*\.js$/, namespace: "file" }, async ({ path }) => {
      return { contents: trimTemplates(await readFile(path, "utf8")) };
    });
  },
};
