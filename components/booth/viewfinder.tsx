"use client";
// =====================================================================
//  The camera window. Layers stacked on top of each other:
//   live video → "turn on camera" cover → their photo to copy →
//   the photo you just took (review) → countdown number → white flash
// =====================================================================
import { AnimatePresence, motion } from "motion/react";
import { Camera, SwitchCamera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PHOTO_H, PHOTO_W } from "@/lib/strip/layout";
import type { CameraStatus } from "@/lib/use-camera";
import { cn } from "@/lib/utils";

export interface ViewfinderProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  status: CameraStatus;
  mirrored: boolean;
  canFlip: boolean;
  onFlip: () => void;
  onStart: () => void;
  count: number | null;        // 5, 4, 3, 2, 1 during the countdown, null otherwise
  flashKey: number;            // goes up by 1 every time a photo is taken → plays the flash
  reviewUrl: string | null;    // the photo you just took, shown frozen until you press Continue
  ghostUrl: string | null;     // when finishing: their photo for this row, to copy the pose
  label: string;               // e.g. "Photo 2 of 4"
  busy: boolean;
}

export function Viewfinder(p: ViewfinderProps) {
  const camOff = p.status !== "on";
  return (
    <div
      className="relative overflow-hidden rounded-[1.4rem] border-[6px] border-white bg-[#2d2427] shadow-soft"
      style={{ aspectRatio: `${PHOTO_W} / ${PHOTO_H}` }}
    >
      {/* Live camera. playsInline = don't go full screen on iPhone. Mirrored for the front camera. */}
      <video
        ref={p.videoRef}
        playsInline
        muted
        autoPlay
        className={cn("absolute inset-0 size-full object-cover", p.mirrored && "-scale-x-100")}
      />

      {/* Cover shown before the camera is on (or if it can't be). */}
      {camOff && (
        <div className="absolute inset-0 grid place-content-center justify-items-center gap-3 bg-[radial-gradient(circle_at_50%_40%,#4a3a3e,#2d2427_70%)] p-5 text-center text-white">
          {p.status === "off" || p.status === "starting" ? (
            <Button size="lg" onClick={p.onStart} disabled={p.status === "starting"}>
              <Camera /> {p.status === "starting" ? "Opening…" : "Turn on camera"}
            </Button>
          ) : (
            <p className="max-w-[34ch] text-sm text-white/85">
              {p.status === "blocked" ? "Camera permission was blocked." : "Couldn't open a camera here."} You can still add
              photos from your gallery with the button below.
            </p>
          )}
        </div>
      )}

      {/* Switch between the front and back camera (only if there's more than one). */}
      {!camOff && p.canFlip && (
        <Button
          variant="outline"
          size="icon"
          onClick={p.onFlip}
          disabled={p.busy}
          aria-label="Switch camera"
          className="absolute left-3 top-3 z-20 border-white/70 bg-white/85 backdrop-blur"
        >
          <SwitchCamera />
        </Button>
      )}

      {/* Their photo for this row, so you can copy the pose. */}
      {p.ghostUrl && !p.reviewUrl && (
        <figure className="absolute right-3 top-3 z-10 w-[30%] rotate-3 rounded-lg bg-white p-1 pb-0 shadow-soft">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.ghostUrl} alt="Their photo for this row" className="rounded-md" />
          <figcaption className="py-0.5 text-center font-display text-[11px] text-pink-deep">copy me ♡</figcaption>
        </figure>
      )}

      {/* The photo you just took, frozen until you press Retake or Continue. */}
      <AnimatePresence>
        {p.reviewUrl && (
          <motion.img
            key={p.reviewUrl}
            src={p.reviewUrl}
            alt="The photo you just took"
            className="absolute inset-0 z-10 size-full object-cover"
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          />
        )}
      </AnimatePresence>

      {/* Little label, e.g. "Photo 2 of 4" */}
      {!camOff && (
        <span className="absolute bottom-3 left-1/2 z-20 -translate-x-1/2 rounded-full bg-white/90 px-4 py-1 font-display text-sm shadow-soft">
          {p.label}
        </span>
      )}

      {/* Countdown: each new number "pops" in. key={count} makes Motion treat each number as new. */}
      <div className="pointer-events-none absolute inset-0 z-30 grid place-items-center" aria-live="assertive">
        <AnimatePresence mode="popLayout">
          {p.count !== null && (
            <motion.span
              key={p.count}
              className="font-display text-[clamp(84px,22vw,170px)] leading-none text-white [text-shadow:0_6px_24px_rgba(0,0,0,0.45),0_0_0_#ff8fab]"
              initial={{ scale: 1.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.6, opacity: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 18 }}
            >
              {p.count}
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      {/* White flash when a photo is taken. */}
      {p.flashKey > 0 && (
        <motion.div
          key={p.flashKey}
          className="pointer-events-none absolute inset-0 z-40 bg-white"
          initial={{ opacity: 1 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        />
      )}
    </div>
  );
}
