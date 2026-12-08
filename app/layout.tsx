import type { Metadata, Viewport } from "next";
// Fonts are bundled from npm (@fontsource), so they load from our own site — no Google request needed.
import "@fontsource/jua/400.css";                     // cute rounded Korean display font (titles, buttons)
import "@fontsource/gowun-dodum/400.css";             // soft Korean body font
import "@fontsource/gaegu/700.css";                   // Korean handwriting (strip text + 한글 fallback)
import "@fontsource/caveat/600.css";                  // the strip-text font choices ↓
import "@fontsource/pacifico/400.css";
import "@fontsource/special-elite/400.css";
import "@fontsource/playfair-display/600-italic.css";
import "@fontsource/fredoka/600.css";
import "./globals.css";
import { FloatingStickers } from "@/components/booth/decor";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

// <title>, icons and the share preview. Next.js turns this into <head> tags.
export const metadata: Metadata = {
  title: "Soupz Photobooth",
  description: "A two-person photobooth: you shoot the left strip, they shoot the right. 인생네컷 for two.",
  icons: { icon: `${base}/favicon.png`, apple: `${base}/apple-touch-icon.png` },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#fff8ee",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <FloatingStickers />
        {children}
      </body>
    </html>
  );
}
