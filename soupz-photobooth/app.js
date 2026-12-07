// =====================================================================
//  Soupz Photobooth — app.js
//  Read top to bottom:
//   1. settings (sizes, colours, filters, poses)
//   2. grabbing the HTML elements
//   3. the app's "state" (everything it remembers)
//   4. drawing the strip on the <canvas>
//   5. the camera + the countdown booth
//   6. photos from files (fallback when there's no live camera)
//   7. loading a half-strip someone sent you
//   8. saving / sending the strip
//   9. small helpers
//  10. wiring buttons to functions, then starting up
// =====================================================================
"use strict"; // strict mode: the browser reports more mistakes instead of silently ignoring them


// ---------------------------------------------------------------------
// 1. SETTINGS
// ---------------------------------------------------------------------

// The strip is 1200 x 1800 pixels = a 4x6 inch print at 300 dots per inch (real photobooth size).
const W = 1200;
const H = 1800;
const MARGIN = 60;      // empty border around the photos
const GUTTER = 40;      // gap between the left column and the right column
const FRAME_W = 520;    // width of one photo:  (1200 - 60 - 60 - 40) / 2 = 520
const FRAME_H = 350;    // height of one photo (about 3:2, like a normal camera photo)
const GAP_Y = 28;       // gap between photos going down
const FOOTER_Y = 1630;  // the line the names are written on
const BRAND_Y = 1748;   // the middle of the little "Soupz Photobooth" mark at the very bottom
const MID = W / 2;      // x = 600: the line that splits "your half" from "their half"

// Strip colours. "paper" is the background; the app also READS this colour back
// from a received photo to know which theme was used (see detectTheme).
const THEMES = {
  film:  { name: "Film",      paper: "#141414", slot: "#262626", ink: "#f4f1ea", faint: "#5a5a5a", heart: "#ff4f8b" },
  pink:  { name: "Bubblegum", paper: "#f7c5d5", slot: "#efb0c5", ink: "#5b1532", faint: "#c77d98", heart: "#c2185b" },
  sky:   { name: "Sky",       paper: "#bfdcf3", slot: "#a8cbea", ink: "#11314f", faint: "#6f9cc4", heart: "#ff4f8b" },
  paper: { name: "Paper",     paper: "#ffffff", slot: "#ededed", ink: "#1a1a1a", faint: "#b9b9b9", heart: "#e0245e" },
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
const camOff = $("camOff"), camBtn = $("camBtn"), camMsg = $("camMsg");
const ghost = $("ghost"), poseEl = $("pose"), countEl = $("count"), flashEl = $("flash");
const nameInput = $("nameInput"), shootBtn = $("shootBtn");
const themeGroup = $("themeGroup"), loadPanel = $("loadPanel"), loadBtn = $("loadBtn"), loadMsg = $("loadMsg");
const sendBtn = $("sendBtn"), saveBtn = $("saveBtn"), outMsg = $("outMsg"), printEl = $("print");
const shotInput = $("shotInput"), stripInput = $("stripInput");


// ---------------------------------------------------------------------
// 3. STATE — everything the app needs to remember, kept in one object
// ---------------------------------------------------------------------
const state = {
  mode: "start",          // "start" = you shoot the LEFT column, "finish" = you shoot the RIGHT column
  theme: "film",          // key into THEMES
  filter: "colour",       // key into FILTERS
  raw: [null, null, null, null],    // your 4 photos WITHOUT a filter (null = not taken yet)
  shots: [null, null, null, null],  // the same 4 photos WITH the filter applied (these get drawn)
  poses: [],              // the 4 pose prompts for this strip
  base: null,             // finish mode: the half-strip you received, as a 1200x1800 canvas
  theirShots: [],         // finish mode: their 4 photos cut out of it, to show "copy this pose"
  stream: null,           // the live camera, once it's on
  busy: false,            // true during a countdown, so buttons can't be double-pressed
  blob: null,             // the finished strip as a JPEG file, ready to send
  pickingFor: 0,          // which frame the file picker is filling
};

// The logo, loaded once so we can stamp it on every strip.
// When it finishes loading, redraw the strip so the logo appears.
const logo = new Image();
logo.onload = () => update();
logo.src = "logo.webp";

let audio = null;            // for the beep sounds (created on first click — browsers require that)
let claudeDownloads = null;  // only used when this page runs inside Claude's preview window


// ---------------------------------------------------------------------
// 4. DRAWING THE STRIP
// ---------------------------------------------------------------------

// x position of a column: 0 = left column (the starter), 1 = right column (the finisher)
function colX(col) {
  return MARGIN + col * (FRAME_W + GUTTER);
}

// y position of a row: 0 = top photo ... 3 = bottom photo
function rowY(row) {
  return MARGIN + row * (FRAME_H + GAP_Y);
}

// Which column is "mine" right now?
function myCol() {
  return state.mode === "start" ? 0 : 1;
}

// Redraw the WHOLE strip from scratch. We call this every time anything changes.
function render() {
  const t = THEMES[state.theme];
  const me = myCol();

  // 1) Fill the whole canvas with the paper colour.
  ctx.fillStyle = t.paper;
  ctx.fillRect(0, 0, W, H);

  // 2) Finish mode: lay the half-strip we received down first,
  //    then paint fresh paper over its right half (where our photos go).
  if (state.mode === "finish" && state.base) {
    ctx.drawImage(state.base, 0, 0, W, H);
    ctx.fillStyle = t.paper;
    ctx.fillRect(MID, 0, W - MID, H);
  }

  // 3) Our 4 frames: the photo if it's taken, a numbered empty box if not.
  for (let i = 0; i < 4; i++) {
    if (state.shots[i]) ctx.drawImage(state.shots[i], colX(me), rowY(i));
    else drawSlot(colX(me), rowY(i), String(i + 1), t);
  }

  // 4) The OTHER column.
  if (state.mode === "start") {
    // Leave 4 empty "?" boxes for them, plus "your turn" where their name will go.
    for (let i = 0; i < 4; i++) drawSlot(colX(1), rowY(i), "?", t);
    drawName(1, "your turn", "", t, true);
  } else if (!state.base) {
    // Finish mode, but nothing loaded yet: show their side as empty too.
    for (let i = 0; i < 4; i++) drawSlot(colX(0), rowY(i), "?", t);
  }

  // 5) Our name and today's date under our column.
  drawName(me, nameInput.value.trim(), today(), t, false);

  // 6) A little heart in the middle, between the two names.
  drawHeart(MID, FOOTER_Y - 24, 1.1, t.heart);

  // 7) The booth's brand at the bottom, like a real photobooth print.
  drawBrand(t);
}

// Small logo + "Soupz Photobooth", centred at the bottom of the strip.
function drawBrand(t) {
  const size = 58;                                  // logo size in canvas pixels
  const text = "Soupz Photobooth";
  ctx.font = "600 24px Outfit, sans-serif";
  const textW = ctx.measureText(text).width;        // how wide the text will be
  const total = size + 10 + textW;                  // logo + gap + text
  const left = MID - total / 2;                     // start here so the whole thing is centred
  // Lay fresh paper down first. In finish mode the received half-strip already has the left
  // part of this mark on it, and drawing see-through text twice would make it look darker.
  ctx.fillStyle = t.paper;
  ctx.fillRect(MID - 200, BRAND_Y - 40, 400, 80);
  // Only draw the logo once it has loaded (naturalWidth is 0 until then).
  if (logo.complete && logo.naturalWidth) {
    ctx.drawImage(logo, left, BRAND_Y - size / 2, size, size);
  }
  ctx.fillStyle = t.ink;
  ctx.globalAlpha = 0.75;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, left + size + 10, BRAND_Y + 2);
  ctx.globalAlpha = 1;
}

// An empty photo box with a big faint label in the middle.
function drawSlot(x, y, label, t) {
  ctx.fillStyle = t.slot;
  ctx.fillRect(x, y, FRAME_W, FRAME_H);
  ctx.fillStyle = t.faint;
  ctx.font = "600 140px Outfit, sans-serif";
  ctx.textAlign = "center";        // x is the CENTRE of the text
  ctx.textBaseline = "middle";     // y is the MIDDLE of the text
  ctx.fillText(label, x + FRAME_W / 2, y + FRAME_H / 2 + 6);
}

// A name in handwriting, with the date underneath, centred under a column.
function drawName(col, text, date, t, faint) {
  const cx = colX(col) + FRAME_W / 2;            // centre of that column
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";               // y = the line letters "sit" on
  ctx.fillStyle = faint ? t.faint : t.ink;
  ctx.font = "600 84px Caveat, cursive";
  if (text) ctx.fillText(text, cx, FOOTER_Y, FRAME_W - 60); // last number = max width; long names get squeezed
  if (date) {
    ctx.font = "400 28px Outfit, sans-serif";
    ctx.globalAlpha = 0.7;                       // 70% see-through for a softer look
    ctx.fillText(date, cx, FOOTER_Y + 54);
    ctx.globalAlpha = 1;                         // always reset, or everything after is see-through too
  }
}

// Draw a heart with two curves. Designed around (0,0), then moved/scaled into place.
function drawHeart(cx, cy, size, colour) {
  ctx.save();                    // remember the pen settings
  ctx.translate(cx, cy);         // move (0,0) to the heart's centre
  ctx.scale(size, size);         // make it bigger/smaller
  ctx.beginPath();
  ctx.moveTo(0, 24);                                // bottom tip
  ctx.bezierCurveTo(-34, 2, -24, -26, 0, -10);      // left bump, ending at the top dip
  ctx.bezierCurveTo(24, -26, 34, 2, 0, 24);         // right bump, back to the tip
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.restore();                 // put the pen settings back
}


// ---------------------------------------------------------------------
// 5. CAMERA + COUNTDOWN BOOTH
// ---------------------------------------------------------------------

// Ask for the camera and show it in the <video>.
async function startCamera() {
  unlockAudio();
  // Some browsers (or very old ones) don't have a camera API at all.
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
    // err.name tells us WHY it failed.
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

// The main booth: 3-2-1 countdown + flash for every empty frame, one after another.
async function runBooth() {
  unlockAudio();
  if (state.busy) return;                                        // already running
  if (state.mode === "finish" && !state.base) {
    return say(loadMsg, "Load the half-strip you were sent first.");
  }

  // If every frame is full, start over.
  if (nextEmpty() === -1) resetShots();

  // No live camera → open the file picker for the next empty frame instead.
  if (!state.stream) return pickPhotoFor(nextEmpty());

  // Make a list of the frames still empty, e.g. [0, 1, 2, 3] or [2, 3].
  const todo = [0, 1, 2, 3].filter((i) => !state.shots[i]);

  // On phones the button is below the camera, so scroll the camera into view first.
  $("viewfinder").scrollIntoView({ behavior: "smooth", block: "center" });
  setBusy(true);
  for (const i of todo) {
    await shootFrame(i);   // wait for this photo to finish before starting the next
    await sleep(800);      // a short breather between photos
  }
  setBusy(false);
  update();
  if (nextEmpty() === -1) celebrate();
}

// Take ONE photo for frame i (used by the booth and by "tap to retake").
async function shootFrame(i) {
  showHint(i);
  for (let n = 3; n >= 1; n--) {        // 3, 2, 1
    showCount(n);
    beep(660);
    await sleep(1000);                  // wait 1 second
  }
  showCount("");
  beep(1320, 0.2);                      // higher "click" sound
  restartAnimation(flashEl, "go");      // white flash
  state.raw[i] = captureFrame(video, video.videoWidth, video.videoHeight, true);
  state.shots[i] = filtered(state.raw[i]);
  render();
}

// Retake a single frame when you tap it on the strip.
async function retake(i) {
  if (state.busy) return;
  if (state.mode === "finish" && !state.base) return say(loadMsg, "Load the half-strip first.");
  if (!state.stream) return pickPhotoFor(i);
  unlockAudio();
  setBusy(true);
  await shootFrame(i);
  setBusy(false);
  update();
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

// Show what to do for frame i: a pose idea, or (finish mode) their photo to copy.
function showHint(i) {
  if (i < 0) {                                         // -1 = nothing left to shoot
    poseEl.hidden = true;
    ghost.hidden = true;
    return;
  }
  if (state.mode === "finish") {
    if (!state.base) { poseEl.hidden = true; ghost.hidden = true; return; }
    ghost.src = state.theirShots[i];
    ghost.hidden = false;
    poseEl.textContent = `Frame ${i + 1} · copy their pose`;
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
// 6. PHOTOS FROM FILES (no live camera)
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
    const img = await loadImage(file);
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
// 7. LOADING A HALF-STRIP SOMEONE SENT YOU
// ---------------------------------------------------------------------
// The trick: the half-strip PHOTO itself carries their 4 pictures. Because we know
// exactly where every frame sits (colX/rowY), we can cut them back out.

async function loadHalfStrip(file) {
  try {
    const img = await loadImage(file);
    // Check the shape. A real strip is 2:3. Screenshots and random photos won't match.
    const ratio = img.naturalWidth / img.naturalHeight;
    if (Math.abs(ratio - W / H) > 0.03) throw new Error("wrong shape");

    // Redraw it at exactly 1200x1800 so our frame positions line up,
    // even if Telegram/WhatsApp shrank the photo when sending.
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0, W, H);

    state.theme = detectTheme(g);                      // read the paper colour → which theme
    state.base = c;
    state.theirShots = [0, 1, 2, 3].map((i) => cropToDataURL(c, colX(0), rowY(i)));
    resetShots();
    say(loadMsg, `Loaded! Strip colour: ${THEMES[state.theme].name}. Now copy their poses on the right.`);
    update();
  } catch {
    say(loadMsg, "That doesn't look like a half-strip from this booth. Use the original photo, not a screenshot.");
  }
}

// Average the colour of a small patch in the top-left corner (always plain paper),
// then find the theme whose paper colour is closest.
function detectTheme(g) {
  const px = g.getImageData(8, 8, 24, 24).data;
  let r = 0, gr = 0, b = 0;
  const n = px.length / 4;                             // number of pixels in the patch
  for (let i = 0; i < px.length; i += 4) {
    r += px[i]; gr += px[i + 1]; b += px[i + 2];
  }
  r /= n; gr /= n; b /= n;                             // averages

  let best = "paper";
  let bestDist = Infinity;
  for (const [key, t] of Object.entries(THEMES)) {     // loop over every theme
    const [tr, tg, tb] = hexToRgb(t.paper);
    const dist = (r - tr) ** 2 + (gr - tg) ** 2 + (b - tb) ** 2; // "distance" between two colours
    if (dist < bestDist) { bestDist = dist; best = key; }
  }
  return best;
}

// Cut one frame out of a canvas and turn it into an image URL we can put in an <img>.
function cropToDataURL(src, x, y) {
  const c = document.createElement("canvas");
  c.width = FRAME_W;
  c.height = FRAME_H;
  c.getContext("2d").drawImage(src, x, y, FRAME_W, FRAME_H, 0, 0, FRAME_W, FRAME_H);
  return c.toDataURL("image/jpeg", 0.8);
}


// ---------------------------------------------------------------------
// 8. SAVING / SENDING
// ---------------------------------------------------------------------

// Turn the canvas into a JPEG file (as a Promise, so we can "await" it).
function stripToBlob() {
  return new Promise((resolve) => strip.toBlob(resolve, "image/jpeg", 0.92));
}

// tryShare = true  → on phones, open the share sheet (Telegram, WhatsApp...)
// tryShare = false → just download it
async function saveStrip(tryShare) {
  const blob = state.blob || (await stripToBlob());
  const file = new File([blob], fileName(), { type: "image/jpeg" });

  // Option 1: the phone's share sheet. canShare checks the browser can share files.
  if (tryShare && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: shareText() });
      return say(outMsg, state.mode === "start" ? "Sent! Now wait for their half ♥" : "Sent ♥");
    } catch (err) {
      if (err.name === "AbortError") return;           // they closed the share sheet
      // any other error: fall through to a normal download
    }
  }

  // Option 2: inside Claude's preview window, downloads go through Claude's helper.
  if (claudeDownloads) {
    try {
      await claudeDownloads.save({ filename: file.name, data: blob });
      say(outMsg, "Saved. Send that photo to them on Telegram or WhatsApp.");
    } catch {
      say(outMsg, "Download cancelled.");
    }
    return;
  }

  // Option 3: a normal download — make an invisible link and "click" it.
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);                  // a temporary address for the file
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000); // free the memory afterwards
  say(outMsg, tryShare
    ? "Downloaded. Send that photo to them on Telegram or WhatsApp (as a file keeps it sharpest)."
    : "Downloaded.");
}

function fileName() {
  return state.mode === "start" ? `soupz-half-${stamp()}.jpg` : `soupz-strip-${stamp()}.jpg`;
}

function shareText() {
  const page = location.origin + location.pathname;
  return state.mode === "start"
    ? `Your turn on Soupz Photobooth ♥ Open ${page}, tap “Finish a strip” and choose this photo.`
    : "Our Soupz Photobooth strip is done ♥";
}


// ---------------------------------------------------------------------
// 9. SMALL HELPERS
// ---------------------------------------------------------------------

// Redraw + refresh every button and label. Call this after any change.
function update() {
  render();
  const done = nextEmpty() === -1;
  sendBtn.disabled = !done || state.busy;
  saveBtn.disabled = !done || state.busy;
  sendBtn.textContent = state.mode === "start" ? "Send your half" : "Send it back";

  // The shoot button's label depends on the situation.
  const next = nextEmpty();
  if (state.stream) {
    shootBtn.textContent = done ? "Shoot all 4 again" : next === 0 ? "Start the booth" : "Shoot the rest";
  } else {
    shootBtn.textContent = done ? "Start over" : `Add photo ${next + 1} of 4`;
  }

  if (!state.busy) showHint(next);

  // Prepare the JPEG in the background, so "Send" is instant when pressed.
  state.blob = null;
  if (done) stripToBlob().then((b) => { state.blob = b; });
}

// The strip "prints" out of the slot when all 4 photos are in.
function celebrate() {
  restartAnimation(printEl, "printed");
  strip.scrollIntoView({ behavior: "smooth", block: "nearest" }); // on phones, show the strip

  say(outMsg, state.mode === "start"
    ? "Your half is ready. Send it over!"
    : "Strip complete ♥ Send it back so you both have it.");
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

// Switch between "Start a strip" and "Finish a strip".
function setMode(mode) {
  if (state.busy) return;
  state.mode = mode;
  state.base = null;
  state.theirShots = [];
  if (mode === "start") state.theme = recall("theme") in THEMES ? recall("theme") : "film";
  resetShots();
  // Highlight the right tab.
  document.querySelectorAll(".mode").forEach((b) => {
    const on = b.dataset.mode === mode;
    b.classList.toggle("on", on);
    b.setAttribute("aria-selected", String(on));
  });
  loadPanel.hidden = mode !== "finish";
  themeGroup.hidden = mode !== "start";   // whoever STARTS the strip picks its colour
  say(outMsg, "");
  say(loadMsg, "");
  update();
}

// Lock/unlock buttons while the countdown runs.
function setBusy(b) {
  state.busy = b;
  shootBtn.disabled = b;
  document.querySelectorAll(".mode").forEach((m) => { m.disabled = b; });
  update();
}

// Build a row of chip buttons (filters or themes) from a settings object.
function buildChips(box, options, current, onPick) {
  box.innerHTML = "";                                  // remove old buttons
  for (const [key, opt] of Object.entries(options)) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.textContent = opt.name;                          // textContent = plain text, never code (safe)
    if (opt.paper) {                                   // themes get a little colour dot
      const dot = document.createElement("span");
      dot.className = "dot";
      dot.style.background = opt.paper;
      b.prepend(dot);
    }
    b.setAttribute("aria-pressed", String(key === current));
    b.addEventListener("click", () => {
      onPick(key);
      buildChips(box, options, key, onPick);           // rebuild to move the highlight
    });
    box.append(b);
  }
}

// Load a File into an <img>, and wait until it's ready.
function loadImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

// "#f7c5d5" → [247, 197, 213]. Hex is base 16; >> and & pull out each 8-bit colour.
function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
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

// Remember small settings (your name, strip colour) in this browser. try/catch because
// some browsers block storage — the app must still work then.
function remember(key, value) {
  try { localStorage.setItem("booth-" + key, value); } catch { /* ignore */ }
}
function recall(key) {
  try { return localStorage.getItem("booth-" + key); } catch { return null; }
}


// ---------------------------------------------------------------------
// 10. WIRING + START-UP
// ---------------------------------------------------------------------
// addEventListener("click", fn) = "when this is clicked, run fn".

camBtn.addEventListener("click", startCamera);
shootBtn.addEventListener("click", runBooth);
sendBtn.addEventListener("click", () => saveStrip(true));
saveBtn.addEventListener("click", () => saveStrip(false));
shotInput.addEventListener("change", onPhotoPicked);
loadBtn.addEventListener("click", () => { stripInput.value = ""; stripInput.click(); });
stripInput.addEventListener("change", () => { if (stripInput.files[0]) loadHalfStrip(stripInput.files[0]); });

// Mode tabs
document.querySelectorAll(".mode").forEach((b) => {
  b.addEventListener("click", () => setMode(b.dataset.mode));
});

// Typing your name redraws the strip live and remembers it for next time.
nameInput.addEventListener("input", () => {
  remember("name", nameInput.value);
  update();
});

// Tap a frame on the strip to retake it.
strip.addEventListener("click", (e) => {
  const box = strip.getBoundingClientRect();           // where the canvas is on screen, and its size
  const x = (e.clientX - box.left) * (W / box.width);  // convert screen position → canvas pixels
  const y = (e.clientY - box.top) * (H / box.height);
  const cx = colX(myCol());
  for (let i = 0; i < 4; i++) {
    const inside = x >= cx && x <= cx + FRAME_W && y >= rowY(i) && y <= rowY(i) + FRAME_H;
    if (inside) return retake(i);
  }
});

// Drag-and-drop a half-strip onto the strip (computers).
strip.addEventListener("dragover", (e) => { e.preventDefault(); strip.classList.add("drop"); });
strip.addEventListener("dragleave", () => strip.classList.remove("drop"));
strip.addEventListener("drop", (e) => {
  e.preventDefault();                                   // stop the browser opening the image itself
  strip.classList.remove("drop");
  const file = e.dataTransfer.files[0];
  if (!file) return;
  if (state.mode !== "finish") setMode("finish");
  loadHalfStrip(file);
});

// Filter chips: changing the filter re-applies it to photos you've already taken.
buildChips($("filterChips"), FILTERS, state.filter, (key) => {
  state.filter = key;
  state.shots = state.raw.map((r) => (r ? filtered(r) : null));
  update();
});

// Theme chips (only shown in start mode).
const savedTheme = recall("theme");
if (savedTheme in THEMES) state.theme = savedTheme;
buildChips($("themeChips"), THEMES, state.theme, (key) => {
  state.theme = key;
  remember("theme", key);
  update();
});

// Restore your name, pick the first 4 poses, draw the empty strip.
nameInput.value = recall("name") || "";
resetShots();
update();

// Canvas text needs the web fonts loaded first, so redraw once they arrive.
document.fonts.load("600 84px Caveat").then(() => document.fonts.load("600 140px Outfit")).then(update, update);

// Inside Claude's preview the live camera is blocked, but saving works through Claude's helper.
// On your own website, window.claude doesn't exist and this whole block is skipped.
if (window.claude && typeof window.claude.use === "function") {
  cameraUnavailable("The live camera is blocked inside this preview — it works once the page is on its own site.");
  window.claude.use("downloads").then((d) => { claudeDownloads = d; }).catch(() => {});
}
