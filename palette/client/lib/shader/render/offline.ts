import { ShaderRenderer } from "../engine/renderer";
import { buildUniforms, loopDuration } from "../engine/uniforms";
import { drawMask, loadFont, type LoadedImage } from "../engine/mask";
import { surfaceFor, surfaceUniforms } from "../engine/surface";
import { aspectRatio } from "../params";
import { presetById } from "../presets";
import type { Workspace } from "../types";

/** Long-side sizes offered for export. */
export const SIZES = [
  { id: "1080", label: "HD", long: 1920 },
  { id: "1440", label: "QHD", long: 2560 },
  { id: "4k", label: "4K", long: 3840 },
] as const;
export type SizeId = (typeof SIZES)[number]["id"];

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

/** Pixel size for an export, keeping the preview's aspect ratio. Sides are even, as video needs. */
export function exportSize(ws: Workspace, long: number) {
  const r = aspectRatio(ws.preview);
  return r >= 1 ? { w: even(long), h: even(long / r) } : { w: even(long * r), h: even(long) };
}

/** Frames in one seamless loop at the given rate. Time is stretched a hair so the loop closes on a whole frame. */
export const loopFrames = (ws: Workspace, fps: number) => Math.max(2, Math.round(loopDuration(ws.animation) * fps));

export type Offline = {
  canvas: HTMLCanvasElement;
  /** Render the moment `phase` (0–1 through the loop). The pixels stay readable until the next draw. */
  draw: (phase: number) => void;
  dispose: () => void;
};

/**
 * A hidden renderer at any size, separate from the preview, so exports are
 * drawn frame by frame at full quality no matter how fast this computer is.
 */
export async function createOffline(ws: Workspace, image: LoadedImage | null, w: number, h: number, opts: { transparent?: boolean } = {}): Promise<Offline> {
  const preset = presetById(ws.presetId);
  const canvas = document.createElement("canvas");
  const r = new ShaderRenderer(canvas, { preserveDrawingBuffer: true });
  if (r.error) throw new Error(r.error);
  const gl = canvas.getContext("webgl2");
  const max = gl ? Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), ...(gl.getParameter(gl.MAX_VIEWPORT_DIMS) as number[])) : 4096;
  if (w > max || h > max) {
    r.dispose();
    throw new Error(`This computer's graphics can draw up to ${max} pixels a side. Choose a smaller size.`);
  }
  r.resize(w, h);

  const surface = surfaceFor(ws, image);
  if (surface.mask) {
    if (surface.mask.kind === "type") await loadFont(surface.mask.type.font, surface.mask.type.weight);
    const m = document.createElement("canvas");
    drawMask(m, w, h, surface.mask);
    r.setTexture("u_mask", m, 1);
  }
  r.setTexture("u_img", image?.canvas ?? null, image?.id ?? 0);

  const transparent = opts.transparent ?? ws.preview.transparent;
  const extra = surfaceUniforms(surface, ws.params, w, h);
  return {
    canvas,
    draw(phase) {
      const ok = r.render(preset.look, ws.params.advanced.precision, {
        ...buildUniforms({ preset, params: ws.params, animation: ws.animation, phase, transparent, pointer: null, size: { w, h } }),
        ...extra,
      });
      if (!ok) throw new Error(r.error ?? "The shader couldn't be drawn.");
    },
    dispose: () => r.dispose(),
  };
}

/** Whether this browser can write straight to a file on disk, for long videos. */
export const canStreamToDisk = () => typeof (window as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker === "function";
