"use client";
// =====================================================================
//  <Booth /> — the whole photobooth. It keeps the "state" (what screen
//  we're on, the photos, the chosen theme…) and shows the right parts.
//
//  Screens ("views"):
//    start   → you're shooting the LEFT half of a new strip
//    finish  → you opened their link and are shooting the RIGHT half
//    waiting → you sent your half; send them the link
//    done    → both halves are in
//    loading / error → while opening a link
//
//  Shooting one photo ("phase"): idle → countdown → review (Retake / Continue)
// =====================================================================
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, Copy, Download, ImagePlus, RefreshCw, RotateCcw, Send, Share2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FilterPicker, FontPicker, GridPicker, ThemePicker } from "./pickers";
import { StripPreview } from "./strip-preview";
import { Viewfinder } from "./viewfinder";
import { HeartSticker, StarSticker } from "./decor";
import { useCamera } from "@/lib/use-camera";
import { captureFrame, filtered, loadImage, type FilterKey } from "@/lib/photo";
import { addFinisher, createStrip, getStrip, isValidId, randomId, type CloudHalf } from "@/lib/cloud";
import { FRAME_H, FRAME_W, colX, rowY, type Rows } from "@/lib/strip/layout";
import { isThemeKey, type ThemeKey } from "@/lib/strip/themes";
import { FONTS, type FontKey } from "@/lib/strip/fonts";
import type { Half } from "@/lib/strip/draw";
import { isMine, recall, remember, rememberMine, sleep, stamp, today } from "@/lib/storage";
import { beep, unlockAudio } from "@/lib/sound";

type View = "start" | "finish" | "waiting" | "done" | "loading" | "error";
type Phase = "idle" | "countdown" | "review";

/** A half loaded from the cloud: the stored image URLs plus ready-to-draw images. */
interface LoadedHalf { date: string; urls: string[]; imgs: CanvasImageSource[] }

const COUNTDOWN = 5;                                // seconds before each photo
const emptyShots = (n: number) => Array<HTMLCanvasElement | null>(n).fill(null);

export function Booth() {
  const cam = useCamera();
  const canvasRef = useRef<HTMLCanvasElement>(null);     // the strip canvas (for downloading)
  const fileRef = useRef<HTMLInputElement>(null);        // hidden file picker (no-camera fallback)
  const step2Ref = useRef<HTMLDivElement>(null);

  // ---------- state ----------
  const [view, setView] = useState<View>("start");
  const [rows, setRows] = useState<Rows>(4);
  const [theme, setTheme] = useState<ThemeKey>("cream");
  const [font, setFont] = useState<FontKey>("hand");
  const [filter, setFilter] = useState<FilterKey>("colour");
  const [quote, setQuote] = useState("");
  const [raw, setRaw] = useState(emptyShots(4));         // YOUR photos, without filter
  const [current, setCurrent] = useState(0);             // which photo we're on
  const [phase, setPhase] = useState<Phase>("idle");
  const [count, setCount] = useState<number | null>(null);
  const [flashKey, setFlashKey] = useState(0);
  const [printKey, setPrintKey] = useState(0);
  const [starter, setStarter] = useState<LoadedHalf | null>(null);
  const [finisher, setFinisher] = useState<LoadedHalf | null>(null);
  const [id, setId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);               // uploading
  const [message, setMessage] = useState("");
  const [errorText, setErrorText] = useState("");

  // Your photos WITH the filter. useMemo = only recalculate when raw or filter change.
  const shots = useMemo(() => raw.map((r) => (r ? filtered(r, filter) : null)), [raw, filter]);

  const shooting = view === "start" || view === "finish";
  const nextEmpty = shots.findIndex((s) => !s);          // -1 = all photos taken
  const allDone = nextEmpty === -1;
  const counting = phase === "countdown";

  // ---------- on first load: remember the last theme, and open ?s=… links ----------
  useEffect(() => {
    const saved = recall("theme");
    if (isThemeKey(saved)) setTheme(saved);
    const linkId = new URLSearchParams(window.location.search).get("s");
    if (linkId) void openStrip(linkId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- taking photos ----------

  /** Countdown, flash, capture photo i, then wait on the review screen. */
  async function shoot(i: number) {
    unlockAudio();
    if (cam.status !== "on") return pickFor(i);         // no camera → choose a photo instead
    setCurrent(i);
    setPhase("countdown");
    for (let n = COUNTDOWN; n >= 1; n--) {               // 5, 4, 3, 2, 1
      setCount(n);
      beep(660);
      await sleep(1000);
    }
    setCount(null);
    beep(1320, 0.2);
    setFlashKey((k) => k + 1);
    const video = cam.videoRef.current;
    if (video) {
      const photo = captureFrame(video, cam.mirrored);
      setRaw((prev) => prev.map((p, k) => (k === i ? photo : p)));
    }
    setPhase("review");                                  // stop here until Retake or Continue
  }

  /** "Continue": go to the next empty photo, or finish if there are none. */
  function onContinue() {
    const next = raw.findIndex((r) => !r);
    if (next === -1) {
      setPhase("idle");
      allPhotosDone();
    } else {
      void shoot(next);
    }
  }

  function allPhotosDone() {
    setPrintKey((k) => k + 1);                           // the strip "prints" out of the slot
    if (view === "start") {
      setMessage("Last step: add text at the top if you like, then send your half ♡");
      setTimeout(() => step2Ref.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 150);
    } else {
      setMessage("All done! Tap “Complete the strip” ♡");
    }
  }

  /** No camera: open the file picker for photo i. */
  function pickFor(i: number) {
    setCurrent(i);
    if (fileRef.current) {
      fileRef.current.value = "";                        // so picking the same file twice still counts
      fileRef.current.click();
    }
  }

  async function onFilePicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const img = await loadImage(URL.createObjectURL(file));
      const photo = captureFrame(img, false);
      setRaw((prev) => prev.map((p, k) => (k === current ? photo : p)));
      setPhase("review");
    } catch {
      setMessage("That file couldn't be opened as a photo.");
    }
  }

  /** Tap a frame on the strip to retake just that one. */
  function onFrameClick(x: number, y: number) {
    if (!shooting || counting || busy) return;
    const cx = colX(view === "finish" ? 1 : 0);
    for (let i = 0; i < rows; i++) {
      if (x >= cx && x <= cx + FRAME_W && y >= rowY(i) && y <= rowY(i) + FRAME_H) return void shoot(i);
    }
  }

  function changeRows(r: Rows) {
    setRows(r);
    setRaw(emptyShots(r));                               // a different grid needs new photos
    setCurrent(0);
    setPhase("idle");
  }

  function changeTheme(t: ThemeKey) {
    setTheme(t);
    remember("theme", t);
  }

  // ---------- the cloud ----------

  /** Pack your photos for the cloud: each becomes a JPEG written as text. */
  function myCloudHalf(): CloudHalf {
    return { date: today(), photos: shots.map((c) => c!.toDataURL("image/jpeg", 0.8)) };
  }

  /** The big button: "Send your half" (starting) or "Complete the strip" (finishing). */
  async function send() {
    setBusy(true);
    setMessage("Uploading…");
    try {
      const half = myCloudHalf();
      const loaded: LoadedHalf = { date: half.date, urls: half.photos, imgs: shots as HTMLCanvasElement[] };
      if (view === "start") {
        const newId = randomId();
        await createStrip(newId, { version: "4", grid: String(rows), theme, quote: quote.trim(), font, starter: half });
        rememberMine(newId);                             // so this browser knows you started it
        setId(newId);
        setStarter(loaded);
        window.history.replaceState(null, "", `?s=${newId}`); // refresh = reopen this strip
        setView("waiting");
      } else if (id) {
        await addFinisher(id, half);                     // just save — nothing to send back
        setFinisher(loaded);
        setView("done");
      }
      setMessage("");
    } catch (err) {
      setMessage(`Couldn't upload (${(err as Error).message}). Check your internet and try again.`);
    }
    setBusy(false);
  }

  /** Open a strip from a link (?s=ID), or re-check it ("Check for their half"). */
  async function openStrip(linkId: string) {
    if (!isValidId(linkId)) return showError("That link looks broken. Ask them to send it again.");
    setId(linkId);
    setView("loading");
    try {
      const data = await getStrip(linkId);
      if (!data) return showError("This strip doesn't exist. The link may be cut off — ask them to send it again.");
      const r: Rows = data.grid === "2" ? 2 : data.grid === "3" ? 3 : 4; // old strips were all 4 × 2
      const unpack = async (h?: CloudHalf): Promise<LoadedHalf | null> => {
        if (!h || !Array.isArray(h.photos) || h.photos.length !== r) return null;
        if (!h.photos.every((p) => typeof p === "string" && p.startsWith("data:image/jpeg;base64,"))) return null;
        const imgs = await Promise.all(h.photos.map(loadImage)); // load all photos at the same time
        return { date: String(h.date ?? "").slice(0, 20), urls: h.photos, imgs };
      };
      const s = await unpack(data.starter);
      const f = await unpack(data.finisher);
      if (!s) return showError("This strip couldn't be read.");
      setRows(r);
      setRaw(emptyShots(r));
      setCurrent(0);
      setPhase("idle");
      setTheme(isThemeKey(data.theme) ? data.theme : "film");
      setFont(data.font && Object.hasOwn(FONTS, data.font) ? (data.font as FontKey) : "hand");
      setQuote(String(data.quote ?? "").slice(0, 60));
      setStarter(s);
      setFinisher(f);
      setMessage("");
      setView(f ? "done" : isMine(linkId) ? "waiting" : "finish");
    } catch {
      showError("Couldn't load this strip. Check your internet and refresh the page.");
    }
  }

  function showError(text: string) {
    setErrorText(text);
    setView("error");
  }

  function startNew() {
    window.history.replaceState(null, "", window.location.pathname);
    const saved = recall("theme");
    setId(null);
    setStarter(null);
    setFinisher(null);
    setQuote("");
    setTheme(isThemeKey(saved) ? saved : "cream");
    setRows(4);
    setRaw(emptyShots(4));
    setCurrent(0);
    setPhase("idle");
    setMessage("");
    setView("start");
  }

  // ---------- saving and sharing ----------

  const link = id ? `${window.location.origin}${window.location.pathname}?s=${id}` : "";

  async function download() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.92));
    if (!blob) return;
    const name = view === "done" ? `soupz-strip-${stamp()}.jpg` : `soupz-half-${stamp()}.jpg`;
    const file = new File([blob], name, { type: "image/jpeg" });
    // On phones the share sheet has "Save image", which puts it straight into your photos.
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; }
      catch (err) { if ((err as Error).name === "AbortError") return; }
    }
    const a = document.createElement("a");               // everywhere else: a normal download
    a.href = URL.createObjectURL(file);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setMessage("Link copied! Paste it to them on Telegram or WhatsApp ♡");
    } catch {
      setMessage("Couldn't copy automatically — press and hold the link to copy it.");
    }
  }

  function shareLink() {
    navigator.share?.({ title: "Soupz Photobooth", text: "Your turn ♡ Finish our photobooth strip:", url: link }).catch(() => {});
  }

  // ---------- what the strip shows ----------
  const spec = useMemo(() => {
    const mine: Half = { date: today(), photos: shots };
    const asHalf = (h: LoadedHalf | null): Half | null => (h ? { date: h.date, photos: h.imgs } : null);
    const left = view === "start" ? mine : asHalf(starter);
    const right = view === "finish" ? mine : view === "start" ? null : asHalf(finisher);
    const activeRow = phase === "idle" ? nextEmpty : current;
    const active = shooting && activeRow >= 0 && !(phase === "idle" && allDone)
      ? { col: view === "finish" ? 1 : 0, row: activeRow } : null;
    return { rows, theme, font, quote: quote.trim(), left, right, active };
  }, [view, rows, theme, font, quote, shots, starter, finisher, phase, current, nextEmpty, allDone, shooting]);

  // ---------- labels for the camera ----------
  const reviewUrl = useMemo(
    () => (phase === "review" && shots[current] ? shots[current]!.toDataURL("image/jpeg", 0.85) : null),
    [phase, shots, current],
  );
  const targetRow = phase === "idle" ? nextEmpty : current;
  const ghostUrl = view === "finish" && starter && targetRow >= 0 ? starter.urls[targetRow] : null;
  const photoLabel = allDone && phase === "idle" ? `All ${rows} photos taken ♡` : `Photo ${targetRow + 1} of ${rows}`;
  const isLast = raw.filter(Boolean).length === rows;

  const statusText: Record<View, string> = {
    start: "",
    finish: "This strip is waiting for you ♡ Copy the pose in each row on the left, then tap “Complete the strip”.",
    waiting: "Your half is saved! Send them the link. When they finish, open the same link to see the whole strip.",
    done: "The strip is complete ♡ You both see it at this link. Download it to keep it.",
    loading: "Opening the strip…",
    error: errorText,
  };

  // =====================================================================
  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6">
      {/* ---------- header ---------- */}
      <header className="mb-6 flex items-center gap-3 sm:gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/logo.webp`} alt="Soupz Photobooth logo"
          className="w-16 shrink-0 -rotate-6 drop-shadow-[0_6px_10px_rgba(255,143,171,0.45)] sm:w-20" />
        <div className="min-w-0">
          <p className="mb-1 inline-flex items-center gap-1 rounded-full bg-butter px-3 py-0.5 font-display text-xs">
            <Sparkles className="size-3.5" /> 인생네컷 for two
          </p>
          <h1 className="font-display text-[clamp(30px,7vw,46px)] leading-[1.05] text-foreground">Soupz Photobooth</h1>
          <p className="text-sm text-muted-foreground sm:text-base">You shoot the left strip, they shoot the right ♡</p>
        </div>
      </header>

      {/* ---------- status banner ---------- */}
      <AnimatePresence>
        {view !== "start" && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <Card className="mb-5 flex flex-wrap items-center justify-between gap-3 border-pink-soft bg-pink-soft/70">
              <p className="flex items-center gap-2 font-display text-[17px]" role="status">
                <HeartSticker className="w-6 shrink-0" color="#ff8fab" /> {statusText[view]}
              </p>
              <div className="flex flex-wrap gap-2">
                {view === "waiting" && id && (
                  <Button variant="outline" size="sm" onClick={() => openStrip(id)}><RefreshCw /> Check for their half</Button>
                )}
                {view !== "loading" && <Button variant="outline" size="sm" onClick={startNew}>Start a new strip</Button>}
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      <div className={shooting ? "grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:items-start" : "grid gap-5"}>
        {/* ---------- left column: style, camera, text ---------- */}
        {shooting && (
          <div className="grid min-w-0 gap-5">
            <Card className="grid gap-4">
              <CardTitle><Step n={1} /> {view === "start" ? "Pick your strip" : "Pick a filter"}</CardTitle>
              {view === "start" && <GridPicker value={rows} onChange={changeRows} disabled={counting} />}
              {view === "start" && <ThemePicker value={theme} onChange={changeTheme} />}
              <FilterPicker value={filter} onChange={setFilter} />
            </Card>

            <Card className="grid gap-4">
              <CardTitle><Step n={2} /> Take your photos</CardTitle>
              <Viewfinder
                videoRef={cam.videoRef}
                status={cam.status}
                mirrored={cam.mirrored}
                canFlip={cam.canFlip}
                onFlip={cam.flip}
                onStart={() => { unlockAudio(); void cam.start(); }}
                count={count}
                flashKey={flashKey}
                reviewUrl={reviewUrl}
                ghostUrl={ghostUrl}
                label={photoLabel}
                busy={counting}
              />
              {/* the buttons under the camera change with the phase */}
              <div className="flex flex-wrap items-center justify-center gap-3">
                {phase === "review" ? (
                  <>
                    <Button variant="outline" size="lg" onClick={() => (cam.status === "on" ? shoot(current) : pickFor(current))}>
                      <RotateCcw /> Retake
                    </Button>
                    <Button size="lg" onClick={onContinue}>
                      {isLast ? <><Check /> Done</> : <>Continue <ArrowRight /></>}
                    </Button>
                  </>
                ) : allDone ? (
                  <Button variant="secondary" size="lg" onClick={() => { setRaw(emptyShots(rows)); setPhase("idle"); }}>
                    <RotateCcw /> Retake all
                  </Button>
                ) : cam.status === "on" ? (
                  <Button size="lg" onClick={() => shoot(nextEmpty)} disabled={counting}>
                    <Sparkles /> {counting ? "Smile!" : nextEmpty === 0 ? "Start" : `Take photo ${nextEmpty + 1}`}
                  </Button>
                ) : cam.status === "blocked" || cam.status === "unavailable" ? (
                  <Button size="lg" onClick={() => pickFor(nextEmpty)}><ImagePlus /> Add photo {nextEmpty + 1}</Button>
                ) : null}
              </div>
              <p className="text-center text-sm text-muted-foreground">
                After each photo you can retake it or continue. You can also tap a photo on the strip to redo it.
              </p>
            </Card>

            {/* step 3 only appears once all your photos are taken (when starting) */}
            <AnimatePresence>
              {view === "start" && allDone && (
                <motion.div ref={step2Ref} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }}>
                  <Card className="grid gap-4">
                    <CardTitle><Step n={3} /> Add text to the top <span className="font-sans text-sm text-muted-foreground">(optional)</span></CardTitle>
                    <Input value={quote} maxLength={60} onChange={(e) => setQuote(e.target.value)}
                      placeholder="A quote, a date, an inside joke…" aria-label="Text at the top of the strip" />
                    <FontPicker value={font} onChange={setFont} />
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* ---------- right column: the strip and its buttons ---------- */}
        <div className={shooting ? "min-w-0 lg:sticky lg:top-6" : "mx-auto w-full max-w-md"}>
          <Card className="relative grid gap-5 bg-white/80 pt-6">
            <StarSticker className="absolute -right-3 -top-4 w-10 rotate-12" />
            <StripPreview spec={spec} canvasRef={canvasRef} printKey={printKey} onFrameClick={onFrameClick} />

            <div className="flex flex-wrap justify-center gap-3">
              {shooting && (
                <Button size="lg" onClick={send} disabled={!allDone || busy || phase !== "idle"}>
                  {view === "finish" ? <><Check /> Complete the strip</> : <><Send /> Send your half</>}
                </Button>
              )}
              <Button variant="outline" size="lg" onClick={download}
                disabled={!(view === "waiting" || view === "done" || (shooting && allDone))}>
                <Download /> Download
              </Button>
            </div>

            {/* the link — only for the person who started the strip */}
            {view === "waiting" && id && (
              <div className="grid gap-2">
                <p className="font-display">Send them this link ♡</p>
                <div className="flex gap-2">
                  <Input readOnly value={link} onFocus={(e) => e.currentTarget.select()} aria-label="Link to send" className="h-11" />
                  {typeof navigator !== "undefined" && "share" in navigator && (
                    <Button size="icon" onClick={shareLink} aria-label="Share link"><Share2 /></Button>
                  )}
                  <Button size="icon" variant="secondary" onClick={copyLink} aria-label="Copy link"><Copy /></Button>
                </div>
              </div>
            )}
            <p className="min-h-6 text-center text-sm text-muted-foreground" role="status">{message}</p>
          </Card>
        </div>
      </div>

      {/* ---------- how it works ---------- */}
      <section className="mt-10 grid gap-3 sm:grid-cols-3">
        {[
          ["Pick & shoot", "Choose a grid and theme, take your photos — retake any you don't love."],
          ["Send the link", "They open it, see your photos, and copy each pose in their half."],
          ["Keep it forever", "Open the same link to see the finished strip and download it."],
        ].map(([title, text], i) => (
          <Card key={title} className="flex gap-3">
            <Step n={i + 1} />
            <div><p className="font-display">{title}</p><p className="text-sm text-muted-foreground">{text}</p></div>
          </Card>
        ))}
      </section>

      {/* hidden file picker for when there's no camera. capture="user" opens the front camera on phones */}
      <input ref={fileRef} type="file" accept="image/*" capture="user" hidden onChange={onFilePicked} />
    </main>
  );
}

/** The round pink step number. */
function Step({ n }: { n: number }) {
  return (
    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary font-display text-sm text-primary-foreground shadow-pop">
      {n}
    </span>
  );
}
