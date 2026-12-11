import type { APIRoute } from "astro";

// Built per deploy so the paths match BASE_PATH (for example /Zipizy/ on GitHub Pages).
export const GET: APIRoute = () => {
  const base = import.meta.env.BASE_URL.replace(/\/?$/, "/");
  const manifest = {
    name: "Zipizy",
    short_name: "Zipizy",
    description: "Free, private tools for PDFs, images, audio, video, QR codes and everyday files. Everything runs on your device.",
    id: base,
    start_url: base + "tools/",
    scope: base,
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0a0a0a",
    categories: ["utilities", "productivity"],
    icons: [
      { src: base + "icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: base + "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: base + "icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Compress PDF", url: base + "tools/pdf-compress/" },
      { name: "Scan a document", url: base + "tools/document-scanner/" },
      { name: "Scan a QR code", url: base + "tools/qr-scanner/" },
      { name: "Compress images", url: base + "tools/image-compress/" },
    ],
    share_target: {
      action: base + "share/",
      method: "POST",
      enctype: "multipart/form-data",
      params: {
        files: [
          {
            name: "files",
            accept: ["application/pdf", "image/*", "video/*", "audio/*", "application/zip", ".pdf", ".zip", ".docx", ".xlsx", ".pptx", ".heic"],
          },
        ],
      },
    },
  };
  return new Response(JSON.stringify(manifest, null, 2), { headers: { "Content-Type": "application/manifest+json" } });
};
