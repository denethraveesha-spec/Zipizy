/**
 * Single list of every tool. The home page, sidebar, search palette, related
 * links and the offline cache all read from here, so a new tool only needs an
 * entry and a page.
 */

export type CategoryId =
  | "pdf"
  | "image"
  | "media"
  | "scan"
  | "business"
  | "everyday"
  | "text"
  | "files"
  | "developer";

export interface Category {
  id: CategoryId;
  name: string;
  /** SVG path data for a 24x24 stroke icon. */
  icon: string;
}

export interface Tool {
  id: string;
  /** Path without the base path, ending in a slash. */
  path: string;
  name: string;
  description: string;
  category: CategoryId;
  keywords: string[];
  /** Works without a network connection once the app is loaded. */
  offline: boolean;
  /** Needs a large download the first time it is used. */
  heavy?: boolean;
}

export const categories: Category[] = [
  {
    id: "pdf",
    name: "PDF",
    icon: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z M14 3v5h5 M9 13h6 M9 17h4",
  },
  {
    id: "image",
    name: "Images",
    icon: "M4 5h16v14H4z M4 16l5-5 4 4 3-3 4 4 M15.5 9.5h.01",
  },
  {
    id: "media",
    name: "Audio & video",
    icon: "M4 6h12v12H4z M16 10l4-2v8l-4-2",
  },
  {
    id: "scan",
    name: "QR & scanning",
    icon: "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h2v2h-2z M18 18h2v2h-2z M14 18h2 M18 14h2",
  },
  {
    id: "business",
    name: "Business",
    icon: "M4 8h16v11H4z M9 8V5h6v3 M4 13h16",
  },
  {
    id: "everyday",
    name: "Everyday",
    icon: "M12 3v3 M12 18v3 M3 12h3 M18 12h3 M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8",
  },
  {
    id: "text",
    name: "Text",
    icon: "M5 6h14 M5 12h14 M5 18h9",
  },
  {
    id: "files",
    name: "Files",
    icon: "M3 7h6l2 2h10v10H3z",
  },
  {
    id: "developer",
    name: "Developer",
    icon: "M9 8l-4 4 4 4 M15 8l4 4-4 4",
  },
];

export const tools: Tool[] = [
  // PDF
  { id: "pdf-merge", path: "/tools/pdf-merge/", name: "Merge PDF", description: "Combine several PDFs into one file in the order you choose.", category: "pdf", keywords: ["join", "combine", "pdf"], offline: true },
  { id: "pdf-split", path: "/tools/pdf-split/", name: "Split PDF", description: "Extract pages or split a PDF into separate files.", category: "pdf", keywords: ["extract", "pages", "separate"], offline: true },
  { id: "pdf-organize", path: "/tools/pdf-organize/", name: "Organize PDF pages", description: "Reorder, rotate and delete pages with live thumbnails.", category: "pdf", keywords: ["rotate", "reorder", "delete pages", "sort"], offline: true },
  { id: "pdf-compress", path: "/tools/pdf-compress/", name: "Compress PDF", description: "Make scanned or image-heavy PDFs smaller.", category: "pdf", keywords: ["reduce size", "shrink", "smaller"], offline: true },
  { id: "pdf-to-image", path: "/tools/pdf-to-image/", name: "PDF to JPG / PNG", description: "Turn each PDF page into an image.", category: "pdf", keywords: ["convert", "jpg", "png", "export"], offline: true },
  { id: "pdf-sign", path: "/tools/pdf-sign/", name: "Sign PDF", description: "Draw, type or upload a signature and place it on a page.", category: "pdf", keywords: ["signature", "esign", "fill"], offline: true },
  { id: "pdf-page-numbers", path: "/tools/pdf-page-numbers/", name: "Add page numbers", description: "Number PDF pages with your choice of position and style.", category: "pdf", keywords: ["numbering", "footer", "pagination"], offline: true },
  { id: "pdf-watermark", path: "/tools/pdf-watermark/", name: "Watermark PDF", description: "Stamp text such as DRAFT or CONFIDENTIAL on every page.", category: "pdf", keywords: ["stamp", "confidential", "draft"], offline: true },
  { id: "pdf-protect", path: "/tools/pdf-protect/", name: "Protect PDF", description: "Add a password and optional permission limits.", category: "pdf", keywords: ["password", "encrypt", "lock"], offline: true },
  { id: "pdf-unlock", path: "/tools/pdf-unlock/", name: "Unlock PDF", description: "Remove a password from a PDF you can already open.", category: "pdf", keywords: ["remove password", "decrypt"], offline: true },
  { id: "jpg-to-pdf", path: "/jpg-to-pdf/", name: "JPG to PDF", description: "Combine JPG photos into one PDF.", category: "pdf", keywords: ["image", "photo", "convert"], offline: true },
  { id: "png-to-pdf", path: "/png-to-pdf/", name: "PNG to PDF", description: "Turn PNG images into a PDF.", category: "pdf", keywords: ["image", "screenshot", "convert"], offline: true },
  { id: "heic-to-pdf", path: "/heic-to-pdf/", name: "HEIC to PDF", description: "Convert iPhone photos into a PDF.", category: "pdf", keywords: ["iphone", "heif", "convert"], offline: true },

  // Images
  { id: "image-compress", path: "/tools/image-compress/", name: "Compress images", description: "Shrink JPG, PNG and WebP files in bulk.", category: "image", keywords: ["reduce size", "optimize", "smaller"], offline: true },
  { id: "image-resize", path: "/tools/image-resize/", name: "Resize images", description: "Resize by pixels or percentage, many at once.", category: "image", keywords: ["scale", "dimensions", "pixels"], offline: true },
  { id: "image-convert", path: "/tools/image-convert/", name: "Convert images", description: "Convert between JPG, PNG and WebP, including HEIC input.", category: "image", keywords: ["jpg", "png", "webp", "heic", "format"], offline: true },
  { id: "image-crop", path: "/tools/image-crop/", name: "Crop image", description: "Crop to a free shape or a fixed ratio.", category: "image", keywords: ["cut", "trim", "ratio"], offline: true },
  { id: "image-watermark", path: "/tools/image-watermark/", name: "Watermark images", description: "Add text or a logo to photos in bulk.", category: "image", keywords: ["logo", "stamp", "copyright"], offline: true },
  { id: "collage", path: "/tools/collage/", name: "Photo collage", description: "Arrange photos in a grid and save one image.", category: "image", keywords: ["grid", "combine", "layout"], offline: true },
  { id: "aspect-ratio", path: "/tools/aspect-ratio/", name: "Aspect ratio calculator", description: "Work out sizes that keep the same shape.", category: "image", keywords: ["16:9", "dimensions", "resize"], offline: true },

  // Audio & video
  { id: "video-to-gif", path: "/tools/video-to-gif/", name: "Video to GIF", description: "Turn a short video clip into an animated GIF.", category: "media", keywords: ["animation", "gif", "clip"], offline: true },
  { id: "media-trim", path: "/tools/media-trim/", name: "Trim audio or video", description: "Cut a clip to the part you need.", category: "media", keywords: ["cut", "clip", "shorten"], offline: true, heavy: true },
  { id: "audio-convert", path: "/tools/audio-convert/", name: "Audio converter", description: "Convert audio or extract sound from video to MP3, WAV or OGG.", category: "media", keywords: ["mp3", "wav", "extract audio"], offline: true, heavy: true },
  { id: "video-compress", path: "/tools/video-compress/", name: "Compress video", description: "Make videos smaller to share or upload.", category: "media", keywords: ["reduce size", "mp4", "smaller"], offline: true, heavy: true },

  // QR & scanning
  { id: "qr-generator", path: "/tools/qr-generator/", name: "QR code generator", description: "Make a QR code for a link or text, with an optional logo.", category: "scan", keywords: ["qr", "link", "url"], offline: true },
  { id: "qr-scanner", path: "/tools/qr-scanner/", name: "QR & barcode scanner", description: "Scan codes with your camera or from a picture.", category: "scan", keywords: ["read", "camera", "decode"], offline: true },
  { id: "barcode-generator", path: "/tools/barcode-generator/", name: "Barcode generator", description: "Make EAN, UPC and Code 128 barcodes and label sheets.", category: "scan", keywords: ["ean", "upc", "code128", "labels"], offline: true },
  { id: "document-scanner", path: "/tools/document-scanner/", name: "Document scanner", description: "Photograph pages, straighten them and save a PDF.", category: "scan", keywords: ["scan", "camera", "receipt"], offline: true },
  { id: "ocr", path: "/tools/ocr/", name: "Image to text (OCR)", description: "Copy the text out of a photo or scan.", category: "scan", keywords: ["extract text", "recognize", "read"], offline: true, heavy: true },
  { id: "wifi-qr", path: "/wifi-qr-code-generator/", name: "Wi-Fi QR code", description: "Let guests join your network with a scan.", category: "scan", keywords: ["wifi", "network", "guest"], offline: true },
  { id: "vcard-qr", path: "/vcard-qr-generator/", name: "Contact card QR", description: "Share contact details as a QR code.", category: "scan", keywords: ["vcard", "contact", "business card"], offline: true },
  { id: "whatsapp-qr", path: "/whatsapp-link-qr/", name: "WhatsApp link & QR", description: "Start a WhatsApp chat with a link or QR code.", category: "scan", keywords: ["chat", "wa.me", "message"], offline: true },

  // Business
  { id: "invoice-generator", path: "/tools/invoice-generator/", name: "Invoice & receipt maker", description: "Create invoices, quotes and receipts in any currency.", category: "business", keywords: ["bill", "quote", "receipt", "estimate"], offline: true },
  { id: "business-card", path: "/tools/business-card/", name: "Business card maker", description: "Design a card and print a sheet of ten.", category: "business", keywords: ["print", "visiting card"], offline: true },
  { id: "email-signature", path: "/tools/email-signature/", name: "Email signature", description: "Build a clean signature for Gmail, Outlook and Apple Mail.", category: "business", keywords: ["gmail", "outlook", "footer"], offline: true },

  // Everyday
  { id: "unit-converter", path: "/tools/unit-converter/", name: "Unit converter", description: "Length, weight, temperature, area, volume, speed and more.", category: "everyday", keywords: ["convert", "metric", "imperial"], offline: true },
  { id: "time-zone-converter", path: "/tools/time-zone-converter/", name: "Time zone converter", description: "Compare times across cities and plan meetings.", category: "everyday", keywords: ["timezone", "world clock", "meeting"], offline: true },
  { id: "date-calculator", path: "/tools/date-calculator/", name: "Date calculator", description: "Days between dates, add or subtract days, and age.", category: "everyday", keywords: ["days between", "age", "add days"], offline: true },
  { id: "percentage-calculator", path: "/tools/percentage-calculator/", name: "Percentage calculator", description: "Percent of, change, increase and discount.", category: "everyday", keywords: ["percent", "discount", "increase"], offline: true },
  { id: "password-generator", path: "/tools/password-generator/", name: "Password generator", description: "Strong random passwords and passphrases.", category: "everyday", keywords: ["secure", "random", "passphrase"], offline: true },

  // Text
  { id: "word-counter", path: "/tools/word-counter/", name: "Word counter", description: "Count words, characters, sentences and reading time.", category: "text", keywords: ["characters", "count"], offline: true },
  { id: "case-converter", path: "/tools/case-converter/", name: "Case converter", description: "UPPER, lower, Title and Sentence case.", category: "text", keywords: ["uppercase", "lowercase", "title"], offline: true },
  { id: "text-diff", path: "/tools/text-diff/", name: "Compare text", description: "See what changed between two versions of a text.", category: "text", keywords: ["diff", "difference", "compare"], offline: true },

  // Files
  { id: "metadata", path: "/tools/metadata/", name: "Metadata editor", description: "View, edit or remove hidden details in photos, PDFs and Office files.", category: "files", keywords: ["exif", "remove location", "author", "date", "docx", "xlsx", "pptx"], offline: true },
  { id: "zip", path: "/tools/zip/", name: "ZIP files", description: "Create a ZIP or open one and save what is inside.", category: "files", keywords: ["compress", "extract", "unzip", "archive"], offline: true },
  { id: "hash-generator", path: "/tools/hash-generator/", name: "File & text hash", description: "SHA-256 and other checksums to verify files.", category: "files", keywords: ["sha256", "checksum", "verify"], offline: true },

  // Developer
  { id: "json-formatter", path: "/tools/json-formatter/", name: "JSON formatter & compare", description: "Format, validate and compare JSON.", category: "developer", keywords: ["pretty", "validate", "diff"], offline: true },
  { id: "regex-tester", path: "/tools/regex-tester/", name: "Regex tester", description: "Test regular expressions with live highlighting.", category: "developer", keywords: ["regexp", "pattern", "match"], offline: true },
  { id: "base64", path: "/tools/base64/", name: "Base64", description: "Encode and decode Base64 text.", category: "developer", keywords: ["encode", "decode"], offline: true },
  { id: "uuid-generator", path: "/tools/uuid-generator/", name: "UUID generator", description: "Generate random v4 UUIDs in bulk.", category: "developer", keywords: ["guid", "id"], offline: true },
];

export function categoryOf(id: CategoryId): Category {
  return categories.find((c) => c.id === id)!;
}

export function toolById(id: string): Tool | undefined {
  return tools.find((t) => t.id === id);
}

export function toolByPath(path: string): Tool | undefined {
  const clean = path.endsWith("/") ? path : path + "/";
  return tools.find((t) => t.path === clean);
}

/** Up to `limit` tools in the same category, then neighbours by keyword. */
export function relatedTools(tool: Tool, limit = 4): Tool[] {
  return tools
    .filter((t) => t.id !== tool.id && t.category === tool.category)
    .slice(0, limit);
}
