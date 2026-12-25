import { pathToFileURL } from "node:url";

// Only these modules export pure GLSL strings. Read the evaluated exports
// so interpolation and JavaScript source never go through a shader regex.
const drawings = /[/\\]garden[/\\]draw[/\\](beans|decor|field|fruiting|greens|herbs|kit|leafy|market|peppers|percy)\.js$/;

export function trimDrawing(source) {
  // Leave unfamiliar syntax alone. Newlines keep shader error lines stable.
  if (source.includes("/*") || source.includes("\\")) return source;
  return source.replace(/[^\r\n]+/g, (line) => {
    if (/^\s*#/.test(line)) return line;
    const start = line.indexOf("//");
    const code = start < 0 ? line : line.slice(0, start);
    if (/["']/.test(code)) return line;
    return code.trim();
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
  },
};
