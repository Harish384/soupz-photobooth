# Soupz Photobooth 📸

A long-distance photobooth for two people. One person shoots the **left** strip of a 4×2 photobooth print and sends a link. The other person opens it, sees those 4 photos already in place, copies the poses in the **right** strip, and sends it back. Both of you can then open the same link to see and download the finished strip.

Built with plain **HTML, CSS and JavaScript**, plus **Firebase Firestore** as a tiny database.

---

## How it works

1. Person A picks a strip theme and takes 4 photos (5-second countdown each). As the last step, they can type some text for the top and pick its font.
2. **Send your half** uploads A's half to Firestore under a random id, and gives a link like `.../?s=Kp3xQm8vRt2wZa`.
3. Person B opens the link. The app reads `?s=...`, downloads that strip, and draws A's photos on the left.
4. B shoots the right half and taps **Complete the strip**, which adds B's half to the same database entry. Nothing gets sent back: A just opens the same link.
5. Anyone opening that link now sees the complete strip and can download it as a JPEG (1200×2060).

The photos travel as small JPEG "data URLs" (images written as text), about 40–80 KB each.

---

## Files

| File | What it does |
|---|---|
| `index.html` | The structure: status card, camera box, controls, the `<canvas>` for the strip, the link box |
| `style.css` | The looks: curtain background, layout, buttons, animations, the title font |
| `app.js` | Everything that happens: camera, countdown, filters, drawing, talking to Firestore, sharing |
| `firestore.rules` | The database security rules (copy of what's published in Firebase) |
| `logo.webp` | The Soupz logo (header + stamped on every strip) |
| `favicon.png`, `apple-touch-icon.png` | Browser-tab icon and phone home-screen icon |

**Reading order for `app.js`:** sections 1 → 12, top to bottom. Every function has a comment saying what it does.

---

## The database (Firebase Firestore)

- Project id: `soupz-photobooth`, database in **Singapore** (`asia-southeast1`), free **Spark** plan.
- One collection, `strips`. Each document looks like:
  ```
  strips/Kp3xQm8vRt2wZa = {
    version: "3", theme: "cat", font: "script", quote: "Same time, different places",
    starter:  { date: "07 Dec 2026", photos: [4 JPEG data URLs] },
    finisher: { date: "08 Dec 2026", photos: [4 JPEG data URLs] }
  }
  ```
- The app talks to it with plain `fetch()` calls to Firestore's **REST API** (no Firebase library needed):
  `POST` creates a strip, `GET` loads one, `PATCH` adds the finisher's half.
- **Security rules** (`firestore.rules`): anyone with a link can open *that* strip, but nobody can list all strips, delete them, or change anything except adding the second half. Sizes and fields are checked.
- **Privacy note:** anyone who has a link can see that strip, so only send links to people you trust. To delete old strips, go to the Firebase console → Firestore Database → Data.

To use your own Firebase project instead, create one, add a Firestore database, publish `firestore.rules`, and put its project id in `CLOUD.projectId` at the top of `app.js`.

---

## Strip themes and fonts

- **Themes** live in `THEMES` at the top of `app.js`: Noir, Bubblegum, Sky, Paper, Film strip, Strawberry matcha, Cat and Travel. A theme is a set of colours, plus optional drawings (`back`, `front`, `icon`, `corner`) that are functions in section 5 of `app.js`.
- **Fonts** for the text at the top live in `FONTS`: Caveat, Pacifico, Special Elite, Playfair Display and Fredoka (all free Google Fonts).
- **Title font: Glitten.** Glitten is a paid font. To use it, buy its web licence, put the `.woff` file in this folder named `glitten.woff`, and upload it. Until then, the free **Playfair Display** stands in automatically.

---

## Run it on your computer (Windows)

The camera only works on `https://` sites or on `localhost`, so run a tiny local server:

- **VS Code:** install the **Live Server** extension → right-click `index.html` → *Open with Live Server*.
- **Python:** `python -m http.server 8000` in this folder, then open http://localhost:8000

---

## Hosting (GitHub Pages)

Settings → Pages → *Deploy from a branch* → `main` / `(root)`. After you upload changes, the site updates in about a minute.

---

## Skills this project shows

- **HTML**: semantic structure, forms, accessibility attributes (`aria-*`, `role`)
- **CSS**: Grid and Flexbox, CSS variables, light/dark mode, media queries, keyframe animations
- **JavaScript**: DOM, events, `async`/`await`, Promises, state in one object, array methods, URL parameters (`URLSearchParams`), `history.replaceState`
- **Canvas 2D**: drawing shapes and wrapped text, `drawImage` cropping, editing raw pixels (filters)
- **Web APIs**: camera (`getUserMedia`), Web Share, Clipboard, Web Audio, File API, `localStorage`, `crypto.getRandomValues`
- **Backend basics**: a cloud database, a REST API with `fetch` (GET / POST / PATCH), JSON, **security rules**
- **Shipping**: GitHub Pages hosting, handling errors and missing features gracefully

---

## Practice exercises

1. Add a 9th strip theme (one line in `THEMES`).
2. Add a new pose to `POSES`.
3. Add a **"Vintage"** filter: a new entry in `FILTERS` plus an `else if` in `applyFilter`.
4. Let the person choose a 3, 5 or 10 second countdown.
5. Show "Waiting…" with a live check every 30 seconds instead of the *Check for their half* button (hint: `setInterval`).

## Level-up ideas

- An **animated GIF** of the 8 photos
- **Stickers or doodles** on the finished strip
- A **gallery** of all your past strips
- **Installable app (PWA)** with an icon on your phone's home screen
- **Firebase Authentication**, so only the two of you can open your strips
