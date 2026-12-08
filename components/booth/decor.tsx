"use client";
// Cute decorations for the page: heart and star stickers, and a few that float gently in the background.
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export function HeartSticker({ className, color = "#ffb3c6" }: { className?: string; color?: string }) {
  return (
    <svg viewBox="-36 -30 72 60" className={cn("drop-shadow-[0_2px_0_rgba(255,255,255,0.9)]", className)} aria-hidden>
      <path d="M0 24 C-34 2 -24 -26 0 -10 C24 -26 34 2 0 24Z" fill={color} stroke="#fff" strokeWidth="4" />
    </svg>
  );
}

export function StarSticker({ className, color = "#ffd966" }: { className?: string; color?: string }) {
  // 10 points around a circle, alternating long (24) and short (11) = a 5-pointed star
  const pts = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 === 0 ? 24 : 11;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
  }).join(" ");
  return (
    <svg viewBox="-30 -30 60 60" className={className} aria-hidden>
      <polygon points={pts} fill={color} stroke="#fff" strokeWidth="5" strokeLinejoin="round" />
    </svg>
  );
}

/** Hearts and stars drifting up and down behind everything. */
export function FloatingStickers() {
  const still = useReducedMotion();                // respect "reduce motion" settings
  const items = [
    { kind: "heart", cls: "left-[4%] top-[12%] w-9 rotate-[-12deg]", d: 0 },
    { kind: "star", cls: "right-[6%] top-[8%] w-8", d: 1.2 },
    { kind: "star", cls: "left-[7%] top-[55%] w-6", d: 0.6 },
    { kind: "heart", cls: "right-[4%] top-[48%] w-7 rotate-12", d: 1.8, color: "#ffd0dc" },
    { kind: "heart", cls: "left-[46%] bottom-[4%] w-6", d: 0.9, color: "#ffe08a" },
  ];
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
      {items.map((it, i) => (
        <motion.div
          key={i}
          className={cn("absolute opacity-80", it.cls)}
          animate={still ? undefined : { y: [0, -10, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: it.d }}
        >
          {it.kind === "heart" ? <HeartSticker color={it.color} /> : <StarSticker />}
        </motion.div>
      ))}
    </div>
  );
}
