// =====================================================================
//  drawStrip(): paints the whole photo strip onto a <canvas>.
//  It's called again every time something changes (a new photo, the
//  theme, the text…) and always redraws everything from scratch.
// =====================================================================
import { FONTS, STRIP_UI_FONT, fontCss, type FontKey } from "./fonts";
import { BORDER, FRAME_H, FRAME_W, MARGIN, MID, PHOTO_H, PHOTO_W, QUOTE_Y, colX, layout, rowY, type Rows } from "./layout";
import { getTheme, heartIcon, type Theme, type ThemeKey } from "./themes";
import { roundRect } from "./stickers";

/** One person's column: their date and their photos (null = not taken yet). */
export interface Half {
  date: string;
  photos: (CanvasImageSource | null)[];
}

export interface StripSpec {
  rows: Rows;
  theme: ThemeKey;
  font: FontKey;
  quote: string;
  left: Half | null;           // null = an empty column waiting for the other person
  right: Half | null;
  active?: { col: number; row: number } | null; // the frame being shot right now (gets a pink outline)
  logo?: HTMLImageElement | null;
}

export function drawStrip(canvas: HTMLCanvasElement, spec: StripSpec) {
  const L = layout(spec.rows);
  if (canvas.width !== L.W) canvas.width = L.W;   // changing the size clears the canvas, so only when needed
  if (canvas.height !== L.H) canvas.height = L.H;
  const ctx = canvas.getContext("2d")!;
  const t = getTheme(spec.theme);

  ctx.fillStyle = t.paper;                         // 1) paper
  ctx.fillRect(0, 0, L.W, L.H);
  t.back?.(ctx, L, t);                             // 2) theme drawings behind ("?." = only if it exists)
  if (t.corner) {                                  // 3) little drawings in the corners
    const d = 40;
    for (const [x, y] of [[d, d], [L.W - d, d], [d, L.H - d], [L.W - d, L.H - d]]) t.corner(ctx, x, y, 0.85, t);
  }
  drawQuote(ctx, spec.quote, spec.font, t);        // 4) text at the top
  drawHalf(ctx, 0, spec.left, spec, t);            // 5) left column
  drawHalf(ctx, 1, spec.right, spec, t);           // 6) right column
  (t.icon ?? heartIcon)(ctx, MID, L.iconY, 1.1, t); // 7) icon between the dates
  drawBrand(ctx, L.brandY, t, spec.logo);          // 8) logo stamp
  t.front?.(ctx, L, t);                            // 9) theme drawings on top
  if (spec.active) drawActive(ctx, spec.active.col, spec.active.row); // 10) "you're shooting this one"
}

/** One column: photos in white frames (or empty frames) and the date underneath. */
function drawHalf(ctx: CanvasRenderingContext2D, col: number, half: Half | null, spec: StripSpec, t: Theme) {
  const L = layout(spec.rows);
  for (let i = 0; i < spec.rows; i++) {
    const x = colX(col), y = rowY(i);
    const photo = half?.photos[i] ?? null;
    if (!t.noBorder) drawWhiteFrame(ctx, x, y);
    const px = t.noBorder ? x : x + BORDER;        // where the photo itself goes
    const py = t.noBorder ? y : y + BORDER;
    const pw = t.noBorder ? FRAME_W : PHOTO_W;
    const ph = t.noBorder ? FRAME_H : PHOTO_H;
    if (photo) {
      drawCover(ctx, photo, px, py, pw, ph);
    } else {
      ctx.fillStyle = t.slot;
      ctx.fillRect(px, py, pw, ph);
      ctx.fillStyle = t.faint;
      ctx.font = `140px ${STRIP_UI_FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(half ? String(i + 1) : "?", px + pw / 2, py + ph / 2 + 6);
    }
  }
  const cx = colX(col) + FRAME_W / 2;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  if (half) {
    ctx.fillStyle = t.ink;
    ctx.globalAlpha = 0.78;
    ctx.font = `32px ${STRIP_UI_FONT}`;
    ctx.fillText(half.date, cx, L.dateY);
    ctx.globalAlpha = 1;
  } else {
    ctx.fillStyle = t.faint;                       // empty column: leave a note for them
    ctx.font = '700 52px "Gaegu", sans-serif';
    ctx.fillText("your turn ♡", cx, L.dateY + 6);
  }
}

/** A white photo frame with rounded corners and a soft shadow. */
function drawWhiteFrame(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.shadowColor = "rgba(90, 50, 60, 0.18)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = "#ffffff";
  roundRect(ctx, x, y, FRAME_W, FRAME_H, 14);
  ctx.restore();
}

/** Pink dashed outline round the frame being photographed. */
function drawActive(ctx: CanvasRenderingContext2D, col: number, row: number) {
  ctx.save();
  ctx.strokeStyle = "#ff8fab";
  ctx.lineWidth = 8;
  ctx.setLineDash([22, 14]);
  ctx.beginPath();
  ctx.roundRect?.(colX(col) - 6, rowY(row) - 6, FRAME_W + 12, FRAME_H + 12, 18);
  ctx.stroke();
  ctx.restore();
}

/** Draw an image so it COVERS the box (like CSS object-fit: cover), cropping the middle. */
export function drawCover(
  ctx: CanvasRenderingContext2D, src: CanvasImageSource, dx: number, dy: number, dw: number, dh: number,
) {
  const { w: sw, h: sh } = sizeOf(src);
  const scale = Math.max(dw / sw, dh / sh);        // zoom needed to cover both width and height
  const cw = dw / scale, ch = dh / scale;          // how much of the source we keep
  ctx.drawImage(src, (sw - cw) / 2, (sh - ch) / 2, cw, ch, dx, dy, dw, dh);
}

/** Width and height of anything we can draw (an <img>, a <canvas>, a <video>…). */
export function sizeOf(src: CanvasImageSource) {
  if (src instanceof HTMLImageElement) return { w: src.naturalWidth, h: src.naturalHeight };
  if (src instanceof HTMLVideoElement) return { w: src.videoWidth, h: src.videoHeight };
  const s = src as { width: number; height: number };
  return { w: s.width, h: s.height };
}

/** The text across the top. Long text wraps onto 2 lines in a smaller size. */
function drawQuote(ctx: CanvasRenderingContext2D, text: string, fontKey: FontKey, t: Theme) {
  if (!text) return;
  const f = FONTS[fontKey];
  const maxW = 1200 - 2 * MARGIN - 40;
  let size = f.big;
  ctx.font = fontCss(f, size);
  let lines = wrapText(ctx, text, maxW);
  if (lines.length > 1) {                          // too long → smaller, at most 2 lines
    size = f.small;
    ctx.font = fontCss(f, size);
    lines = wrapText(ctx, text, maxW).slice(0, 2);
  }
  const lineH = size * 1.2;
  const firstY = QUOTE_Y - ((lines.length - 1) * lineH) / 2;
  ctx.fillStyle = t.quoteInk ?? t.ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((line, i) => ctx.fillText(line, MID, firstY + i * lineH, maxW));
}

/** Split text into lines that fit maxW, word by word. */
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Small logo + "Soupz Photobooth", centred at the bottom. */
function drawBrand(ctx: CanvasRenderingContext2D, y: number, t: Theme, logo?: HTMLImageElement | null) {
  const size = 58, gap = 12, text = "Soupz Photobooth";
  ctx.font = `30px ${STRIP_UI_FONT}`;
  const left = MID - (size + gap + ctx.measureText(text).width) / 2;
  if (logo?.complete && logo.naturalWidth) ctx.drawImage(logo, left, y - size / 2, size, size);
  ctx.fillStyle = t.ink;
  ctx.globalAlpha = 0.82;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, left + size + gap, y + 2);
  ctx.globalAlpha = 1;
}
