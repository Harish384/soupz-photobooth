import type { NextConfig } from "next";

// The site lives at the root of its own address (https://soupz-photobooth.vercel.app/), so basePath is "".
// If it's ever hosted inside a folder (like username.github.io/soupz-photobooth/), set BASE_PATH to
// "/soupz-photobooth" when building and Next.js adds it to every link.
const basePath = process.env.BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",          // build plain HTML/CSS/JS files (GitHub Pages can't run a server)
  basePath,
  trailingSlash: true,       // /page/ instead of /page → works better on GitHub Pages
  images: { unoptimized: true }, // image optimisation needs a server, so switch it off
  env: { NEXT_PUBLIC_BASE_PATH: basePath }, // lets our code build file URLs like `${base}/logo.webp`
};

export default nextConfig;
