# Soupz Photobooth 📸

A long-distance photobooth for two people. One person shoots the **left** strip of a 4×2 photobooth print and sends it over. The other person loads it, copies the poses in the **right** strip, and the print is done.

Built with plain **HTML, CSS and JavaScript**: no frameworks, no server, no accounts.

---

## How it works (the clever bit)

There's no database. **The photo is the message.**

1. Person A takes 4 photos. The app draws them onto a 1200×1800 canvas (a real 4×6" print at 300 DPI) in exact, known positions, and leaves the right column empty.
2. Person A sends that image on Telegram/WhatsApp.
3. Person B opens the site → **Finish a strip** → picks that image.
4. Because the app knows exactly where each frame sits, it:
   - checks the image is the right shape (2:3), so random photos and screenshots are rejected,
   - resizes it back to 1200×1800, in case the chat app shrank it,
   - **reads the paper colour** in the corner to work out which strip colour A picked,
   - cuts A's 4 photos back out to show as "copy this pose" hints,
   - paints fresh paper over the right half and draws B's photos there.

---

## Files

| File | What it does |
|---|---|
| `index.html` | The structure: buttons, camera box, the `<canvas>` for the strip |
| `style.css` | The looks: curtain background, layout, buttons, animations |
| `app.js` | Everything that happens: camera, countdown, filters, drawing, loading, saving |
| `logo.webp` | The Soupz logo (header + stamped on every strip) |
| `favicon.png`, `apple-touch-icon.png` | Browser-tab icon and phone home-screen icon |

**Reading order for `app.js`:** sections 1 → 10 top to bottom. Every function has a comment saying what it does.

---

## Run it on your computer (Windows)

The camera only works on `https://` sites or on `localhost`, so run a tiny local server:

**Option A: VS Code (easiest)**
1. Install the **Live Server** extension.
2. Open the `photobooth` folder → right-click `index.html` → **Open with Live Server**.

**Option B: Python**
```
cd path\to\photobooth
python -m http.server 8000
```
Then open http://localhost:8000 in Chrome.

---

## Put it online for free (GitHub Pages)

1. Make a GitHub account → **New repository** → name it `photobooth` → Public → Create.
2. **Add file → Upload files** → drag in every file from the folder (`index.html`, `style.css`, `app.js`, `logo.webp`, `favicon.png`, `apple-touch-icon.png`, `README.md`) → Commit.
3. Go to **Settings → Pages** → Source: *Deploy from a branch* → Branch: `main` / `(root)` → Save.
4. Wait about a minute. Your site is live at `https://YOUR-USERNAME.github.io/photobooth/`.
5. Send that link to the other person. Bookmark it on both phones (or use *Add to Home Screen*).

To update it later, upload the changed file again; the site refreshes in about a minute.

---

## Skills this project shows (put these on your portfolio)

- **HTML**: semantic structure (`header`, `main`, `section`), forms, accessibility attributes (`aria-*`, `role`)
- **CSS**: Grid and Flexbox layout, CSS variables, light/dark mode with `light-dark()`, media queries for phones, keyframe animations
- **JavaScript**: DOM manipulation, events, `async`/`await` and Promises, state in one object, array methods (`map`, `filter`, `findIndex`)
- **Canvas 2D**: drawing shapes and text, `drawImage` cropping, reading and editing raw pixels (filters)
- **Browser APIs**: Camera (`getUserMedia`), Web Share (send to Telegram), Web Audio (beeps), File API, `localStorage`
- **Shipping**: hosting on GitHub Pages, and handling failure gracefully (no camera? pick photos instead)

---

## Practice exercises (small → bigger)

1. Add a 5th strip colour: add one line to `THEMES` in `app.js`.
2. Add a new pose to `POSES`.
3. Make the countdown 5 seconds instead of 3 (look in `shootFrame`).
4. Add a **"Vintage"** filter: a new entry in `FILTERS` plus a new `else if` in `applyFilter`.
5. Add a caption line at the bottom of the strip, typed by the user.

## Level-up ideas

- **Animated GIF** of the 8 photos as a bonus download
- **Stickers or doodles** drawn on top of the finished strip
- **Live sync with Firebase**, so the other person just opens a link and your photos are already there (your first backend!)
- **Gallery** of all your past strips, saved in the browser (IndexedDB)
- **Installable app (PWA)**: an icon on your phone's home screen
