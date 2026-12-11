/** Small browser helpers shared by tool pages. */

export function $(selector: string, root: ParentNode = document): HTMLElement {
  const el = root.querySelector(selector);
  if (!el) throw new Error("Missing element: " + selector);
  return el as HTMLElement;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return (unit === 0 ? value : value.toFixed(value < 10 ? 2 : 1)) + " " + units[unit];
}

export type StatusKind = "info" | "ok" | "error" | "warn";

/** Show a message in a .z-status element, or hide it when message is empty. */
export function setStatus(el: HTMLElement, message: string, kind: StatusKind = "info") {
  el.classList.remove("is-error", "is-ok", "is-warn");
  if (!message) {
    el.hidden = true;
    el.textContent = "";
    return;
  }
  if (kind === "error") el.classList.add("is-error");
  if (kind === "ok") el.classList.add("is-ok");
  if (kind === "warn") el.classList.add("is-warn");
  el.setAttribute("role", kind === "error" ? "alert" : "status");
  el.textContent = message;
  el.hidden = false;
}

/** Save bytes or a Blob as a download with the given file name. */
export function downloadBlob(data: Blob | Uint8Array | ArrayBuffer, filename: string, type = "") {
  const blob =
    data instanceof Blob
      ? data
      : new Blob([data instanceof Uint8Array ? (data as BlobPart) : new Uint8Array(data)], {
          type: type || "application/octet-stream",
        });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Copy text and briefly relabel the button that triggered it. */
export async function copyText(text: string, button?: HTMLElement | null): Promise<boolean> {
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    area.remove();
  }
  if (button) {
    const original = button.dataset.label ?? button.textContent ?? "";
    button.dataset.label = original;
    button.textContent = ok ? "Copied" : "Copy failed";
    setTimeout(() => {
      button.textContent = original;
    }, 1400);
  }
  return ok;
}

export interface DropzoneOptions {
  /** Comma-separated accept string, same as <input accept>. */
  accept?: string;
  multiple?: boolean;
}

function matchesAccept(file: File, accept: string): boolean {
  if (!accept) return true;
  const name = file.name.toLowerCase();
  const type = (file.type || "").toLowerCase();
  return accept
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean)
    .some((rule) => {
      if (rule.startsWith(".")) return name.endsWith(rule);
      if (rule.endsWith("/*")) return type.startsWith(rule.slice(0, -1));
      return type === rule;
    });
}

/**
 * Wire a .z-dropzone label that wraps an <input type="file">. Calls onFiles
 * with accepted files from a click, a drop or a paste, and reports how many
 * were skipped because their type did not match.
 */
export function setupDropzone(
  zone: HTMLElement,
  input: HTMLInputElement,
  onFiles: (files: File[], skipped: number) => void,
  options: DropzoneOptions = {},
) {
  const accept = options.accept ?? input.accept ?? "";
  const multiple = options.multiple ?? input.multiple;

  const handle = (list: FileList | File[] | null) => {
    if (!list) return;
    const all = Array.from(list);
    const accepted = all.filter((file) => matchesAccept(file, accept));
    const chosen = multiple ? accepted : accepted.slice(0, 1);
    if (chosen.length || all.length) onFiles(chosen, all.length - accepted.length);
  };

  input.addEventListener("change", () => {
    handle(input.files);
    input.value = "";
  });
  zone.addEventListener("dragover", (event) => {
    event.preventDefault();
    zone.classList.add("is-over");
  });
  zone.addEventListener("dragleave", () => zone.classList.remove("is-over"));
  zone.addEventListener("drop", (event) => {
    event.preventDefault();
    zone.classList.remove("is-over");
    handle(event.dataTransfer?.files ?? null);
  });
  zone.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      input.click();
    }
  });
}

/** Replace a file name's extension. */
export function renameExtension(name: string, ext: string): string {
  const base = name.replace(/\.[^./\\]+$/, "") || "file";
  return base + (ext.startsWith(".") ? ext : "." + ext);
}

/** Read a File into an HTMLImageElement, decoding before resolve. */
export function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("This image could not be opened. The format may not be supported by this browser."));
    };
    img.src = url;
  });
}

export function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The browser could not encode this image."))),
      type,
      quality,
    );
  });
}

/** Prefix an app path with the configured base path (for GitHub Pages). */
export function appUrl(path: string): string {
  const base = (import.meta.env.BASE_URL || "/").replace(/\/$/, "");
  return base + (path.startsWith("/") ? path : "/" + path);
}
