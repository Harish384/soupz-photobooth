// =====================================================================
//  Taking a photo and colour filters.
// =====================================================================
import { PHOTO_H, PHOTO_W } from "./strip/layout";
import { drawCover } from "./strip/draw";

export type FilterKey = "colour" | "bw" | "warm" | "soft";

export const FILTERS: Record<FilterKey, { name: string }> = {
  colour: { name: "Colour" },
  soft: { name: "Soft pink" },
  warm: { name: "Warm" },
  bw: { name: "B&W" },
};

/** Copy what the camera (or a picked photo) shows into a canvas the size of one strip photo. */
export function captureFrame(source: CanvasImageSource, mirror: boolean) {
  const c = document.createElement("canvas");      // an invisible canvas just for this photo
  c.width = PHOTO_W;
  c.height = PHOTO_H;
  const g = c.getContext("2d")!;
  if (mirror) {                                    // front camera: flip left↔right like a mirror
    g.translate(PHOTO_W, 0);
    g.scale(-1, 1);
  }
  drawCover(g, source, 0, 0, PHOTO_W, PHOTO_H);
  return c;
}

/** A filtered copy of a photo. The original stays untouched, so you can switch filters later. */
export function filtered(raw: HTMLCanvasElement, filter: FilterKey) {
  const c = document.createElement("canvas");
  c.width = raw.width;
  c.height = raw.height;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(raw, 0, 0);
  if (filter === "colour") return c;

  // A picture is a long list of numbers: [red, green, blue, alpha, red, green, …], 0–255 each.
  // We walk through it 4 numbers (= 1 pixel) at a time. Same idea as CS50's "filter" problem.
  const img = g.getImageData(0, 0, c.width, c.height);
  const p = img.data;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], gr = p[i + 1], b = p[i + 2];
    if (filter === "bw") {
      const grey = 0.299 * r + 0.587 * gr + 0.114 * b;     // our eyes are most sensitive to green
      p[i] = p[i + 1] = p[i + 2] = (grey - 128) * 1.12 + 128;
    } else if (filter === "warm") {
      p[i] = r * 1.08 + 12;
      p[i + 1] = gr * 1.02 + 4;
      p[i + 2] = b * 0.86;
    } else if (filter === "soft") {
      // brighten, lift the shadows, and tint everything a little pink
      p[i] = r * 0.85 + 255 * 0.15 + 6;
      p[i + 1] = gr * 0.85 + 255 * 0.12;
      p[i + 2] = b * 0.85 + 255 * 0.14 + 2;
    }
    // Numbers above 255 or below 0 get clamped automatically (it's a Uint8ClampedArray).
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** Load an image from a URL (a data URL or a file's temporary URL) and wait until it's ready. */
export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
