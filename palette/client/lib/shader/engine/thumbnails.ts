import { useSyncExternalStore } from "react";
import { defaultAnimation, defaultParams } from "../params";
import { presetById } from "../presets";
import type { SavedShader, ShaderPreset } from "../types";
import { drawMask, loadFont, type LoadedImage } from "./mask";
import { ShaderRenderer } from "./renderer";
import { surfaceFor, surfaceUniforms } from "./surface";
import { buildUniforms, phaseAt } from "./uniforms";

/**
 * Preset thumbnails, rendered by the real engine one at a time in a single
 * hidden canvas and kept as images, so the browser never runs dozens of live
 * shaders at once.
 */
const W = 440;
const H = 330;
const cache = new Map<string, string>();
const listeners = new Set<() => void>();
const queue: ShaderPreset[] = [];
let renderer: ShaderRenderer | null = null;
let scheduled = false;

const later = (fn: () => void) => ("requestIdleCallback" in window ? window.requestIdleCallback(fn, { timeout: 200 }) : setTimeout(fn, 16));

function pump() {
  scheduled = false;
  const preset = queue.shift();
  if (!preset) {
    // Free the GPU context once the queue is empty.
    renderer?.dispose();
    renderer = null;
    return;
  }
  if (!cache.has(preset.id)) {
    if (!renderer) {
      const canvas = document.createElement("canvas");
      renderer = new ShaderRenderer(canvas, { preserveDrawingBuffer: true });
      renderer.resize(W, H);
    }
    const params = defaultParams(preset);
    const ok = renderer.render(
      preset.look,
      "highp",
      buildUniforms({ preset, params, animation: defaultAnimation(), phase: 0.12, transparent: false, size: { w: W, h: H } }),
    );
    if (ok) {
      cache.set(preset.id, renderer.canvas.toDataURL("image/jpeg", 0.86));
      listeners.forEach((l) => l());
    }
  }
  if (queue.length && !scheduled) {
    scheduled = true;
    later(pump);
  } else if (!queue.length) {
    later(pump);
  }
}

function request(preset: ShaderPreset) {
  if (cache.has(preset.id) || queue.some((q) => q.id === preset.id)) return;
  queue.push(preset);
  if (!scheduled) {
    scheduled = true;
    later(pump);
  }
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The preset's rendered thumbnail, or null while it is being made. */
export function useThumbnail(preset: ShaderPreset) {
  const src = useSyncExternalStore(subscribe, () => cache.get(preset.id) ?? null);
  if (!src) request(preset);
  return src;
}

// ——— Moving thumbnails ———
// One shared renderer draws every visible card in turn and copies the frame into
// that card's own 2D canvas, so 40 cards never need 40 graphics contexts.

/** Draws one frame of a card at w × h, `seconds` into its motion. */
type DrawCard = (r: ShaderRenderer, w: number, h: number, seconds: number) => boolean;
type LiveCard = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; draw: DrawCard; visible: boolean };
const cards = new Set<LiveCard>();
const FPS = 24;
/** Thumbnails play their loop at twice the preset's normal speed. */
const SPEEDUP = 2;
let liveRenderer: ShaderRenderer | null = null;
let raf = 0;
let lastDraw = 0;
const t0 = performance.now();

function tick(now: number) {
  raf = requestAnimationFrame(tick);
  if (now - lastDraw < 1000 / FPS - 2 || document.hidden) return;
  lastDraw = now;
  const visible = [...cards].filter((c) => c.visible && c.canvas.width > 1);
  if (!visible.length) return;
  if (!liveRenderer) liveRenderer = new ShaderRenderer(document.createElement("canvas"));
  const seconds = ((now - t0) / 1000) * SPEEDUP;
  for (const c of visible) {
    const { width: w, height: h } = c.canvas;
    if (liveRenderer.canvas.width !== w || liveRenderer.canvas.height !== h) liveRenderer.resize(w, h);
    const ok = c.draw(liveRenderer, w, h, seconds);
    // Copy in the same task, before the browser clears the WebGL buffer.
    if (ok) {
      c.ctx.clearRect(0, 0, w, h);
      c.ctx.drawImage(liveRenderer.canvas, 0, 0);
      c.canvas.dataset.live = "1";
    }
  }
}

const paramCache = new Map<string, ReturnType<typeof defaultParams>>();
const paramsFor = (p: ShaderPreset) => {
  let v = paramCache.get(p.id);
  if (!v) paramCache.set(p.id, (v = defaultParams(p)));
  return v;
};

function stopIfIdle() {
  if (cards.size) return;
  cancelAnimationFrame(raf);
  raf = 0;
  liveRenderer?.dispose();
  liveRenderer = null;
}

/** Animate a preset's card while it's on screen. Returns a function that stops it. */
export function animateThumbnail(canvas: HTMLCanvasElement, preset: ShaderPreset) {
  if (!preset.animated) return () => {};
  const anim = defaultAnimation();
  return animateCard(canvas, 2, (r, w, h, seconds) => {
    clearSurface(r);
    return r.render(
      preset.look,
      "highp",
      buildUniforms({ preset, params: paramsFor(preset), animation: anim, phase: phaseAt(seconds, anim), transparent: false, size: { w, h } }),
    );
  });
}

let nextMask = 1;
const clearSurface = (r: ShaderRenderer) => {
  r.keepTexture("u_mask", null, 0);
  r.keepTexture("u_img", null, 0);
};

/** Animate a saved shader's card with its own colors, motion, text, shape or photo. */
export function animateSaved(canvas: HTMLCanvasElement, item: Pick<SavedShader, "presetId" | "params" | "animation" | "preview" | "mode" | "modeSettings">, image: LoadedImage | null) {
  const preset = presetById(item.presetId);
  const { params, animation } = item;
  const surface = surfaceFor(item, image);
  const transparent = item.preview.transparent && (preset.transparent || item.mode !== "background");
  const mask = surface.mask ? { canvas: document.createElement("canvas"), version: 0, stale: true } : null;
  let stopped = false;
  if (surface.mask?.kind === "type") {
    // Drawn with the fallback face first, again once the real one is ready.
    loadFont(surface.mask.type.font, surface.mask.type.weight).then(() => mask && (mask.stale = true));
  }
  const stop = animateCard(canvas, 1.5, (r, w, h, seconds) => {
    if (stopped) return false;
    clearSurface(r);
    if (mask) {
      if (mask.stale || mask.canvas.width !== w || mask.canvas.height !== h) {
        r.dropTexture("u_mask", mask.version);
        drawMask(mask.canvas, w, h, surface.mask!);
        mask.version = nextMask++;
        mask.stale = false;
      }
      r.keepTexture("u_mask", mask.canvas, mask.version);
    }
    if (image) r.keepTexture("u_img", image.canvas, image.id);
    return r.render(preset.look, params.advanced.precision, {
      ...buildUniforms({ preset, params, animation, phase: phaseAt(seconds, animation), transparent, size: { w, h } }),
      ...surfaceUniforms(surface, params, w, h),
    });
  });
  return () => {
    stopped = true;
    stop();
    if (mask) liveRenderer?.dropTexture("u_mask", mask.version);
  };
}

/** Draw a card's canvas while it's on screen. Returns a function that stops it. */
function animateCard(canvas: HTMLCanvasElement, maxDpr: number, draw: DrawCard) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return () => {};
  const card: LiveCard = { canvas, ctx, draw, visible: false };
  cards.add(card);
  const io = new IntersectionObserver(([e]) => (card.visible = e.isIntersecting), { rootMargin: "40px" });
  io.observe(canvas);
  const ro = new ResizeObserver(([e]) => {
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    canvas.width = Math.max(1, Math.round(e.contentRect.width * dpr));
    canvas.height = Math.max(1, Math.round(e.contentRect.height * dpr));
  });
  ro.observe(canvas);
  if (!raf) raf = requestAnimationFrame(tick);
  return () => {
    io.disconnect();
    ro.disconnect();
    cards.delete(card);
    stopIfIdle();
  };
}
