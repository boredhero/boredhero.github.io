import { readFile, writeFile } from "node:fs/promises";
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

async function resizePhoto({ name, sizes, widths }) {
  const path = `assets/images/site/${name}`;
  const original = await readFile(`${path}.webp`);
  const { width, height } = await sharp(original).metadata();
  const choices = [];
  for (const w of widths) {
    // Keep the exact aspect ratio. If a smaller file saves little, the
    // browser can use the next larger size instead.
    if (w >= width || (w * height) % width !== 0) continue;
    const bytes = await sharp(original).resize(w).webp({ quality: 92, smartSubsample: true }).toBuffer();
    if (bytes.length > original.length * 0.85) continue;
    const url = `${path}-${w}.webp`;
    await writeFile(`dist/${url}`, bytes);
    choices.push(`${url} ${w}w`);
  }
  choices.push(`${path}.webp ${width}w`);
  return { src: `src="${path}.webp"`, sizes, srcset: choices.join(", ") };
}

export async function responsivePhotos(page) {
  for (const { src, sizes, srcset } of await Promise.all(photos.map(resizePhoto))) {
    if (!page.includes(src)) throw new Error(`Missing portfolio photo: ${src}`);
    page = page.replace(src, `${src} srcset="${srcset}" sizes="${sizes}"`);
  }
  return page;
}
