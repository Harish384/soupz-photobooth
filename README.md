# Soupz Photobooth ♡

A long-distance photobooth for two, inspired by Korean photo-booth strips.
One person shoots the **left** column and sends a link. The other opens it, sees those photos
already in place, copies each pose in the **right** column, and taps **Complete the strip**.
Both of you can then open the same link to see and download the finished strip.

**Live:** https://soupz-photobooth.vercel.app/

## Features

- **Strip sizes:** 4 × 2 (classic), 3 × 2 or 2 × 2
- **Front / back camera switch** (on phones with more than one camera)
- **5-second countdown**, then **Retake** or **Continue** after every photo
- **9 strip themes:** Cream, Noir, Bubblegum, Sky, Paper, Film strip, Strawberry matcha, Cat, Travel
- **4 filters:** Colour, Soft pink, Warm, B&W
- **A quote on top of the strip**, in 6 fonts
- Works without a camera too — pick photos from your gallery instead

## Tech stack

| | |
|---|---|
| **Next.js 16** (App Router, static export) | the app framework; `next build` turns it into plain HTML/CSS/JS files |
| **TypeScript** | JavaScript with types, so mistakes show up before the code runs |
| **Tailwind CSS 4** | styling with utility classes, e.g. `rounded-full bg-primary` |
| **shadcn/ui** | Button, Card, Input and ToggleGroup components (`components/ui/`) — copied into the project so they can be restyled |
| **Motion** | animations: countdown pop, flash, strip printing, floating stickers |
| **HTML Canvas** | draws the photo strip pixel by pixel (`lib/strip/`) |
| **Firebase Firestore** | stores each strip while it travels between you two, via its REST API (`lib/cloud.ts`) |
| **Vercel** | hosts the site and rebuilds it on every push to GitHub |

## Project map

```
app/
  layout.tsx           page shell: fonts, <head>, floating stickers
  page.tsx             the one page → <Booth />
  globals.css          colours (cream, baby pink, pastel yellow), fonts, Tailwind setup
components/
  ui/                  shadcn/ui components (button, card, input, toggle-group)
  booth/
    booth.tsx          ★ the main logic: screens, taking photos, sending, opening links
    viewfinder.tsx     the camera window: countdown, flash, review, switch-camera button
    strip-preview.tsx  shows the <canvas> strip and plays the "printing" animation
    pickers.tsx        strip size / theme / filter / font buttons
    decor.tsx          heart + star stickers
lib/
  strip/layout.ts      where everything sits on the strip, for 2, 3 or 4 rows
  strip/draw.ts        drawStrip(): paints the whole strip
  strip/themes.ts      the 9 themes and their decorations
  strip/stickers.ts    little drawings: hearts, stars, strawberries, cats, planes…
  strip/fonts.ts       fonts for the quote on top
  photo.ts             capturing a photo + colour filters (pixel maths, like CS50's "filter")
  cloud.ts             talking to Firestore (POST create, GET load, PATCH finish)
  use-camera.ts        React hook: camera on/off and front/back switching
  storage.ts, sound.ts small helpers
firestore.rules        the database security rules (also published in the Firebase console)
github-pages/          tiny pages that forward old github.io links to the new address
.github/workflows/     publishes github-pages/ to GitHub Pages
v1-vanilla/            the first version: plain HTML, CSS and JavaScript (kept for reference, not deployed)
```

**Start reading at** `components/booth/booth.tsx` — every function has a comment saying what it does.

## Run it on your computer (Windows)

1. Install **Node.js 22** from nodejs.org.
2. In this folder: `npm install` (downloads the libraries — once)
3. `npm run dev`, then open http://localhost:3000/

Changes you save show up in the browser straight away.

## How it's published

**Vercel** is connected to this GitHub repo. Every push to `main` makes Vercel run `npm install`
and `next build` (which writes the finished site to `out/`) and publish it at https://soupz-photobooth.vercel.app/ within a minute.
Each push also gets its own preview link, so you can check a change before sharing it.

The old address, `harish384.github.io/soupz-photobooth/`, still works: GitHub Pages serves the small
pages in `github-pages/`, which forward to the new address and keep the `?s=…` strip id.

## The database

Each strip is one Firestore document:

```
strips/Kp3xQm8vRt2wZa = {
  version: "4", grid: "4", theme: "cream", font: "hand", quote: "Same time, different places",
  starter:  { date: "08 Dec 2026", photos: [JPEG data URLs] },
  finisher: { date: "09 Dec 2026", photos: [JPEG data URLs] }
}
```

The security rules let anyone with a link open *that* strip, but nobody can list all strips,
delete them, or change anything except adding the second half (with the right number of photos).
Only send links to people you trust. Old strips (before grids existed) still open as 4 × 2.

## Practice ideas

1. Add a 10th theme in `lib/strip/themes.ts`.
2. Add a "Vintage" filter in `lib/photo.ts`.
3. Let people pick a 3, 5 or 10-second countdown (`COUNTDOWN` in `booth.tsx`).
4. Check for the other half automatically every 30 seconds (`setInterval`).
5. Save an animated GIF of all the photos.
