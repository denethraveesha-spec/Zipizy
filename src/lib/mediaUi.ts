/** Shared bits for the audio and video pages. */
import type { OutKind } from "./media.ts";

/** Container to write when the user keeps the same kind of file. */
export function sameKind(file: File, hasVideo: boolean, fallbackVideo: "mp4" | "webm"): OutKind {
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  const type = file.type.toLowerCase();
  if (hasVideo) {
    if (["webm", "mkv"].includes(ext) || type.includes("webm") || type.includes("matroska")) return "webm";
    if (["mp4", "mov", "m4v", "3gp"].includes(ext) || type.includes("mp4") || type.includes("quicktime")) return fallbackVideo === "mp4" ? "mp4" : "webm";
    return fallbackVideo;
  }
  if (ext === "mp3" || type === "audio/mpeg") return "mp3";
  if (ext === "wav" || type.includes("wav")) return "wav";
  if (["ogg", "oga", "opus"].includes(ext) || type.includes("ogg")) return "ogg";
  if (["m4a", "aac", "mp4"].includes(ext) || type.includes("mp4") || type.includes("aac")) return "m4a";
  return "mp3";
}

/** Watch a job: a progress bar, a percentage in the status line and a Stop button. */
export function progressUi(bar: HTMLProgressElement, stop: HTMLButtonElement, onLabel: (text: string) => void) {
  let controller: AbortController | null = null;
  stop.addEventListener("click", () => controller?.abort());
  return {
    start(label: string) {
      controller = new AbortController();
      bar.hidden = false;
      bar.value = 0;
      stop.hidden = false;
      onLabel(label);
      return controller.signal;
    },
    update(share: number, label: string) {
      bar.value = Math.max(0, Math.min(1, share));
      onLabel(`${label} ${Math.round(bar.value * 100)}%`);
    },
    end() {
      controller = null;
      bar.hidden = true;
      stop.hidden = true;
    },
  };
}

export function renameTo(name: string, ext: string, suffix = "") {
  const base = name.replace(/\.[^.]+$/, "") || "file";
  return `${base}${suffix}.${ext}`;
}

const families: Record<string, string[]> = {
  mp4: ["mp4", "mov", "m4v", "3gp"],
  webm: ["webm", "mkv"],
  m4a: ["m4a", "aac", "mp4"],
  ogg: ["ogg", "oga", "opus"],
  mp3: ["mp3"],
  wav: ["wav", "wave"],
};
/** True when the output is the same kind of file as the input (MOV → MP4 counts). */
export function sameFamily(name: string, kind: string) {
  const ext = (name.split(".").pop() || "").toLowerCase();
  return (families[kind] || [kind]).includes(ext);
}
