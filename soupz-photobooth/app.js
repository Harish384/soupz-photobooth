// =====================================================================
//  Soupz Photobooth — app.js
//  Read top to bottom:
//   1. settings (cloud, sizes, themes, fonts, filters, poses)
//   2. grabbing the HTML elements
//   3. the app's "state" (everything it remembers)
//   4. drawing the strip on the <canvas>
//   5. theme decorations (film holes, strawberries, cat ears, airmail…)
//   6. the camera + the countdown booth
//   7. photos from files (fallback when there's no live camera)
//   8. the cloud: saving a half and opening a link
//   9. views (start / finish / waiting / done) and sharing
//  10. downloading
//  11. small helpers
//  12. wiring buttons to functions, then starting up
// =====================================================================
"use strict"; // strict mode: the browser reports more mistakes instead of silently ignoring them


// ---------------------------------------------------------------------
// 1. SETTINGS
// ---------------------------------------------------------------------

// The cloud database (Firebase Firestore) that holds strips while they travel between you two.
const CLOUD = {
  projectId: "soupz-photobooth",
};

// The strip is 1200 x 2060 pixels. All positions below are in those pixels.
const W = 1200;
const H = 2060;
const MARGIN = 60;      // empty border on the left and right
const GUTTER = 40;      // gap between the left column and the right column
const FRAME_W = 520;    // width of one photo:  (1200 - 60 - 60 - 40) / 2 = 520
const FRAME_H = 400;    // height of one photo
const FRAME_TOP = 190;  // where the first photo starts (the text goes above it)
const GAP_Y = 26;       // gap between photos going down
const QUOTE_Y = 105;    // the middle of the text at the top
const DATE_Y = 1935;    // the line the dates are written on
const ICON_Y = 1922;    // the middle of the little icon between the two dates
const BRAND_Y = 2000;   // the middle of the "Soupz Photobooth" mark at the very bottom
const MID = W / 2;      // x = 600: the line that splits the two halves
const COUNTDOWN = 5;    // seconds before each photo
const TITLE_FONT = 'Glitten, "Playfair Display", Georgia, serif'; // Glitten if you add it, else Playfair

// Strip themes. Every theme has colours; some also have extra drawings:
//   back  = drawn on the paper first (behind the photos)
//   front = drawn last (on top)
//   icon  = what sits between the two dates (a heart if not set)
//   corner = a little drawing in each corner
// The draw functions live in section 5. (Functions can be used before the line they're written on.)
const THEMES = {
  film:      { name: "Noir",      paper: "#141414", slot: "#262626", ink: "#f4f1ea", faint: "#5a5a5a", accent: "#ff4f8b" },
  pink:      { name: "Bubblegum", paper: "#f7c5d5", slot: "#efb0c5", ink: "#5b1532", faint: "#c77d98", accent: "#c2185b" },
  sky:       { name: "Sky",       paper: "#bfdcf3", slot: "#a8cbea", ink: "#11314f", faint: "#6f9cc4", accent: "#ff4f8b" },
  paper:     { name: "Paper",     paper: "#ffffff", slot: "#ededed", ink: "#1a1a1a", faint: "#b9b9b9", accent: "#e0245e" },
  filmstrip: { name: "Film strip", paper: "#221e1b", slot: "#3a332e", ink: "#f6efe3", faint: "#6e625a", accent: "#ff9f1c",
               swatch: "linear-gradient(90deg, #221e1b 62%, #ff9f1c 62%)",
               back: drawSprockets, front: drawFrameCodes },
  matcha:    { name: "Strawberry matcha", paper: "#dce9c8", slot: "#c8dcae", ink: "#3d5a2a", faint: "#9cb97f", accent: "#e8455a",
               quoteInk: "#d63a52", swatch: "linear-gradient(135deg, #b9d79a 50%, #e8455a 50%)",
               icon: drawStrawberry, corner: drawStrawberry },
  cat:       { name: "Cat", paper: "#fde6cc", slot: "#f7d2ad", ink: "#5b3a29", faint: "#d8a67c", accent: "#f39a4c",
               swatch: "linear-gradient(135deg, #fde6cc 50%, #f39a4c 50%)",
               icon: drawCatFace, corner: drawPaw, front: drawCatEars },
  travel:    { name: "Travel", paper: "#fbf8f1", slot: "#ebe5d6", ink: "#1d3557", faint: "#b9b09b", accent: "#e63946",
               swatch: "repeating-linear-gradient(45deg, #e63946 0 4px, #fbf8f1 4px 6px, #1d4e89 6px 10px, #fbf8f1 10px 12px)",
               back: drawAirmail, icon: drawPlane },
};

// Fonts for the text at the top. big = size for one line, small = size when it wraps to two lines.
const FONTS = {
  hand:   { name: "Handwritten", family: "Caveat",           weight: "600", style: "normal", big: 72, small: 56 },
  script: { name: "Script",      family: "Pacifico",         weight: "400", style: "normal", big: 56, small: 42 },
  type:   { name: "Typewriter",  family: "Special Elite",    weight: "400", style: "normal", big: 52, small: 40 },
  serif:  { name: "Elegant",     family: "Playfair Display", weight: "600", style: "italic", big: 60, small: 46 },
  round:  { name: "Rounded",     family: "Fredoka",          weight: "600", style: "normal", big: 60, small: 46 },
};

// Photo filters. The real work happens in applyFilter() further down.
const FILTERS = {
  colour: { name: "Colour" },
  bw:     { name: "B&W" },
  warm:   { name: "Warm" },
};

// Pose ideas. Each new strip picks 4 at random.
const POSES = [
  "Big cheesy smile", "Silly face", "Look surprised", "Blow a kiss",
  "Peace sign", "Pretend to sleep", "Point at the camera", "Your best model look",
  "Hand heart", "Laugh like I said something funny", "Thinking face", "Wink",
];


// ---------------------------------------------------------------------
// 2. GRAB THE HTML ELEMENTS
// ---------------------------------------------------------------------

// A tiny shortcut: $("video") instead of typing document.getElementById("video") every time.
const $ = (id) => document.getElementById(id);

const video = $("video");                 // live camera feed
const strip = $("strip");                 // the <canvas> we draw the strip on
const ctx = strip.getContext("2d");       // the "pen" we draw with on that canvas
const booth = $("booth"), cabin = $("cabin"), printEl = $("print");
const statusEl = $("status"), statusText = $("statusText"), refreshBtn = $("refreshBtn"), newBtn = $("newBtn");
const camOff = $("camOff"), camBtn = $("camBtn"), camMsg = $("camMsg");
const ghost = $("ghost"), poseEl = $("pose"), countEl = $("count"), flashEl = $("flash");
const step2 = $("step2"), quoteInput = $("quoteInput");
const themeGroup = $("themeGroup"), shootBtn = $("shootBtn");
const sendBtn = $("sendBtn"), saveBtn = $("saveBtn"), outMsg = $("outMsg");
const sharePanel = $("sharePanel"), linkBox = $("linkBox"), shareBtn = $("shareBtn"), copyBtn = $("copyBtn");
const shotInput = $("shotInput");


// ---------------------------------------------------------------------
// 3. STATE — everything the app needs to remember, kept in one object
// ---------------------------------------------------------------------
const state = {
  // Which screen we're on:
  //  "start"   = you're shooting the LEFT half of a new strip
  //  "finish"  = you opened their link and are shooting the RIGHT half
  //  "waiting" = you sent your half and are waiting for theirs
  //  "done"    = both halves are in
  //  "loading" / "error" = while opening a link
  view: "start",
  theme: "film",          // key into THEMES
  font: "hand",           // key into FONTS (for the text at the top)
  filter: "colour",       // key into FILTERS
  quote: "",              // text at the top (from the cloud when you open a link)
  raw: [null, null, null, null],    // YOUR 4 photos without a filter (null = not taken yet)
  shots: [null, null, null, null],  // the same photos WITH the filter (these get drawn)
  poses: [],              // the 4 pose prompts for this strip
  id: null,               // this strip's id in the cloud (it's also in the link: ?s=id)
  starter: null,          // the LEFT half from the cloud: { date, photos: [4 image URLs], imgs: [4 images] }
  finisher: null,         // the RIGHT half from the cloud, once it's been sent
  shareText: "",          // the message that goes with the link
  stream: null,           // the live camera, once it's on
  busy: false,            // true during a countdown or upload, so buttons can't be double-pressed
  blob: null,             // the strip as a JPEG file, ready to download
  pickingFor: 0,          // which frame the file picker is filling
};

// The logo, loaded once so we can stamp it on every strip. Redraw when it arrives.
const logo = new Image();
logo.onload = () => update();
logo.src = "logo.webp";

let audio = null;            // for the beep sounds (created on first click — browsers require that)
let claudeDownloads = null;  // only used when this page runs inside Claude's preview window


// ---------------------------------------------------------------------
// 4. DRAWING THE STRIP
// ---------------------------------------------------------------------

// x position of a column: 0 = left (whoever started), 1 = right (whoever finished)
function colX(col) {
  return MARGIN + col * (FRAME_W + GUTTER);
}

// y position of a row: 0 = top photo ... 3 = bottom photo
function rowY(row) {
  return FRAME_TOP + row * (FRAME_H + GAP_Y);
}

// Which column is "mine" while shooting?
function myCol() {
  return state.view === "finish" ? 1 : 0;
}

// My half as it is right now (today's date and my photos).
function liveHalf() {
  return { date: today(), imgs: state.shots };
}

// Which half goes in which column, depending on the view. null = an empty column.
function columns() {
  if (state.view === "start") return [liveHalf(), null];
  if (state.view === "finish") return [state.starter, liveHalf()];
  return [state.starter, state.finisher];         // waiting (finisher is still null) or done
}

// Redraw the WHOLE strip from scratch. We call this every time anything changes.
function render() {
  const t = THEMES[state.theme];
  const [left, right] = columns();

  ctx.fillStyle = t.paper;                        // 1) paper
  ctx.fillRect(0, 0, W, H);
  if (t.back) t.back(t);                          // 2) theme drawings behind everything
  if (t.corner) drawCorners(t);                   // 3) little drawings in the corners
  drawQuote(state.view === "start" ? quoteInput.value.trim() : state.quote, t); // 4) text at the top
  drawHalf(0, left, t);                           // 5) left column + its date
  drawHalf(1, right, t);                          // 6) right column + its date
  (t.icon || drawHeart)(MID, ICON_Y, 1.1, t);     // 7) icon between the dates (heart by default)
  drawBrand(t);                                   // 8) logo at the bottom
  if (t.front) t.front(t);                        // 9) theme drawings on top
}

// One column: 4 photos (or empty boxes) plus the date under it.
function drawHalf(col, half, t) {
  for (let i = 0; i < 4; i++) {
    const img = half && half.imgs[i];              // the photo, if there is one
    if (img) ctx.drawImage(img, colX(col), rowY(i), FRAME_W, FRAME_H);
    else drawSlot(colX(col), rowY(i), half ? String(i + 1) : "?", t);
  }
  const cx = colX(col) + FRAME_W / 2;              // centre of the column
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";                 // y = the line letters "sit" on
  if (half) {
    ctx.fillStyle = t.ink;
    ctx.globalAlpha = 0.75;                        // 75% see-through for a softer look
    ctx.font = "600 30px Outfit, sans-serif";
    ctx.fillText(half.date, cx, DATE_Y);
    ctx.globalAlpha = 1;                           // always reset it
  } else {
    ctx.fillStyle = t.faint;                       // empty column: leave a note for them
    ctx.font = "600 58px Caveat, cursive";
    ctx.fillText("your turn", cx, DATE_Y + 8);
  }
}

// An empty photo box with a big faint label in the middle.
function drawSlot(x, y, label, t) {
  ctx.fillStyle = t.slot;
  ctx.fillRect(x, y, FRAME_W, FRAME_H);
  ctx.fillStyle = t.faint;
  ctx.font = "600 150px Outfit, sans-serif";
  ctx.textAlign = "center";        // x is the CENTRE of the text
  ctx.textBaseline = "middle";     // y is the MIDDLE of the text
  ctx.fillText(label, x + FRAME_W / 2, y + FRAME_H / 2 + 6);
}

// The CSS-style font text for the chosen quote font, e.g. 'italic 600 60px "Playfair Display", sans-serif'
function fontCss(f, size) {
  return `${f.style} ${f.weight} ${size}px "${f.family}", sans-serif`;
}

// The text across the top. Long text wraps onto 2 lines in a smaller size.
function drawQuote(text, t) {
  if (!text) return;                               // nothing typed: leave the top plain
  const f = FONTS[state.font];
  const maxW = W - 2 * MARGIN - 40;
  let size = f.big;
  ctx.font = fontCss(f, size);
  let lines = wrapText(text, maxW);
  if (lines.length > 1) {                          // too long for one line → smaller, max 2 lines
    size = f.small;
    ctx.font = fontCss(f, size);
    lines = wrapText(text, maxW).slice(0, 2);
  }
  const lineH = size * 1.2;
  const firstY = QUOTE_Y - ((lines.length - 1) * lineH) / 2;   // centre the block of lines
  ctx.fillStyle = t.quoteInk || t.ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((line, i) => ctx.fillText(line, MID, firstY + i * lineH, maxW));
}

// Split text into lines that fit maxW, word by word (uses the current ctx.font).
function wrapText(text, maxW) {
  const lines = [];
  let line = "";
  for (const word of text.split(" ")) {
    const test = line ? line + " " + word : word;  // the line if we add this word
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);                            // too wide: finish this line...
      line = word;                                 // ...and start a new one with the word
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// Small logo + "Soupz Photobooth", centred at the bottom of the strip.
function drawBrand(t) {
  const size = 58;
  const text = "Soupz Photobooth";
  ctx.font = `600 28px ${TITLE_FONT}`;
  const textW = ctx.measureText(text).width;       // how wide the text will be
  const left = MID - (size + 12 + textW) / 2;      // start here so logo + gap + text is centred
  if (logo.complete && logo.naturalWidth) {        // only once the logo has loaded
    ctx.drawImage(logo, left, BRAND_Y - size / 2, size, size);
  }
  ctx.fillStyle = t.ink;
  ctx.globalAlpha = 0.8;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, left + size + 12, BRAND_Y + 2);
  ctx.globalAlpha = 1;
}


// ---------------------------------------------------------------------
// 5. THEME DECORATIONS
// ---------------------------------------------------------------------
// Each icon is designed around (0,0) at a small size, then moved and scaled into place
// with ctx.translate + ctx.scale. ctx.save()/ctx.restore() put the pen back afterwards.

// A heart (the default icon).
function drawHeart(cx, cy, s, t) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(0, 24);                                // bottom tip
  ctx.bezierCurveTo(-34, 2, -24, -26, 0, -10);      // left bump, ending at the top dip
  ctx.bezierCurveTo(24, -26, 34, 2, 0, 24);         // right bump, back to the tip
  ctx.fillStyle = t.accent;
  ctx.fill();
  ctx.restore();
}

// The same little drawing in all 4 corners.
function drawCorners(t) {
  const d = 40;                                     // distance from the edge
  [[d, d], [W - d, d], [d, H - d], [W - d, H - d]].forEach(([x, y]) => t.corner(x, y, 0.85, t));
}

// FILM STRIP: sprocket holes down both edges and between the columns.
function drawSprockets(t) {
  ctx.fillStyle = t.ink;
  ctx.globalAlpha = 0.9;
  for (let y = 14; y < H - 30; y += 46) {           // edge holes, top to bottom
    roundRect(21, y, 18, 26, 4);
    roundRect(W - 39, y, 18, 26, 4);
  }
  for (let y = FRAME_TOP + 8; y < rowY(3) + FRAME_H - 22; y += 46) { // middle holes, beside the photos only
    roundRect(MID - 7, y, 14, 22, 4);
  }
  ctx.globalAlpha = 1;
}

// FILM STRIP: tiny orange frame numbers, like the edge print on real film.
function drawFrameCodes(t) {
  ctx.fillStyle = t.accent;
  ctx.font = "600 16px Outfit, sans-serif";
  ctx.textBaseline = "middle";
  for (let col = 0; col < 2; col++) {
    for (let i = 0; i < 4; i++) {
      ctx.textAlign = "right";
      ctx.fillText(`${i + 1}${col === 0 ? "A" : "B"} ▸`, colX(col) + FRAME_W, rowY(i) + FRAME_H + 13);
    }
    ctx.textAlign = "left";
    ctx.fillText("SOUPZ 400", colX(col), rowY(3) + FRAME_H + 13);
  }
}

// STRAWBERRY: a red berry with seeds and green leaves.
function drawStrawberry(cx, cy, s, t) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.beginPath();                                  // the berry
  ctx.moveTo(0, 22);
  ctx.bezierCurveTo(-24, 6, -22, -14, 0, -12);
  ctx.bezierCurveTo(22, -14, 24, 6, 0, 22);
  ctx.fillStyle = t.accent;
  ctx.fill();
  ctx.fillStyle = "#ffe9a8";                        // seeds
  [[-8, -3], [0, -5], [8, -3], [-5, 5], [5, 5], [0, 12]].forEach(([x, y]) => {
    ctx.beginPath();
    ctx.ellipse(x, y, 1.6, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = "#5c9a3a";                        // leaves
  [[-7, -14, -0.5], [7, -14, 0.5], [0, -17, 0]].forEach(([x, y, a]) => {
    ctx.beginPath();
    ctx.ellipse(x, y, 7, 3.2, a, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

// CAT: a little ginger cat face.
function drawCatFace(cx, cy, s, t) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.fillStyle = t.accent;
  ctx.beginPath();                                  // ears
  ctx.moveTo(-22, -6); ctx.lineTo(-18, -28); ctx.lineTo(-4, -16); ctx.closePath();
  ctx.moveTo(22, -6); ctx.lineTo(18, -28); ctx.lineTo(4, -16); ctx.closePath();
  ctx.fill();
  ctx.beginPath();                                  // head
  ctx.ellipse(0, 2, 25, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = t.ink;                            // eyes
  ctx.beginPath(); ctx.arc(-9, 0, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(9, 0, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#f2789f";                        // nose
  ctx.beginPath(); ctx.moveTo(-3.5, 7); ctx.lineTo(3.5, 7); ctx.lineTo(0, 11); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// CAT: a paw print.
function drawPaw(cx, cy, s, t) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.rotate(-0.3);
  ctx.fillStyle = t.accent;
  ctx.globalAlpha = 0.7;
  ctx.beginPath(); ctx.ellipse(0, 6, 10, 8.5, 0, 0, Math.PI * 2); ctx.fill();   // main pad
  [[-11, -5], [-4, -12], [4, -12], [11, -5]].forEach(([x, y]) => {              // 4 toes
    ctx.beginPath(); ctx.arc(x, y, 4.2, 0, Math.PI * 2); ctx.fill();
  });
  ctx.restore();
}

// CAT: two ears on top of every photo, so each frame looks like a cat's head.
function drawCatEars(t) {
  for (let col = 0; col < 2; col++) {
    for (let i = 0; i < 4; i++) {
      const x = colX(col), y = rowY(i);
      catEar(x + 84, y, 1, t);                      // left ear
      catEar(x + FRAME_W - 84, y, -1, t);           // right ear (flipped)
    }
  }
}
function catEar(cx, baseY, dir, t) {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(dir, 1);                                // dir = -1 mirrors the ear
  ctx.fillStyle = t.accent;
  ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(-18, -23); ctx.lineTo(10, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#f7b6c4";                        // pink inside
  ctx.beginPath(); ctx.moveTo(-17, 0); ctx.lineTo(-14, -13); ctx.lineTo(1, 0); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// TRAVEL: red-and-blue airmail stripes around the edge.
function drawAirmail(t) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);                             // the whole strip...
  ctx.rect(16, 16, W - 32, H - 32);                 // ...minus the inside
  ctx.clip("evenodd");                              // = only draw in the 16px border
  ctx.translate(W / 2, H / 2);
  ctx.rotate(-Math.PI / 4);                         // turn 45° so the stripes are diagonal
  for (let x = -2400; x < 2400; x += 72) {
    ctx.fillStyle = "#e63946";
    ctx.fillRect(x, -2400, 24, 4800);
    ctx.fillStyle = "#1d4e89";
    ctx.fillRect(x + 36, -2400, 24, 4800);
  }
  ctx.restore();
}

// TRAVEL: a little plane on a dotted flight path between the two dates.
function drawPlane(cx, cy, s, t) {
  ctx.save();
  ctx.strokeStyle = t.ink;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 9]);                          // dashed line: 8px line, 9px gap
  ctx.beginPath();
  ctx.moveTo(cx - 170, cy + 8);
  ctx.quadraticCurveTo(cx, cy - 30, cx + 170, cy + 8);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(cx, cy - 11);                       // the top of the curve
  ctx.scale(s, s);
  ctx.fillStyle = t.accent;
  ctx.beginPath();                                  // a plane seen from above, pointing right
  ctx.moveTo(26, 0); ctx.lineTo(10, -4); ctx.lineTo(-2, -22); ctx.lineTo(-8, -22); ctx.lineTo(0, -4);
  ctx.lineTo(-16, -4); ctx.lineTo(-22, -12); ctx.lineTo(-26, -12); ctx.lineTo(-22, 0); ctx.lineTo(-26, 12);
  ctx.lineTo(-22, 12); ctx.lineTo(-16, 4); ctx.lineTo(0, 4); ctx.lineTo(-8, 22); ctx.lineTo(-2, 22);
  ctx.lineTo(10, 4); ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// A filled rectangle with rounded corners.
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);  // newer browsers
  else ctx.rect(x, y, w, h);                        // older ones: plain corners
  ctx.fill();
}


// ---------------------------------------------------------------------
// 6. CAMERA + COUNTDOWN BOOTH
// ---------------------------------------------------------------------

// Ask for the camera and show it in the <video>.
async function startCamera() {
  unlockAudio();
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    return cameraUnavailable("This browser can't open a camera here.");
  }
  try {
    // "await" = wait here until the user says yes/no to the permission popup.
    state.stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } }, // front camera
      audio: false,
    });
    video.srcObject = state.stream;   // plug the camera into the <video>
    await video.play();
    camOff.hidden = true;             // hide the "Turn on camera" overlay
  } catch (err) {
    cameraUnavailable(err.name === "NotAllowedError"
      ? "Camera permission was blocked."
      : "Couldn't find or open a camera.");
  }
  update();
}

// No live camera? The app still works: you add photos one by one instead.
function cameraUnavailable(why) {
  state.stream = null;
  camBtn.hidden = true;
  camMsg.textContent = why + " You can still add photos one at a time with the button below.";
  update();
}

// The main booth: countdown + flash for every empty frame, one after another.
async function runBooth() {
  unlockAudio();
  if (state.busy) return;
  if (nextEmpty() === -1) resetShots();                          // all 4 full → start over
  if (!state.stream) return pickPhotoFor(nextEmpty());           // no camera → file picker

  const todo = [0, 1, 2, 3].filter((i) => !state.shots[i]);      // the empty frames, e.g. [0,1,2,3]
  $("viewfinder").scrollIntoView({ behavior: "smooth", block: "center" }); // phones: show the camera
  setBusy(true);
  for (const i of todo) {
    await shootFrame(i);   // wait for this photo to finish before starting the next
    await sleep(800);      // a short breather between photos
  }
  setBusy(false);
  if (nextEmpty() === -1) celebrate();
}

// Take ONE photo for frame i (used by the booth and by "tap to retake").
async function shootFrame(i) {
  showHint(i);
  for (let n = COUNTDOWN; n >= 1; n--) {  // 5, 4, 3, 2, 1
    showCount(n);
    beep(660);
    await sleep(1000);                    // wait 1 second
  }
  showCount("");
  beep(1320, 0.2);                        // higher "click" sound
  restartAnimation(flashEl, "go");        // white flash
  state.raw[i] = captureFrame(video, video.videoWidth, video.videoHeight, true);
  state.shots[i] = filtered(state.raw[i]);
  render();
}

// Retake a single frame when you tap it on the strip.
async function retake(i) {
  if (state.busy) return;
  if (!state.stream) return pickPhotoFor(i);
  unlockAudio();
  setBusy(true);
  await shootFrame(i);
  setBusy(false);
  if (nextEmpty() === -1) celebrate();
}

// Copy what the camera (or a photo) shows into a new small canvas the size of one frame.
function captureFrame(source, sourceW, sourceH, mirror) {
  const c = document.createElement("canvas");  // an invisible canvas, just for this one photo
  c.width = FRAME_W;
  c.height = FRAME_H;
  const g = c.getContext("2d");
  if (mirror) {                                // flip left↔right so it matches the mirrored preview
    g.translate(FRAME_W, 0);
    g.scale(-1, 1);
  }
  drawCover(g, source, sourceW, sourceH, FRAME_W, FRAME_H);
  return c;
}

// Draw an image so it COVERS the whole box (like CSS object-fit: cover):
// zoom until there are no empty bars, then crop the middle.
function drawCover(g, src, sw, sh, dw, dh) {
  const scale = Math.max(dw / sw, dh / sh);    // the zoom needed to cover both width and height
  const cw = dw / scale;                       // how much of the source we keep (width)...
  const ch = dh / scale;                       // ...and height
  const cx = (sw - cw) / 2;                    // start the crop here so it's centred (x)...
  const cy = (sh - ch) / 2;                    // ...and (y)
  g.drawImage(src, cx, cy, cw, ch, 0, 0, dw, dh); // drawImage(source, crop x,y,w,h, destination x,y,w,h)
}

// Make a filtered copy of a photo (the original stays untouched, so you can switch filters later).
function filtered(rawCanvas) {
  const c = document.createElement("canvas");
  c.width = FRAME_W;
  c.height = FRAME_H;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(rawCanvas, 0, 0);
  applyFilter(g, state.filter);
  return c;
}

// Change every pixel's colour. A picture is a long list of numbers:
// [red, green, blue, alpha,  red, green, blue, alpha, ...] — 4 numbers per pixel, each 0–255.
// (Same idea as the "filter" problem in CS50, just in JavaScript.)
function applyFilter(g, name) {
  if (name === "colour") return;                       // no filter: nothing to do
  const img = g.getImageData(0, 0, FRAME_W, FRAME_H);  // read all the pixels
  const p = img.data;                                  // the list of numbers
  for (let i = 0; i < p.length; i += 4) {              // jump 4 at a time = one pixel per loop
    const r = p[i], gr = p[i + 1], b = p[i + 2];
    if (name === "bw") {
      // Grey = a weighted average (our eyes are most sensitive to green), plus a bit of contrast.
      const grey = 0.299 * r + 0.587 * gr + 0.114 * b;
      const v = (grey - 128) * 1.15 + 128;
      p[i] = p[i + 1] = p[i + 2] = v;                  // same value in R, G and B = grey
    } else if (name === "warm") {
      p[i] = r * 1.08 + 12;                            // more red
      p[i + 1] = gr * 1.02 + 4;                        // a touch more green
      p[i + 2] = b * 0.86;                             // less blue → warmer
    }
    // Values above 255 or below 0 are clamped automatically by this kind of list (Uint8ClampedArray).
  }
  g.putImageData(img, 0, 0);                           // write the changed pixels back
}

// Show what to do for frame i: a pose idea, or (finish view) their photo to copy.
function showHint(i) {
  const shooting = state.view === "start" || state.view === "finish";
  if (i < 0 || !shooting) {                            // nothing left to shoot
    poseEl.hidden = true;
    ghost.hidden = true;
    return;
  }
  if (state.view === "finish") {
    ghost.src = state.starter.photos[i];               // their photo for this row
    ghost.hidden = false;
    poseEl.textContent = `Frame ${i + 1} · copy the pose`;
  } else {
    ghost.hidden = true;
    poseEl.textContent = `Frame ${i + 1} · ${state.poses[i]}`;
  }
  poseEl.hidden = false;
}

// Big countdown number with a "pop" animation.
function showCount(n) {
  countEl.textContent = n;
  if (n !== "") restartAnimation(countEl, "pop");
}


// ---------------------------------------------------------------------
// 7. PHOTOS FROM FILES (no live camera)
// ---------------------------------------------------------------------

// Open the hidden file picker for frame i. On phones it opens the front camera.
function pickPhotoFor(i) {
  state.pickingFor = i < 0 ? 0 : i;
  shotInput.value = "";       // reset, so choosing the same file twice still counts as a change
  shotInput.click();
}

// Runs after a photo is chosen in the picker.
async function onPhotoPicked() {
  const file = shotInput.files[0];
  if (!file) return;                                   // they cancelled
  try {
    const img = await loadImage(URL.createObjectURL(file));
    const i = state.pickingFor;
    state.raw[i] = captureFrame(img, img.naturalWidth, img.naturalHeight, false);
    state.shots[i] = filtered(state.raw[i]);
    update();
    if (nextEmpty() === -1) celebrate();
  } catch {
    say(outMsg, "That file couldn't be opened as a photo.");
  }
}


// ---------------------------------------------------------------------
// 8. THE CLOUD (Firebase Firestore, talked to with plain fetch)
// ---------------------------------------------------------------------
// Firestore is Google's online database. We talk to it with its "REST API":
// ordinary web requests (like loading a page) that send and receive JSON text.
// Each strip is one "document" in a collection called "strips":
//   strips/{id} = { theme, quote, font, starter: {date, photos}, finisher: {date, photos} }
// The photos are saved as text ("data URLs"), which is fine for 8 small JPEGs.

function cloudReady() {
  return CLOUD.projectId !== "";
}

// Build the web address for a document, e.g. .../documents/strips/AbC123
function cloudUrl(path, query = "") {
  const base = `https://firestore.googleapis.com/v1/projects/${CLOUD.projectId}/databases/(default)/documents/${path}`;
  return query ? `${base}?${query}` : base;
}

// Save a brand-new strip (your half) under a new id.
async function cloudCreate(id, data) {
  const res = await fetch(cloudUrl("strips", `documentId=${id}`), {
    method: "POST",                                    // POST = "create something"
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fields: toFields(data) }),  // JSON.stringify turns an object into text
  });
  if (!res.ok) throw new Error(`upload failed (${res.status})`);  // res.ok = status 200–299
}

// Load a strip. Returns null if there's no strip with that id.
async function cloudGet(id) {
  const res = await fetch(cloudUrl(`strips/${id}`));  // GET = "give me this" (the default)
  if (res.status === 404) return null;                // 404 = not found
  if (!res.ok) throw new Error(`load failed (${res.status})`);
  const doc = await res.json();                       // read the reply as JSON → an object
  return fromFields(doc.fields || {});
}

// Add the finisher's half to an existing strip. The other fields are left alone.
async function cloudAddFinisher(id, half) {
  const query = "updateMask.fieldPaths=finisher&currentDocument.exists=true";
  const res = await fetch(cloudUrl(`strips/${id}`, query), {
    method: "PATCH",                                   // PATCH = "change part of something"
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fields: { finisher: toValue(half) } }),
  });
  if (!res.ok) throw new Error(`upload failed (${res.status})`);
}

// Firestore wants every value labelled with its type, e.g. "hi" → { stringValue: "hi" }.
// These 4 small functions convert between normal JavaScript objects and that format.
function toValue(v) {
  if (typeof v === "string") return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toValue) } };
  if (v && typeof v === "object") return { mapValue: { fields: toFields(v) } };
  return { nullValue: null };
}
function toFields(obj) {
  const fields = {};
  for (const [key, v] of Object.entries(obj)) fields[key] = toValue(v);
  return fields;
}
function fromValue(v) {
  if ("stringValue" in v) return v.stringValue;
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(fromValue);
  if ("mapValue" in v) return fromFields(v.mapValue.fields || {});
  return null;
}
function fromFields(fields) {
  const obj = {};
  for (const [key, v] of Object.entries(fields)) obj[key] = fromValue(v);
  return obj;
}

// Your half, packed for the cloud: each photo becomes a JPEG "data URL" (an image written as text).
function packMyHalf() {
  return {
    date: today(),
    photos: state.shots.map((c) => c.toDataURL("image/jpeg", 0.8)),
  };
}

// A half from the cloud → something we can draw. Data from the internet is checked first.
async function unpackHalf(h) {
  if (!h || !Array.isArray(h.photos) || h.photos.length !== 4) return null;
  if (!h.photos.every((p) => typeof p === "string" && p.startsWith("data:image/jpeg;base64,"))) return null;
  const imgs = await Promise.all(h.photos.map(loadImage));   // load all 4 at the same time
  return { date: String(h.date || "").slice(0, 20), photos: h.photos, imgs };
}

// The big button: "Send your half" (when starting) or "Complete the strip" (when finishing).
async function send() {
  if (!cloudReady()) {
    return say(outMsg, "Link sharing isn't switched on yet. You can still Download.");
  }
  setBusy(true);
  say(outMsg, "Uploading…");
  try {
    if (state.view === "start") {
      const id = randomId();
      const half = packMyHalf();
      state.quote = quoteInput.value.trim();
      await cloudCreate(id, { version: "3", theme: state.theme, quote: state.quote, font: state.font, starter: half });
      rememberMine(id);                                 // so this browser knows you started it
      state.id = id;
      state.starter = { ...half, imgs: state.shots.slice() }; // "..." copies all the fields of half
      setLinkInAddressBar(id);
      setView("waiting");                               // this view shows the link to send them
    } else {
      // Finishing: just save your half. Nothing to send back — they open the link they already have.
      const half = packMyHalf();
      await cloudAddFinisher(state.id, half);
      state.finisher = { ...half, imgs: state.shots.slice() };
      setView("done");
    }
    say(outMsg, "");
  } catch (err) {
    say(outMsg, `Couldn't upload (${err.message}). Check your internet and try again.`);
  }
  setBusy(false);
}

// Opening the page with ?s=SOMEID in the address → load that strip.
async function openFromLink() {
  const id = new URLSearchParams(location.search).get("s");  // read "?s=..." from the address
  if (!id) return;                                          // no link → normal new strip
  if (!/^[A-Za-z0-9]{8,40}$/.test(id)) return showError("That link looks broken. Ask them to send it again.");
  if (!cloudReady()) return showError("Link sharing isn't switched on for this site yet.");
  state.id = id;
  setView("loading");
  try {
    const data = await cloudGet(id);
    if (!data) return showError("This strip doesn't exist. The link may be cut off. Ask them to send it again.");
    state.theme = Object.hasOwn(THEMES, data.theme) ? data.theme : "film";
    state.font = Object.hasOwn(FONTS, data.font) ? data.font : "hand";
    state.quote = String(data.quote || "").slice(0, 60);
    state.starter = await unpackHalf(data.starter);
    state.finisher = await unpackHalf(data.finisher);
    if (!state.starter) return showError("This strip couldn't be read.");
    resetShots();
    if (state.finisher) setView("done");             // both halves in → show the finished strip
    else if (isMine(id)) setView("waiting");          // you started it → wait for them
    else setView("finish");                           // someone else's → your turn!
  } catch (err) {
    showError("Couldn't load this strip. Check your internet and refresh the page.");
  }
}


// ---------------------------------------------------------------------
// 9. VIEWS AND SHARING
// ---------------------------------------------------------------------

// Switch screens: show/hide the right parts of the page, set the message, redraw.
function setView(view) {
  state.view = view;
  const shooting = view === "start" || view === "finish";
  cabin.hidden = !shooting;                     // camera + controls only while shooting
  booth.classList.toggle("solo", !shooting);    // CSS centres the strip when it's alone
  themeGroup.hidden = view !== "start";         // whoever STARTS picks the colour...
  sendBtn.hidden = !shooting;
  refreshBtn.hidden = view !== "waiting";
  newBtn.hidden = view === "start" || view === "loading";
  sharePanel.hidden = view !== "waiting";       // only the person who STARTED gets a link to send
  if (view === "waiting") showShare("Your turn ♥ Open this to finish our Soupz Photobooth strip:");

  const messages = {
    start: "",
    finish: "This strip is waiting for you ♥ Copy the pose in each row on the left, then tap “Complete the strip”.",
    waiting: "Your half is saved. Send the link. When they finish, open the same link to see the whole strip.",
    done: "The strip is complete ♥ You both see it at this link. Download it to keep it.",
    loading: "Opening the strip…",
  };
  if (view !== "error") statusText.textContent = messages[view];
  statusEl.hidden = view === "start";
  update();
}

function showError(text) {
  statusText.textContent = text;
  setView("error");
}

// Show the link box with Share / Copy buttons.
function showShare(text) {
  state.shareText = text;
  linkBox.value = linkFor(state.id);
  sharePanel.hidden = false;
  shareBtn.hidden = !navigator.share;           // some computers can't share; Copy still works
}

// The full link for a strip id.
function linkFor(id) {
  return `${location.origin}${location.pathname}?s=${id}`;
}

// Put ?s=id in the address bar without reloading, so refreshing the page reopens this strip.
function setLinkInAddressBar(id) {
  history.replaceState(null, "", id ? `?s=${id}` : location.pathname);
}

// Back to a fresh strip.
function startNew() {
  if (state.busy) return;
  setLinkInAddressBar(null);
  state.id = null;
  state.starter = state.finisher = null;
  state.quote = "";
  quoteInput.value = "";
  state.theme = Object.hasOwn(THEMES, recall("theme")) ? recall("theme") : "film";
  buildChips($("themeChips"), THEMES, state.theme, pickTheme);
  resetShots();
  setView("start");
}

// Remember which strips YOU started (in this browser), so opening your own link shows "waiting".
function rememberMine(id) {
  const mine = (recall("mine") || "").split(",").filter(Boolean);
  mine.push(id);
  remember("mine", mine.slice(-50).join(","));  // keep the last 50
}
function isMine(id) {
  return (recall("mine") || "").split(",").includes(id);
}

// A random id like "Kp3xQm8vRt2wZa" — long enough that nobody can guess it.
function randomId() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(14));   // 14 truly random numbers
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}


// ---------------------------------------------------------------------
// 10. DOWNLOADING
// ---------------------------------------------------------------------

// Turn the canvas into a JPEG file (as a Promise, so we can "await" it).
function stripToBlob() {
  return new Promise((resolve) => strip.toBlob(resolve, "image/jpeg", 0.92));
}

async function saveStrip() {
  const blob = state.blob || (await stripToBlob());
  const file = new File([blob], fileName(), { type: "image/jpeg" });

  // Phones: the share sheet has "Save Image", which puts it straight into your photos.
  const isPhone = matchMedia("(pointer: coarse)").matches;
  if (isPhone && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (err) {
      if (err.name === "AbortError") return;           // they closed the share sheet
    }
  }

  // Inside Claude's preview window, downloads go through Claude's helper.
  if (claudeDownloads) {
    try {
      await claudeDownloads.save({ filename: file.name, data: blob });
      say(outMsg, "Saved.");
    } catch {
      say(outMsg, "Download cancelled.");
    }
    return;
  }

  // Everywhere else: a normal download — make an invisible link and "click" it.
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);                  // a temporary address for the file
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000); // free the memory afterwards
  say(outMsg, "Downloaded.");
}

function fileName() {
  return state.view === "done" ? `soupz-strip-${stamp()}.jpg` : `soupz-half-${stamp()}.jpg`;
}


// ---------------------------------------------------------------------
// 11. SMALL HELPERS
// ---------------------------------------------------------------------

// Redraw + refresh every button and label. Call this after any change.
function update() {
  render();
  const shooting = state.view === "start" || state.view === "finish";
  const full = nextEmpty() === -1;
  const canSave = (shooting && full) || state.view === "waiting" || state.view === "done";

  step2.hidden = !(state.view === "start" && full);   // the text step appears after the 4 photos
  sendBtn.disabled = !(shooting && full) || state.busy;
  sendBtn.textContent = state.view === "finish" ? "Complete the strip" : "Send your half";
  saveBtn.disabled = !canSave || state.busy;

  const next = nextEmpty();
  if (state.stream) {
    shootBtn.textContent = full ? "Shoot all 4 again" : next === 0 ? "Start the booth" : "Shoot the rest";
  } else {
    shootBtn.textContent = full ? "Start over" : `Add photo ${next + 1} of 4`;
  }
  if (!state.busy) showHint(next);

  // Prepare the JPEG in the background, so Download is instant when pressed.
  state.blob = null;
  if (canSave) stripToBlob().then((b) => { state.blob = b; });
}

// When all 4 photos are in: the strip "prints", and (when starting) the text step opens.
function celebrate() {
  restartAnimation(printEl, "printed");
  if (state.view === "start") {
    step2.scrollIntoView({ behavior: "smooth", block: "center" });
    say(outMsg, "Last step: add text at the top if you like, then tap “Send your half”.");
  } else {
    strip.scrollIntoView({ behavior: "smooth", block: "nearest" });
    say(outMsg, "All 4 done! Tap “Complete the strip”.");
  }
}

// Clear your 4 photos and pick 4 new pose ideas.
function resetShots() {
  state.raw = [null, null, null, null];
  state.shots = [null, null, null, null];
  state.poses = shuffle(POSES).slice(0, 4);
}

// Index of the first empty frame, or -1 if all 4 are done.
function nextEmpty() {
  return state.shots.findIndex((s) => !s);
}

// Lock/unlock buttons while the countdown or an upload runs.
function setBusy(b) {
  state.busy = b;
  shootBtn.disabled = b;
  update();
}

// Build a row of chip buttons (filters, themes or fonts) from a settings object.
function buildChips(box, options, current, onPick) {
  box.innerHTML = "";                                  // remove old buttons
  for (const [key, opt] of Object.entries(options)) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.textContent = opt.name;                          // textContent = plain text, never code (safe)
    if (opt.paper) {                                   // themes get a little colour swatch
      const dot = document.createElement("span");
      dot.className = "dot";
      dot.style.background = opt.swatch || opt.paper;
      b.prepend(dot);
    }
    if (opt.family) {                                  // fonts show their name in that font
      b.style.fontFamily = `"${opt.family}", sans-serif`;
      b.style.fontStyle = opt.style;
      b.style.fontWeight = opt.weight;
    }
    b.setAttribute("aria-pressed", String(key === current));
    b.addEventListener("click", () => {
      onPick(key);
      buildChips(box, options, key, onPick);           // rebuild to move the highlight
    });
    box.append(b);
  }
}

function pickTheme(key) {
  state.theme = key;
  remember("theme", key);
  update();
}

// Load an image from a URL (a file's temporary URL, or a data URL), and wait until it's ready.
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

// A short beep using the Web Audio API (no sound files needed).
function beep(freq, secs = 0.09) {
  if (!audio) return;
  const osc = audio.createOscillator();     // makes a tone
  const vol = audio.createGain();           // controls the volume
  osc.frequency.value = freq;               // pitch in Hz
  vol.gain.setValueAtTime(0.08, audio.currentTime);
  vol.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + secs); // fade out
  osc.connect(vol).connect(audio.destination);                            // tone → volume → speakers
  osc.start();
  osc.stop(audio.currentTime + secs);
}

// Browsers only allow sound after the user clicks something, so we create it on a click.
function unlockAudio() {
  if (audio) return;
  try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { audio = null; }
}

// Re-run a CSS animation: remove the class, force the browser to notice, add it back.
function restartAnimation(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

// Wait for some milliseconds. Use with await: `await sleep(1000)`.
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Return a shuffled copy of a list (Fisher–Yates shuffle).
function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];             // swap two items
  }
  return a;
}

// Today's date like "07 Dec 2026".
function today() {
  return new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

// Today's date like "20261207" for file names.
function stamp() {
  const d = new Date();
  const two = (x) => String(x).padStart(2, "0");
  return `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}`;
}

// Put text in a message line.
function say(el, text) {
  el.textContent = text;
}

// Remember small settings (strip colour, strips you started) in this browser. try/catch because
// some browsers block storage — the app must still work then.
function remember(key, value) {
  try { localStorage.setItem("booth-" + key, value); } catch { /* ignore */ }
}
function recall(key) {
  try { return localStorage.getItem("booth-" + key); } catch { return null; }
}


// ---------------------------------------------------------------------
// 12. WIRING + START-UP
// ---------------------------------------------------------------------
// addEventListener("click", fn) = "when this is clicked, run fn".

camBtn.addEventListener("click", startCamera);
shootBtn.addEventListener("click", runBooth);
sendBtn.addEventListener("click", send);
saveBtn.addEventListener("click", saveStrip);
shotInput.addEventListener("change", onPhotoPicked);
refreshBtn.addEventListener("click", openFromLink);
newBtn.addEventListener("click", startNew);
quoteInput.addEventListener("input", update);       // typing the text redraws the strip live

// Share the link with the phone's share sheet (Telegram, WhatsApp…).
shareBtn.addEventListener("click", () => {
  navigator.share({ title: "Soupz Photobooth", text: state.shareText, url: linkBox.value }).catch(() => {});
});

// Copy the link. If the browser blocks copying, select the text so Ctrl+C works.
copyBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(linkBox.value);
    say(outMsg, "Link copied. Paste it to them on Telegram or WhatsApp.");
  } catch {
    linkBox.select();
    say(outMsg, "Press Ctrl+C to copy the link.");
  }
});

// Tap a frame on the strip to retake it.
strip.addEventListener("click", (e) => {
  if (state.view !== "start" && state.view !== "finish") return;
  const box = strip.getBoundingClientRect();           // where the canvas is on screen, and its size
  const x = (e.clientX - box.left) * (W / box.width);  // convert screen position → canvas pixels
  const y = (e.clientY - box.top) * (H / box.height);
  const cx = colX(myCol());
  for (let i = 0; i < 4; i++) {
    const inside = x >= cx && x <= cx + FRAME_W && y >= rowY(i) && y <= rowY(i) + FRAME_H;
    if (inside) return retake(i);
  }
});

// Filter chips: changing the filter re-applies it to photos you've already taken.
buildChips($("filterChips"), FILTERS, state.filter, (key) => {
  state.filter = key;
  state.shots = state.raw.map((r) => (r ? filtered(r) : null));
  update();
});

// Theme chips (only shown when starting a strip).
if (Object.hasOwn(THEMES, recall("theme"))) state.theme = recall("theme");
buildChips($("themeChips"), THEMES, state.theme, pickTheme);

// Font chips for the text at the top (shown in step 2).
buildChips($("fontChips"), FONTS, state.font, (key) => {
  state.font = key;
  update();
});

// Pick the first 4 poses, show the start screen...
resetShots();
setView("start");
// ...then, if the address has ?s=..., open that strip.
openFromLink();

// Canvas text needs the web fonts loaded first, so redraw once they arrive.
// allSettled = wait for all of them, even if one fails (e.g. Glitten not added yet).
Promise.allSettled([
  document.fonts.load("600 58px Caveat"),
  document.fonts.load("600 150px Outfit"),
  document.fonts.load("600 28px Glitten"),
  document.fonts.load('700 28px "Playfair Display"'),
  ...Object.values(FONTS).map((f) => document.fonts.load(fontCss(f, 40))),
]).then(update);

// Inside Claude's preview the live camera and the cloud are blocked, but saving works.
// On your own website, window.claude doesn't exist and this whole block is skipped.
if (window.claude && typeof window.claude.use === "function") {
  cameraUnavailable("The live camera is blocked inside this preview. It works on your real site.");
  window.claude.use("downloads").then((d) => { claudeDownloads = d; }).catch(() => {});
}
