import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

const INSTALL_ROW = '<button id="scene-install" class="scene-install" type="button" aria-haspopup="dialog">Install app</button>';
const INSTALL_MENU = `<div id="install-menu" class="install-menu" popover role="dialog" aria-label="Install app" tabindex="-1" autofocus>
      <p>Install app</p>
      <div data-for="prompt">
        <p id="install-note" role="status"></p>
        <button id="install-now" type="button">Install</button>
      </div>
      <ol data-for="share">
        <li>Tap Share. It may be inside the browser's menu.</li>
        <li>Scroll down and tap Add to Home Screen.</li>
        <li>Tap Add.</li>
      </ol>
    </div>
    `;

// Swaps one thing in the page, and stops the build if the page no longer has it.
function swap(html, pattern, replacement) {
  if (!pattern.test(html)) throw new Error(`The garden app expects ${pattern} in index.html`);
  return html.replace(pattern, () => replacement);
}

const between = (html, name) => {
  const found = html.match(new RegExp(`<!-- garden app: ${name} -->\\s*([^]*?)\\s*<!-- /garden app -->`));
  if (!found) throw new Error(`index.html has no "garden app: ${name}" part`);
  return found[1];
};

// The main page's scene and controls, without the ways back to the portfolio.
export function fillPage(template, index) {
  let controls = between(index, "controls");
  controls = swap(controls, /\n *<button id="scene-switch"[^]*?<\/button>/, "");
  controls = swap(controls, /\n *<button id="scene-clear"[^]*?<\/button>/, "");
  controls = swap(controls, /<a id="scene-install"[^]*?<\/a>/, INSTALL_ROW);
  controls = swap(controls, /(?=<button id="scene-more")/, INSTALL_MENU);
  controls = swap(controls, /aria-label="Background animation"/, 'aria-label="Garden settings"');
  return template.replace("{{scene}}", () => between(index, "scene")).replace("{{controls}}", () => controls);
}

// Everything the page loads, by its address from /garden/: what the page, its stylesheet and its manifest name.
export function collect(page, css, manifest) {
  const named = [
    ...[...page.matchAll(/(?:src|href|data-foliage)="((?:\.\.\/assets\/|manifest)[^"]+)"/g)].map((match) => match[1]),
    ...[...css.matchAll(/url\("?\.\.\/([^")]+)"?\)/g)].map((match) => `../assets/${match[1]}`),
    ...JSON.parse(manifest).icons.map(({ src }) => `..${src}`),
  ];
  return [...new Set(named)];
}

const digest = (data, encoding) => createHash("sha256").update(data).digest(encoding);
const checksum = (data) => `sha256-${digest(data, "base64")}`;

// The release is a hash of everything the app is made of, so nobody has to remember to raise it.
// read(address) returns a published file.
export async function makeApp({ page, css, manifest, worker, read }) {
  const sums = await Promise.all(collect(page, css, manifest).map(async (path) => [path, checksum(await read(path))]));
  const release = digest([page, worker, ...sums.flat()].join("\n"), "hex").slice(0, 12);
  const html = page.replaceAll("{{release}}", release);
  const files = { "./": checksum(html), ...Object.fromEntries(sums) };
  const head = `const RELEASE = ${JSON.stringify(release)};\nconst FILES = ${JSON.stringify(files, null, 2)};\n`;
  return { release, files, html, worker: head + worker };
}

// Adds the release to the built page, and writes its worker.
export async function finishApp(dist) {
  const [page, css, manifest, worker] = await Promise.all(
    [`${dist}/garden/index.html`, `${dist}/assets/css/site.css`, `${dist}/garden/manifest.webmanifest`, "garden/sw.js"].map((path) => readFile(path, "utf8")),
  );
  const app = await makeApp({ page, css, manifest, worker, read: (path) => readFile(`${dist}/garden/${path.split("?")[0]}`) });
  await writeFile(`${dist}/garden/index.html`, app.html);
  await writeFile(`${dist}/garden/sw.js`, app.worker);
}
