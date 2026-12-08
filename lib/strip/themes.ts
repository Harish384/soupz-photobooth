// =====================================================================
//  Strip themes. Each theme is a set of colours, plus optional drawings:
//    back   = drawn on the paper first (behind the photos)
//    front  = drawn last (on top of everything)
//    icon   = what sits between the two dates (a heart if not set)
//    corner = a little drawing in each corner
//    noBorder = skip the white photo borders (the film strip looks better without)
// =====================================================================
import { at, catEar, catFace, heart, paw, plane, roundRect, sparkle, star, strawberry, type Ctx } from "./stickers";
import { FRAME_H, FRAME_W, GAP_Y, MID, W, colX, rowY, type Layout } from "./layout";

export interface Theme {
  name: string;
  paper: string;      // background colour
  slot: string;       // empty-frame colour
  ink: string;        // text colour
  faint: string;      // placeholder text colour
  accent: string;     // icon colour
  quoteInk?: string;  // colour of the text at the top (ink if not set)
  swatch?: string;    // CSS background for the little circle on the theme button
  noBorder?: boolean;
  back?: (ctx: Ctx, L: Layout, t: Theme) => void;
  front?: (ctx: Ctx, L: Layout, t: Theme) => void;
  icon?: (ctx: Ctx, x: number, y: number, s: number, t: Theme) => void;
  corner?: (ctx: Ctx, x: number, y: number, s: number, t: Theme) => void;
}

export const THEMES = {
  cream: {
    name: "Cream", paper: "#fff6ea", slot: "#ffe8ee", ink: "#5a3d42", faint: "#e7b9c4", accent: "#ff8fab",
    swatch: "linear-gradient(135deg, #fff6ea 45%, #ffb3c6 45% 70%, #ffe08a 70%)",
    back: creamStickers,
  },
  film: { name: "Noir", paper: "#141414", slot: "#262626", ink: "#f4f1ea", faint: "#5a5a5a", accent: "#ff8fab" },
  pink: {
    name: "Bubblegum", paper: "#ffd3df", slot: "#ffc0d0", ink: "#5b1532", faint: "#e690aa", accent: "#e0457a",
    back: bubblegumHearts,
  },
  sky: { name: "Sky", paper: "#cfe6f7", slot: "#b6d6ee", ink: "#173a5c", faint: "#7fa9cf", accent: "#ff8fab" },
  paper: { name: "Paper", paper: "#ffffff", slot: "#f3f0ee", ink: "#2b2b2b", faint: "#c9c3be", accent: "#ff6f91" },
  filmstrip: {
    name: "Film strip", paper: "#221e1b", slot: "#3a332e", ink: "#f6efe3", faint: "#6e625a", accent: "#ff9f1c",
    swatch: "linear-gradient(90deg, #221e1b 62%, #ff9f1c 62%)", noBorder: true,
    back: sprockets, front: frameCodes,
  },
  matcha: {
    name: "Strawberry matcha", paper: "#dfecc9", slot: "#cadfb0", ink: "#3d5a2a", faint: "#9cb97f", accent: "#e8455a",
    quoteInk: "#d63a52", swatch: "linear-gradient(135deg, #b9d79a 50%, #e8455a 50%)",
    icon: (ctx, x, y, s, t) => at(ctx, x, y, s, 0, () => strawberry(ctx, t.accent)),
    corner: (ctx, x, y, s, t) => at(ctx, x, y, s, 0.2, () => strawberry(ctx, t.accent)),
  },
  cat: {
    name: "Cat", paper: "#fde6cc", slot: "#f7d2ad", ink: "#5b3a29", faint: "#d8a67c", accent: "#f39a4c",
    swatch: "linear-gradient(135deg, #fde6cc 50%, #f39a4c 50%)",
    icon: (ctx, x, y, s, t) => at(ctx, x, y, s, 0, () => catFace(ctx, t.accent, t.ink)),
    corner: (ctx, x, y, s, t) => at(ctx, x, y, s, -0.3, () => { ctx.globalAlpha = 0.7; paw(ctx, t.accent); }),
    front: catEars,
  },
  travel: {
    name: "Travel", paper: "#fbf8f1", slot: "#ebe5d6", ink: "#1d3557", faint: "#b9b09b", accent: "#e63946",
    swatch: "repeating-linear-gradient(45deg, #e63946 0 4px, #fbf8f1 4px 6px, #1d4e89 6px 10px, #fbf8f1 10px 12px)",
    back: airmail, icon: flightPath,
  },
} satisfies Record<string, Theme>;

export type ThemeKey = keyof typeof THEMES;
export const isThemeKey = (k: unknown): k is ThemeKey => typeof k === "string" && Object.hasOwn(THEMES, k);

// ---------- the drawings each theme uses ----------

/** Cream: pink hearts, yellow stars and sparkles scattered round the edges and between the photos. */
function creamStickers(ctx: Ctx, L: Layout) {
  const PINK = "#ffb3c6", YELLOW = "#ffd966", DEEP = "#ff8fab";
  at(ctx, 40, 44, 0.75, -0.25, () => heart(ctx, PINK));
  at(ctx, W - 40, 46, 0.7, 0.2, () => star(ctx, YELLOW));
  at(ctx, 34, L.H - 44, 0.6, 0.15, () => star(ctx, YELLOW));
  at(ctx, W - 36, L.H - 46, 0.7, 0.25, () => heart(ctx, PINK));
  for (let i = 0; i < L.rows - 1; i++) {           // in the gaps between rows, down the middle
    const y = rowY(i) + FRAME_H + GAP_Y / 2;
    at(ctx, MID, y, 0.42, 0, () => (i % 2 ? heart(ctx, DEEP) : sparkle(ctx, YELLOW)));
  }
}

/** Bubblegum: a few tiny white hearts in the margins. */
function bubblegumHearts(ctx: Ctx, L: Layout) {
  ctx.globalAlpha = 0.8;
  for (let i = 0; i < L.rows; i++) {
    const y = rowY(i) + FRAME_H / 2;
    at(ctx, 30, y, 0.42, -0.2, () => heart(ctx, "#ffffff"));
    at(ctx, W - 30, y + 30, 0.42, 0.2, () => heart(ctx, "#ffffff"));
  }
  ctx.globalAlpha = 1;
}

/** Film strip: sprocket holes down both edges and between the columns. */
function sprockets(ctx: Ctx, L: Layout, t: Theme) {
  ctx.fillStyle = t.ink;
  ctx.globalAlpha = 0.9;
  for (let y = 14; y < L.H - 30; y += 46) {
    roundRect(ctx, 21, y, 18, 26, 4);
    roundRect(ctx, W - 39, y, 18, 26, 4);
  }
  const bottom = rowY(L.rows - 1) + FRAME_H - 22;
  for (let y = rowY(0) + 8; y < bottom; y += 46) roundRect(ctx, MID - 7, y, 14, 22, 4);
  ctx.globalAlpha = 1;
}

/** Film strip: tiny orange frame numbers, like the edge print on real film. */
function frameCodes(ctx: Ctx, L: Layout, t: Theme) {
  ctx.fillStyle = t.accent;
  ctx.font = '16px "Jua", sans-serif';
  ctx.textBaseline = "middle";
  for (let col = 0; col < 2; col++) {
    for (let i = 0; i < L.rows; i++) {
      ctx.textAlign = "right";
      ctx.fillText(`${i + 1}${col === 0 ? "A" : "B"} ▸`, colX(col) + FRAME_W, rowY(i) + FRAME_H + 13);
    }
    ctx.textAlign = "left";
    ctx.fillText("SOUPZ 400", colX(col), rowY(L.rows - 1) + FRAME_H + 13);
  }
}

/** Cat: two ears on top of every frame, so each photo looks like a cat's head. */
function catEars(ctx: Ctx, L: Layout, t: Theme) {
  for (let col = 0; col < 2; col++) {
    for (let i = 0; i < L.rows; i++) {
      const x = colX(col), y = rowY(i);
      at(ctx, x + 84, y, 1, 0, () => catEar(ctx, 1, t.accent));
      at(ctx, x + FRAME_W - 84, y, 1, 0, () => catEar(ctx, -1, t.accent));
    }
  }
}

/** Travel: red-and-blue airmail stripes around the edge. */
function airmail(ctx: Ctx, L: Layout) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, L.H);                          // the whole strip…
  ctx.rect(16, 16, W - 32, L.H - 32);              // …minus the inside
  ctx.clip("evenodd");                             // = only draw in the 16px border
  ctx.translate(W / 2, L.H / 2);
  ctx.rotate(-Math.PI / 4);                        // diagonal stripes
  for (let x = -2400; x < 2400; x += 72) {
    ctx.fillStyle = "#e63946";
    ctx.fillRect(x, -2400, 24, 4800);
    ctx.fillStyle = "#1d4e89";
    ctx.fillRect(x + 36, -2400, 24, 4800);
  }
  ctx.restore();
}

/** Travel: a little plane on a dotted flight path between the two dates. */
function flightPath(ctx: Ctx, x: number, y: number, s: number, t: Theme) {
  ctx.save();
  ctx.strokeStyle = t.ink;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 9]);
  ctx.beginPath();
  ctx.moveTo(x - 170, y + 8);
  ctx.quadraticCurveTo(x, y - 30, x + 170, y + 8);
  ctx.stroke();
  ctx.restore();
  at(ctx, x, y - 11, s, 0, () => plane(ctx, t.accent));
}

/** The default icon between the dates. */
export function heartIcon(ctx: Ctx, x: number, y: number, s: number, t: Theme) {
  at(ctx, x, y, s, 0, () => heart(ctx, t.accent));
}

/** Look up a theme with its full type (so optional parts like .back can be checked). */
export const getTheme = (key: ThemeKey): Theme => THEMES[key];
