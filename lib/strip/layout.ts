// =====================================================================
//  Where everything sits on the strip. All numbers are canvas pixels.
//  The strip is always 1200px wide: two columns (left = whoever started,
//  right = whoever finished). Its height depends on how many rows you pick.
// =====================================================================

/** How many photos each person takes: 4 × 2, 3 × 2 or 2 × 2. */
export type Rows = 2 | 3 | 4;

export const GRIDS: Record<Rows, { label: string; hint: string }> = {
  4: { label: "4 × 2", hint: "classic 네컷" },
  3: { label: "3 × 2", hint: "medium" },
  2: { label: "2 × 2", hint: "quick" },
};

export const W = 1200;          // strip width
export const MARGIN = 60;       // space on the left and right edges
export const GUTTER = 40;       // space between the two columns
export const FRAME_W = 520;     // one white photo frame: (1200 - 60 - 60 - 40) / 2
export const FRAME_H = 400;
export const BORDER = 10;       // the white border around each photo
export const PHOTO_W = FRAME_W - BORDER * 2; // 500 — the photo inside the frame
export const PHOTO_H = FRAME_H - BORDER * 2; // 380
export const FRAME_TOP = 190;   // first frame starts here (the text goes above it)
export const GAP_Y = 26;        // space between frames going down
export const QUOTE_Y = 105;     // middle of the text at the top
export const FOOTER = 192;      // space under the last frame for dates + logo
export const MID = W / 2;       // x = 600, the line between the two halves

/** Everything that depends on the number of rows. */
export function layout(rows: Rows) {
  const H = FRAME_TOP + rows * FRAME_H + (rows - 1) * GAP_Y + FOOTER;
  return {
    rows,
    W,
    H,
    dateY: H - 125,  // where the dates are written
    iconY: H - 138,  // the little heart / strawberry / cat between the dates
    brandY: H - 60,  // the "Soupz Photobooth" stamp
  };
}
export type Layout = ReturnType<typeof layout>;

/** x of a column's frame: 0 = left, 1 = right */
export const colX = (col: number) => MARGIN + col * (FRAME_W + GUTTER);

/** y of a row's frame: 0 = top */
export const rowY = (row: number) => FRAME_TOP + row * (FRAME_H + GAP_Y);
