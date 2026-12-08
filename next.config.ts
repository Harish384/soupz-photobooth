import type { NextConfig } from "next";

// The site lives at https://harish384.github.io/soupz-photobooth/ — so every page and file
// is served under "/soupz-photobooth". basePath tells Next.js to add that to every link.
const basePath = "/soupz-photobooth";

const nextConfig: NextConfig = {
  output: "export",          // build plain HTML/CSS/JS files (GitHub Pages can't run a server)
  basePath,
  trailingSlash: true,       // /page/ instead of /page → works better on GitHub Pages
  images: { unoptimized: true }, // image optimisation needs a server, so switch it off
  env: { NEXT_PUBLIC_BASE_PATH: basePath }, // lets our code build file URLs like `${base}/logo.webp`
};

export default nextConfig;
