// Fonts for the text at the top of the strip.
// big = size for one line, small = size when it wraps onto two lines.
// Every font falls back to "Gaegu", a Korean handwriting font, so 한글 always looks cute too.

export type FontKey = "hand" | "korean" | "script" | "type" | "serif" | "round";

export interface StripFont {
  name: string;
  family: string;
  weight: string;
  style: "normal" | "italic";
  big: number;
  small: number;
}

export const FONTS: Record<FontKey, StripFont> = {
  hand:   { name: "Handwritten", family: "Caveat",           weight: "600", style: "normal", big: 72, small: 56 },
  korean: { name: "귀여운 손글씨",  family: "Gaegu",            weight: "700", style: "normal", big: 66, small: 52 },
  script: { name: "Script",      family: "Pacifico",         weight: "400", style: "normal", big: 56, small: 42 },
  type:   { name: "Typewriter",  family: "Special Elite",    weight: "400", style: "normal", big: 52, small: 40 },
  serif:  { name: "Elegant",     family: "Playfair Display", weight: "600", style: "italic", big: 60, small: 46 },
  round:  { name: "Rounded",     family: "Fredoka",          weight: "600", style: "normal", big: 60, small: 46 },
};

/** The canvas "font" text, e.g. 'italic 600 60px "Playfair Display", "Gaegu", sans-serif' */
export function fontCss(f: StripFont, size: number) {
  return `${f.style} ${f.weight} ${size}px "${f.family}", "Gaegu", sans-serif`;
}

/** The font used for dates, numbers and the logo stamp on the strip. */
export const STRIP_UI_FONT = '"Jua", "Gowun Dodum", sans-serif';

/** Wait until every strip font has downloaded, so the canvas never draws with a fallback. */
export function loadStripFonts() {
  return Promise.allSettled([
    document.fonts.load(`40px ${STRIP_UI_FONT}`),
    document.fonts.load('700 40px "Gaegu"'),
    ...Object.values(FONTS).map((f) => document.fonts.load(fontCss(f, 40))),
  ]);
}
