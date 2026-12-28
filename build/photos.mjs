import { hash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

// Lazy images use the width of their box. The fallbacks follow the
// single-column breakpoint and the 74rem cap in site.css.
const project = "auto, (max-width: 820px) calc(100vw - 5rem), min(51vw, 38.5rem)";
const about = "auto, (max-width: 820px) calc(50vw - 3rem), min(34vw, 25.25rem)";
const seedlings = "auto, (max-width: 820px) calc(100vw - 5rem), min(59vw, 43rem)";

// Keep the camera pair and pool simulator at full resolution. Their
// timestamp, droplets and small menu text lose detail when re-encoded.
const photos = [
  { name: "noah-conservatory", sizes: "2.5rem", widths: [56, 96, 144, 192] },
  { name: "more-fuels", sizes: project, widths: [400, 700, 800] },
  { name: "noah-wall", sizes: about, widths: [192, 320, 432] },
  { name: "pittsburgh", sizes: about, widths: [192, 384, 432, 624, 864] },
  { name: "plant-seedlings", sizes: seedlings, widths: [400, 512, 704, 800, 960] },
];

// Keep one WebP per photo and width outside the published directory. A
// changed input, encoder or resize recipe invalidates the old result.
const cache = ".cache/photos";
const recipe = hash("sha256", await readFile(new URL(import.meta.url)));
const encoder = hash("sha256", JSON.stringify([process.platform, process.arch, sharp.versions]));

async function resizedWebp(original, name, width, sourceHash) {
  const file = `${cache}/${name}-${width}.webp`;
  const key = `${sourceHash} ${width} ${recipe} ${encoder}`;
  const stamp = (bytes) => `${key} ${hash("sha256", bytes)}`;
  try {
    const [bytes, saved] = await Promise.all([readFile(file), readFile(file + ".stamp", "utf8")]);
    if (stamp(bytes) === saved) return bytes;
  } catch { /* missing or unreadable cache entry */ }

  const bytes = await sharp(original).resize(width).webp({ quality: 92, smartSubsample: true }).toBuffer();
  // A partial write will fail the stamp check next time.
  try {
    await Promise.all([writeFile(file, bytes), writeFile(file + ".stamp", stamp(bytes))]);
  } catch { /* caching is optional */ }
  return bytes;
}

async function resizePhoto({ name, sizes, widths }) {
  const path = `assets/images/site/${name}`;
  const original = await readFile(`${path}.webp`);
  const { width, height } = await sharp(original).metadata();
  const sourceHash = hash("sha256", original);
  const resized = await Promise.all(widths.map(async (w) => {
    // Keep the exact aspect ratio. If a smaller file saves little, the
    // browser can use the next larger size instead.
    if (w >= width || (w * height) % width !== 0) return;
    const bytes = await resizedWebp(original, name, w, sourceHash);
    if (bytes.length > original.length * 0.85) return;
    const url = `${path}-${w}.webp`;
    await writeFile(`dist/${url}`, bytes);
    return `${url} ${w}w`;
  }));
  const choices = resized.filter(Boolean);
  choices.push(`${path}.webp ${width}w`);
  return { src: `src="${path}.webp"`, sizes, srcset: choices.join(", ") };
}

export async function responsivePhotos(page) {
  await mkdir(cache, { recursive: true }).catch(() => {});
  for (const { src, sizes, srcset } of await Promise.all(photos.map(resizePhoto))) {
    if (!page.includes(src)) throw new Error(`Missing portfolio photo: ${src}`);
    page = page.replace(src, `${src} srcset="${srcset}" sizes="${sizes}"`);
  }
  return page;
}
