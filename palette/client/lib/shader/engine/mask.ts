import { ensureFontLoaded, findFont } from "../../brand/fonts";
import type { ImageSettings, ShapeKind, ShapeSettings, TypeSettings } from "../types";

/**
 * Text and shape masks, drawn with Canvas 2D at the exact size of the shader
 * canvas (white = inside). Sizes are relative to the canvas, so a 4K export
 * matches the preview.
 */

export type MaskSpec = { kind: "type"; text: string; type: TypeSettings } | { kind: "shape"; shape: ShapeKind; opts: ShapeSettings };

const fontStack = (name: string) => findFont(name)?.stack ?? `'${name}', system-ui, sans-serif`;

/** Resolve once the family's stylesheet and the face at this weight are ready. */
export async function loadFont(name: string, weight: number) {
  if (typeof document === "undefined") return;
  ensureFontLoaded(name);
  const link = document.querySelector<HTMLLinkElement>(`link[data-brand-font="${name}"]`);
  if (link && !link.sheet) {
    await new Promise<void>((res) => {
      link.addEventListener("load", () => res(), { once: true });
      link.addEventListener("error", () => res(), { once: true });
      setTimeout(res, 4000);
    });
  }
  try {
    await document.fonts.load(`${weight} 64px '${name}'`);
  } catch {
    /* fall back to the stack */
  }
}

/** Edge softness uses a canvas shadow, which every current browser draws smoothly. */
export const SOFTNESS_SUPPORTED = true;

function drawType(ctx: CanvasRenderingContext2D, w: number, h: number, text: string, t: TypeSettings) {
  // Size is a maximum: long words shrink so they stay inside the frame.
  let px = (t.size / 100) * h;
  ctx.font = `${t.weight} ${px}px ${fontStack(t.font)}`;
  const widest = Math.max(...(text || " ").split("\n").map((l) => ctx.measureText(l).width + (t.letterSpacing / 1000) * px * Math.max(0, l.length - 1)));
  const room = w * 0.9;
  if (widest > room) px *= room / widest;
  ctx.font = `${t.weight} ${px}px ${fontStack(t.font)}`;
  ctx.textAlign = t.align;
  ctx.textBaseline = "middle";
  const spacing = (t.letterSpacing / 1000) * px;
  const canSpace = typeof (ctx as { letterSpacing?: unknown }).letterSpacing === "string";
  if (canSpace) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${spacing}px`;
  const lines = (text || " ").split("\n");
  const lead = (t.lineHeight / 100) * px;
  const x = (t.x / 100) * w;
  const y0 = (t.y / 100) * h - ((lines.length - 1) * lead) / 2;
  lines.forEach((line, i) => {
    const y = y0 + i * lead;
    if (canSpace || !spacing) {
      ctx.fillText(line, x, y);
      return;
    }
    // Manual letter spacing where the canvas can't do it.
    const widths = [...line].map((ch) => ctx.measureText(ch).width);
    const total = widths.reduce((a, b) => a + b, 0) + spacing * Math.max(0, widths.length - 1);
    let cx = t.align === "center" ? x - total / 2 : t.align === "right" ? x - total : x;
    ctx.textAlign = "left";
    [...line].forEach((ch, j) => {
      ctx.fillText(ch, cx, y);
      cx += widths[j] + spacing;
    });
    ctx.textAlign = t.align;
  });
}

function shapePath(ctx: CanvasRenderingContext2D, kind: ShapeKind, rw: number, rh: number, o: ShapeSettings) {
  const r = (Math.min(rw, rh) * o.radius) / 100;
  const poly = (pts: [number, number][]) => {
    // Rounded corners with arcTo; radius 0 gives sharp corners.
    const n = pts.length;
    const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const start = mid(pts[n - 1], pts[0]);
    ctx.moveTo(start[0], start[1]);
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const next = pts[(i + 1) % n];
      ctx.arcTo(p[0], p[1], next[0], next[1], r * 0.6);
    }
    ctx.closePath();
  };
  switch (kind) {
    case "rectangle":
      ctx.rect(-rw, -rh, rw * 2, rh * 2);
      break;
    case "rounded":
      ctx.roundRect(-rw, -rh, rw * 2, rh * 2, Math.max(r, Math.min(rw, rh) * 0.05));
      break;
    case "circle": {
      const c = Math.min(rw, rh);
      ctx.arc(0, 0, c, 0, Math.PI * 2);
      break;
    }
    case "ellipse":
      ctx.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
      break;
    case "triangle":
      poly([
        [0, -rh],
        [rw, rh],
        [-rw, rh],
      ]);
      break;
    case "polygon": {
      const n = Math.max(3, Math.round(o.sides));
      poly(Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        return [Math.cos(a) * rw, Math.sin(a) * rh] as [number, number];
      }));
      break;
    }
    case "star": {
      const n = Math.max(3, Math.round(o.sides));
      const inner = Math.max(0.1, o.inner / 100);
      poly(Array.from({ length: n * 2 }, (_, i) => {
        const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
        const k = i % 2 ? inner : 1;
        return [Math.cos(a) * rw * k, Math.sin(a) * rh * k] as [number, number];
      }));
      break;
    }
    case "blob": {
      const pts = 8;
      const rad = (i: number) => 1 + 0.2 * Math.sin(i * 2.3 + 0.6) + 0.12 * Math.cos(i * 3.7);
      const at = (i: number): [number, number] => {
        const a = (i / pts) * Math.PI * 2;
        return [Math.cos(a) * rw * rad(i), Math.sin(a) * rh * rad(i)];
      };
      const first = at(0);
      const last = at(pts - 1);
      ctx.moveTo((first[0] + last[0]) / 2, (first[1] + last[1]) / 2);
      for (let i = 0; i < pts; i++) {
        const p = at(i);
        const q = at((i + 1) % pts);
        ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
      }
      ctx.closePath();
      break;
    }
    case "ring": {
      const inner = Math.max(0.05, Math.min(0.95, o.inner / 100));
      ctx.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
      ctx.ellipse(0, 0, rw * inner, rh * inner, 0, Math.PI * 2, 0, true);
      break;
    }
  }
}

function drawShape(ctx: CanvasRenderingContext2D, w: number, h: number, kind: ShapeKind, o: ShapeSettings) {
  const base = (Math.min(w, h) * o.size) / 200;
  const ratio = Math.max(0.2, o.proportion / 100);
  const rw = base * Math.sqrt(ratio);
  const rh = base / Math.sqrt(ratio);
  const soft = (base * o.softness) / 100;
  // Soft edges: draw the shape far off the canvas and let its blurred shadow land in place.
  const shift = soft > 0 ? w * 4 : 0;
  ctx.save();
  if (soft > 0) {
    ctx.shadowColor = "#fff";
    ctx.shadowBlur = soft * 2;
    ctx.shadowOffsetX = shift;
  }
  ctx.translate((o.x / 100) * w - shift, (o.y / 100) * h);
  ctx.rotate((o.rotation * Math.PI) / 180);
  ctx.beginPath();
  shapePath(ctx, kind, rw, rh, o);
  ctx.fill("evenodd");
  ctx.restore();
}

/** Draw the mask into `canvas` at w × h. */
export function drawMask(canvas: HTMLCanvasElement, w: number, h: number, spec: MaskSpec) {
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#fff";
  if (spec.kind === "type") drawType(ctx, w, h, spec.text, spec.type);
  else drawShape(ctx, w, h, spec.shape, spec.opts);
}

/** Largest side kept for uploads, to bound GPU memory. */
const MAX_SIDE = 4096;

/** `id` is unique per upload, so a replaced image always reaches the GPU. */
/** `storeId` names the original file in IndexedDB, so saved shaders can bring it back. */
export type LoadedImage = { id: number; storeId: string; blob: Blob; canvas: HTMLCanvasElement; width: number; height: number; name: string; url: string };
let nextImageId = 1;

/** What the file pickers offer; matches the check in loadImage. */
export const IMAGE_ACCEPT = "image/png,image/jpeg,image/webp,image/svg+xml,image/gif,image/avif";

/**
 * Decode an upload (PNG, JPEG, WebP, GIF's first frame, or SVG) into a canvas.
 * SVG is drawn as an image, so any scripts inside it never run.
 */
export async function loadImage(file: Blob, name = (file as File).name ?? "image", storeId?: string): Promise<LoadedImage> {
  if (!/^image\/(png|jpe?g|webp|gif|svg\+xml|avif)$/i.test(file.type)) throw new Error("Use a PNG, JPEG, WebP or SVG image.");
  if (file.size > 40 * 1024 * 1024) throw new Error("That image is over 40 MB. Try a smaller version.");
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  try {
    await img.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error("That image couldn't be opened. Try saving it as PNG or JPEG.");
  }
  let w = img.naturalWidth || 1600;
  let h = img.naturalHeight || 1600;
  const k = Math.min(1, MAX_SIDE / Math.max(w, h));
  w = Math.round(w * k);
  h = Math.round(h * k);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(img, 0, 0, w, h);
  return { id: nextImageId++, storeId: storeId ?? `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, blob: file, canvas, width: w, height: h, name, url };
}

/** Where the image sits in screen space (0–1, from the bottom left), for the shader. */
export function imageRect(img: { width: number; height: number }, cw: number, ch: number, s: ImageSettings): [number, number, number, number] {
  const ia = img.width / img.height;
  const ca = cw / ch;
  let w = 1;
  let h = 1;
  if (s.fit === "cover") {
    if (ia > ca) w = ia / ca;
    else h = ca / ia;
  } else if (s.fit === "contain") {
    if (ia > ca) h = ca / ia;
    else w = ia / ca;
  }
  w *= s.zoom;
  h *= s.zoom;
  return [0.5 - w / 2 + s.x / 100, 0.5 - h / 2 - s.y / 100, w, h];
}
