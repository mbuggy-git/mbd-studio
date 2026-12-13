import { BufferTarget, EncodedPacket, EncodedVideoPacketSource, Mp4OutputFormat, Output, StreamTarget, WebMOutputFormat } from "mediabunny";
import { applyPalette, GIFEncoder, quantize } from "gifenc";
import { zipSync, type Zippable } from "fflate";
import { loopDuration } from "../engine/uniforms";
import type { LoadedImage } from "../engine/mask";
import type { Workspace } from "../types";
import { createOffline, loopFrames } from "./offline";
export { canStreamToDisk };

export type Progress = (done: number, label: string) => void;

export class ExportCancelled extends Error {
  constructor() {
    super("Export cancelled.");
    this.name = "ExportCancelled";
  }
}

const checkAbort = (signal?: AbortSignal) => {
  if (signal?.aborted) throw new ExportCancelled();
};
/** Let the page breathe (and repaint the progress bar) between frames. */
const breathe = () => new Promise<void>((r) => setTimeout(r, 0));

export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// ——— Stills ———

export type StillFormat = "png" | "jpeg" | "webp";

export async function exportStill(ws: Workspace, image: LoadedImage | null, o: { w: number; h: number; format: StillFormat; phase: number }) {
  // JPEG has no transparency, so it always gets the opaque render.
  const off = await createOffline(ws, image, o.w, o.h, { transparent: o.format === "jpeg" ? false : ws.preview.transparent });
  try {
    off.draw(o.phase);
    const blob = await new Promise<Blob | null>((res) => off.canvas.toBlob(res, `image/${o.format}`, o.format === "png" ? undefined : 0.95));
    if (!blob) throw new Error("This browser couldn't make that image. Try PNG or a smaller size.");
    return blob;
  } finally {
    off.dispose();
  }
}

// ——— Video ———

export type VideoFormat = "mp4" | "webm";

const CODECS: Record<VideoFormat, { codec: "avc" | "vp9"; config: (w: number, h: number) => string[] }> = {
  // High profile at a level that covers the size; falls back to lower ones the browser may prefer.
  mp4: { codec: "avc", config: (w, h) => (w * h > 2048 * 1088 ? ["avc1.640034", "avc1.640033"] : ["avc1.640028", "avc1.64002a", "avc1.42002a"]) },
  webm: { codec: "vp9", config: () => ["vp09.00.40.08", "vp09.00.10.08"] },
};

/** Generous bitrate: smooth gradients band badly when starved. */
const bitrateFor = (w: number, h: number, fps: number) => Math.round(Math.min(80e6, Math.max(6e6, w * h * fps * 0.2)));

async function pickConfig(format: VideoFormat, w: number, h: number, fps: number): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === "undefined") return null;
  for (const codec of CODECS[format].config(w, h)) {
    for (const hardwareAcceleration of ["prefer-hardware", "no-preference"] as const) {
      const cfg: VideoEncoderConfig = { codec, width: w, height: h, framerate: fps, bitrate: bitrateFor(w, h, fps), bitrateMode: "variable", hardwareAcceleration, latencyMode: "quality", ...(format === "mp4" ? { avc: { format: "avc" } } : {}) } as VideoEncoderConfig;
      try {
        const s = await VideoEncoder.isConfigSupported(cfg);
        if (s.supported) return s.config ?? cfg;
      } catch {
        /* try the next */
      }
    }
  }
  return null;
}

export async function videoSupport(format: VideoFormat, w: number, h: number, fps: number) {
  return !!(await pickConfig(format, w, h, fps));
}

import { canStreamToDisk } from "./offline";

type VideoOpts = {
  w: number;
  h: number;
  fps: number;
  format: VideoFormat;
  /** Total length in seconds. A seamless loop is encoded once and repeated to fill it. */
  seconds: number;
  fileName: string;
  /** Write to a file the person picks, instead of holding the whole video in memory. */
  toDisk?: boolean;
  signal?: AbortSignal;
  onProgress?: Progress;
};

/**
 * Renders the loop frame by frame and encodes it with the browser's own video
 * encoder. Seamless loops are encoded once; the same frames are then written
 * again and again with later timestamps, so a ten-minute file takes about as
 * long as one loop.
 */
export async function exportVideo(ws: Workspace, image: LoadedImage | null, o: VideoOpts): Promise<Blob | null> {
  const config = await pickConfig(o.format, o.w, o.h, o.fps);
  if (!config) throw new Error(o.format === "mp4" ? "This browser can't make MP4 video at that size. Try WebM, or a smaller size." : "This browser can't make WebM video at that size. Try MP4, or a smaller size.");

  const seamless = ws.animation.seamless;
  const loopN = loopFrames(ws, o.fps);
  const total = Math.max(1, Math.round(o.seconds * o.fps));
  // Frames to render: one loop when it repeats, otherwise every frame.
  const renderN = seamless ? Math.min(loopN, total) : total;
  const dt = 1 / o.fps;

  let writable: FileSystemWritableFileStream | null = null;
  if (o.toDisk && canStreamToDisk()) {
    const handle = await (window as unknown as { showSaveFilePicker: (o: object) => Promise<FileSystemFileHandle> }).showSaveFilePicker({
      suggestedName: o.fileName,
      types: [{ description: o.format.toUpperCase() + " video", accept: { [`video/${o.format}`]: [`.${o.format}`] } }],
    });
    writable = await handle.createWritable();
  }
  const target = writable ? new StreamTarget(writable as unknown as WritableStream, { chunked: true }) : new BufferTarget();
  const output = new Output({
    format: o.format === "mp4" ? new Mp4OutputFormat({ fastStart: writable ? false : "in-memory" }) : new WebMOutputFormat(),
    target,
  });
  const source = new EncodedVideoPacketSource(CODECS[o.format].codec);
  output.addVideoTrack(source, { frameRate: o.fps });

  const off = await createOffline(ws, image, o.w, o.h, { transparent: false });
  const packets: { packet: EncodedPacket; meta?: EncodedVideoChunkMetadata }[] = [];
  let encodeError: Error | null = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => packets.push({ packet: EncodedPacket.fromEncodedChunk(chunk), meta }),
    error: (e) => (encodeError = e instanceof Error ? e : new Error(String(e))),
  });

  try {
    await output.start();
    encoder.configure(config);
    const keyEvery = Math.max(1, Math.round(o.fps * 2));
    const renderShare = seamless && total > renderN ? 0.7 : 0.97;
    for (let i = 0; i < renderN; i++) {
      checkAbort(o.signal);
      if (encodeError) throw encodeError;
      off.draw(seamless ? i / loopN : (i * dt) / loopDuration(ws.animation));
      const frame = new VideoFrame(off.canvas, { timestamp: Math.round(i * dt * 1e6), duration: Math.round(dt * 1e6), alpha: "discard" });
      encoder.encode(frame, { keyFrame: i % keyEvery === 0 });
      frame.close();
      while (encoder.encodeQueueSize > 6) await new Promise((r) => setTimeout(r, 4));
      if (i % 2 === 0) {
        o.onProgress?.((i / renderN) * renderShare, `Drawing frame ${i + 1} of ${renderN}`);
        await breathe();
      }
    }
    await encoder.flush();
    if (encodeError) throw encodeError;

    // A browser can hold about 2 GB in one file; check before writing a long one into memory.
    if (!writable) {
      const loopBytes = packets.reduce((n, p) => n + p.packet.byteLength, 0);
      const projected = (loopBytes / packets.length) * total;
      if (projected > 1.9e9) {
        throw new Error(`That video would be about ${(projected / 1e9).toFixed(1)} GB, more than this browser can hold at once. Choose a shorter length or smaller size${canStreamToDisk() ? "" : ", or use Chrome or Edge, which can save long videos straight to disk"}.`);
      }
    }

    // Write the packets, repeating the loop until the length is filled.
    let written = 0;
    for (let rep = 0; written < total; rep++) {
      for (let k = 0; k < packets.length && written < total; k++) {
        checkAbort(o.signal);
        const { packet, meta } = packets[k];
        const ts = (rep * renderN + k) * dt;
        await source.add(packet.clone({ timestamp: ts, duration: dt }), rep === 0 ? meta : undefined);
        written++;
        if (written % 120 === 0) {
          o.onProgress?.(renderShare + (written / total) * (1 - renderShare - 0.02), `Writing ${Math.round(ts)} of ${Math.round(o.seconds)} seconds`);
          await breathe();
        }
      }
    }
    o.onProgress?.(0.99, "Finishing the file");
    await output.finalize();
    return writable ? null : new Blob([(target as BufferTarget).buffer!], { type: `video/${o.format}` });
  } catch (e) {
    await output.cancel().catch(() => {});
    throw e;
  } finally {
    if (encoder.state !== "closed") encoder.close();
    off.dispose();
  }
}

// ——— GIF ———

/** Grabs pixels from the WebGL canvas through a 2D canvas. */
function reader(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  return (src: HTMLCanvasElement) => {
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(src, 0, 0);
    return ctx.getImageData(0, 0, w, h).data;
  };
}

type FrameOpts = { w: number; h: number; fps: number; signal?: AbortSignal; onProgress?: Progress };

/** One seamless loop as an endlessly repeating GIF. One shared palette keeps colors from flickering. */
export async function exportGif(ws: Workspace, image: LoadedImage | null, o: FrameOpts) {
  const n = loopFrames(ws, o.fps);
  const off = await createOffline(ws, image, o.w, o.h, { transparent: false });
  const read = reader(o.w, o.h);
  try {
    // Build the palette from frames spread across the loop.
    const samples = 6;
    const pool = new Uint8ClampedArray(o.w * o.h * 4 * samples);
    for (let s = 0; s < samples; s++) {
      off.draw(s / samples);
      pool.set(read(off.canvas), s * o.w * o.h * 4);
    }
    const palette = quantize(pool, 256);
    const gif = GIFEncoder();
    // GIF delays are in hundredths of a second.
    const delay = Math.round(100 / o.fps) * 10;
    for (let i = 0; i < n; i++) {
      checkAbort(o.signal);
      off.draw(i / n);
      const index = applyPalette(read(off.canvas), palette);
      gif.writeFrame(index, o.w, o.h, { palette: i === 0 ? palette : undefined, delay, repeat: 0 });
      o.onProgress?.((i + 1) / n, `Frame ${i + 1} of ${n}`);
      await breathe();
    }
    gif.finish();
    return new Blob([gif.bytes() as BlobPart], { type: "image/gif" });
  } finally {
    off.dispose();
  }
}

// ——— PNG sequence ———

/** One loop as numbered PNGs in a zip, keeping transparency, for After Effects, Premiere or Resolve. */
export async function exportPngSequence(ws: Workspace, image: LoadedImage | null, o: FrameOpts & { base: string }) {
  const n = loopFrames(ws, o.fps);
  const off = await createOffline(ws, image, o.w, o.h);
  const files: Zippable = {};
  const pad = String(n).length < 4 ? 4 : String(n).length;
  try {
    for (let i = 0; i < n; i++) {
      checkAbort(o.signal);
      off.draw(i / n);
      const blob = await new Promise<Blob | null>((res) => off.canvas.toBlob(res, "image/png"));
      if (!blob) throw new Error("This browser couldn't make the PNG frames. Try a smaller size.");
      // PNGs are already compressed, so they're stored as they are.
      files[`${o.base}_${String(i).padStart(pad, "0")}.png`] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }];
      o.onProgress?.(((i + 1) / n) * 0.95, `Frame ${i + 1} of ${n}`);
    }
    o.onProgress?.(0.97, "Zipping");
    await breathe();
    const data = zipSync(files, { level: 0 });
    return new Blob([data as BlobPart], { type: "application/zip" });
  } finally {
    off.dispose();
  }
}
