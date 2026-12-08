"use client";
// The printed strip. A <canvas> we redraw whenever anything changes; CSS shrinks it to fit
// the screen, but the downloaded photo stays full size.
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { drawStrip, type StripSpec } from "@/lib/strip/draw";
import { layout } from "@/lib/strip/layout";
import { loadStripFonts } from "@/lib/strip/fonts";

interface Props {
  spec: Omit<StripSpec, "logo">;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  printKey: number;            // goes up when a strip is finished → plays the "printing" animation
  onFrameClick?: (x: number, y: number) => void; // canvas pixel tapped (to retake that frame)
}

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function StripPreview({ spec, canvasRef, printKey, onFrameClick }: Props) {
  const [logo, setLogo] = useState<HTMLImageElement | null>(null);
  const [fontsReady, setFontsReady] = useState(0);

  // Load the logo and the fonts once. When they arrive, the strip redraws with them.
  useEffect(() => {
    const img = new Image();
    img.onload = () => setLogo(img);
    img.src = `${BASE}/logo.webp`;
    loadStripFonts().then(() => setFontsReady((n) => n + 1));
  }, []);

  // Redraw whenever the strip's content, the logo or the fonts change.
  // (printKey too: the print animation swaps in a fresh <canvas> that needs drawing.)
  useEffect(() => {
    if (canvasRef.current) drawStrip(canvasRef.current, { ...spec, logo });
  }, [spec, logo, fontsReady, canvasRef, printKey]);

  const L = layout(spec.rows);

  // Turn a tap on the (shrunk) canvas into canvas pixels.
  function handleClick(e: React.MouseEvent<HTMLCanvasElement>) {
    if (!onFrameClick) return;
    const box = e.currentTarget.getBoundingClientRect();
    onFrameClick((e.clientX - box.left) * (L.W / box.width), (e.clientY - box.top) * (L.H / box.height));
  }

  return (
    <div className="relative mx-auto w-full max-w-[380px]">
      {/* the slot the strip comes out of (a bit wider than the strip, like a real printer) */}
      <div className="relative z-10 mx-auto h-4 w-full rounded-full bg-[#4a3438] shadow-[inset_0_3px_6px_rgba(0,0,0,0.5)]" />
      {/* clipPath hides the strip, then reveals it top → bottom = "printing".
          The negative numbers let the soft shadow spill outside the box instead of being cut off in a hard line. */}
      <motion.div
        key={printKey}
        initial={printKey ? { clipPath: "inset(0px -48px 100% -48px)", y: -30 } : false}
        animate={{ clipPath: "inset(0px -48px -64px -48px)", y: 0 }}
        transition={{ duration: 1.3, ease: [0.2, 0.8, 0.2, 1] }}
        className="-mt-2 px-3"
      >
        <canvas
          ref={canvasRef}
          width={L.W}
          height={L.H}
          onClick={handleClick}
          role="img"
          aria-label="Your photo strip"
          className="block w-full cursor-pointer rounded-md shadow-[0_18px_36px_-14px_rgba(74,52,56,0.4)]"
          style={{ aspectRatio: `${L.W} / ${L.H}` }}
        />
      </motion.div>
    </div>
  );
}
