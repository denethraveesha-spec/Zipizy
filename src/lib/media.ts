/** Audio and video conversion on the device, built on mediabunny (WebCodecs). */
import type { Quality } from "mediabunny";

export type OutKind = "mp4" | "webm" | "mp3" | "wav" | "ogg" | "m4a";
export const mimeFor: Record<OutKind, string> = {
  mp4: "video/mp4",
  webm: "video/webm",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  m4a: "audio/mp4",
};

let mb: typeof import("mediabunny") | null = null;
export async function lib() {
  if (!mb) mb = await import("mediabunny");
  return mb;
}

export function supported(): boolean {
  return typeof (globalThis as { VideoDecoder?: unknown }).VideoDecoder === "function" || typeof (globalThis as { AudioDecoder?: unknown }).AudioDecoder === "function";
}

export const unsupportedMessage =
  "This browser can't process audio or video on the device. Use a current version of Chrome, Edge, Firefox or Safari, or the Zipizy desktop app.";

export interface MediaInfo {
  duration: number;
  hasVideo: boolean;
  hasAudio: boolean;
  width: number;
  height: number;
  canDecodeVideo: boolean;
  canDecodeAudio: boolean;
}

export async function probe(file: Blob): Promise<MediaInfo> {
  const { Input, BlobSource, ALL_FORMATS } = await lib();
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const video = await input.getPrimaryVideoTrack();
    const audio = await input.getPrimaryAudioTrack();
    if (!video && !audio) throw new Error("No audio or video was found in this file.");
    return {
      duration: await input.computeDuration(),
      hasVideo: !!video,
      hasAudio: !!audio,
      width: video ? await video.getDisplayWidth() : 0,
      height: video ? await video.getDisplayHeight() : 0,
      canDecodeVideo: video ? await video.canDecode() : false,
      canDecodeAudio: audio ? await audio.canDecode() : false,
    };
  } catch (error) {
    const msg = (error as Error)?.message || "";
    if (/No audio or video/.test(msg)) throw error;
    throw new Error("This file's format isn't supported. Try MP4, MOV, WebM, MKV, MP3, WAV, OGG, M4A or FLAC.");
  } finally {
    input.dispose?.();
  }
}

async function ensureMp3() {
  const { canEncodeAudio } = await lib();
  if (!(await canEncodeAudio("mp3"))) {
    const { registerMp3Encoder } = await import("@mediabunny/mp3-encoder");
    registerMp3Encoder();
  }
}

/** Whether this browser can make M4A (AAC) audio. */
export async function canMakeM4a() {
  const { canEncodeAudio } = await lib();
  return canEncodeAudio("aac");
}

/** Pick MP4 when this browser can make it, otherwise WebM. */
export async function bestVideoKind(): Promise<"mp4" | "webm"> {
  const { canEncodeVideo } = await lib();
  return (await canEncodeVideo("avc")) ? "mp4" : "webm";
}

export interface ConvertOptions {
  file: Blob;
  kind: OutKind;
  trim?: { start?: number; end?: number };
  /** Drop video and keep sound only (for audio outputs this is automatic). */
  audioOnly?: boolean;
  noAudio?: boolean;
  maxSide?: number;
  videoBitrate?: number | "low" | "medium" | "high";
  audioBitrate?: number;
  onProgress?: (share: number) => void;
  signal?: AbortSignal;
}

export async function convert(opts: ConvertOptions): Promise<Blob> {
  const m = await lib();
  const audioKind = ["mp3", "wav", "ogg", "m4a"].includes(opts.kind);
  if (opts.kind === "mp3") await ensureMp3();
  if (opts.kind === "m4a" && !(await m.canEncodeAudio("aac"))) throw new Error("This browser can't make M4A (AAC) files. Choose MP3 or OGG instead.");
  const format =
    opts.kind === "mp4" ? new m.Mp4OutputFormat({ fastStart: "in-memory" })
    : opts.kind === "m4a" ? new m.Mp4OutputFormat({ fastStart: "in-memory" })
    : opts.kind === "webm" ? new m.WebMOutputFormat()
    : opts.kind === "mp3" ? new m.Mp3OutputFormat()
    : opts.kind === "wav" ? new m.WavOutputFormat()
    : new m.OggOutputFormat();
  const input = new m.Input({ source: new m.BlobSource(opts.file), formats: m.ALL_FORMATS });
  const output = new m.Output({ format, target: new m.BufferTarget() });
  const quality = (q: "low" | "medium" | "high"): Quality => new m.Quality(q);
  try {
    const conversion = await m.Conversion.init({
      input,
      output,
      tracks: "primary",
      trim: opts.trim,
      showWarnings: false,
      video: async (track) => {
        if (audioKind || opts.audioOnly) return { discard: true };
        const dw = await track.getDisplayWidth();
        const dh = await track.getDisplayHeight();
        const side = Math.max(dw, dh);
        const scale = opts.maxSide && side > opts.maxSide ? opts.maxSide / side : 1;
        const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
        return {
          ...(scale < 1 ? { width: even(dw * scale), height: even(dh * scale), fit: "contain" as const } : {}),
          ...(opts.videoBitrate !== undefined ? { bitrate: typeof opts.videoBitrate === "number" ? opts.videoBitrate : quality(opts.videoBitrate) } : {}),
        };
      },
      audio: () => {
        if (opts.noAudio) return { discard: true };
        if (opts.kind === "m4a") return { codec: "aac" as const, ...(opts.audioBitrate ? { bitrate: opts.audioBitrate } : {}) };
        if (opts.kind === "ogg") return { codec: "opus" as const, ...(opts.audioBitrate ? { bitrate: opts.audioBitrate } : {}) };
        if (opts.kind === "mp3") return { codec: "mp3" as const, bitrate: opts.audioBitrate ?? 192_000 };
        return opts.audioBitrate ? { bitrate: opts.audioBitrate } : {};
      },
    });
    if (!conversion.isValid) {
      const reasons = conversion.discardedTracks.map((d) => d.reason);
      if (reasons.some((r) => /encod/.test(r))) throw new Error(audioKind ? `This browser can't make ${opts.kind.toUpperCase()} files. Try another format.` : "This browser can't make this video format. Try WebM, or use the desktop app.");
      if (reasons.some((r) => /decod/.test(r))) throw new Error("This browser can't read the audio or video inside this file.");
      throw new Error("Nothing to convert: the file has no usable audio or video.");
    }
    if (opts.onProgress) conversion.onProgress = (p) => opts.onProgress!(p);
    opts.signal?.addEventListener("abort", () => conversion.cancel(), { once: true });
    await conversion.execute();
    const buffer = (output.target as InstanceType<typeof m.BufferTarget>).buffer;
    if (!buffer) throw new Error("The conversion didn't produce a file.");
    return new Blob([buffer], { type: mimeFor[opts.kind] });
  } catch (error) {
    if ((error as Error)?.name === "ConversionCanceledError" || opts.signal?.aborted) throw new Error("Stopped.");
    throw error;
  } finally {
    input.dispose?.();
  }
}

/** Grab frames as canvases at the given times (seconds), scaled to `width`. */
export async function* frames(file: Blob, times: number[], width: number) {
  const m = await lib();
  const input = new m.Input({ source: new m.BlobSource(file), formats: m.ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error("This file has no video.");
    if (!(await track.canDecode())) throw new Error("This browser can't read the video inside this file.");
    const height = Math.max(2, Math.round(((await track.getDisplayHeight()) / (await track.getDisplayWidth())) * width));
    const sink = new m.CanvasSink(track, { width, height, fit: "fill", poolSize: 2 } as ConstructorParameters<typeof m.CanvasSink>[1]);
    for await (const wrapped of sink.canvasesAtTimestamps(times)) yield wrapped?.canvas ?? null;
  } finally {
    input.dispose?.();
  }
}

export function extFor(kind: OutKind) {
  return "." + kind;
}
