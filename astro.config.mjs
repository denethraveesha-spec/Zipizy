// @ts-check
import { defineConfig } from "astro/config";
import offline from "./scripts/offline-integration.mjs";

// SITE_URL and BASE_PATH let the same build serve zipizy.com, a GitHub Pages
// project URL such as https://user.github.io/Zipizy/, or the desktop app.
const site = process.env.SITE_URL || "https://zipizy.com";
const base = process.env.BASE_PATH || "/";

export default defineConfig({
  site,
  base,
  trailingSlash: "ignore",
  integrations: [offline()],
  vite: {
    optimizeDeps: { exclude: ["@ffmpeg/ffmpeg", "@ffmpeg/util"] },
    worker: { format: "es" },
  },
});
