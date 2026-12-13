import { useSyncExternalStore } from "react";
import { defaultAnimation, defaultParams } from "../params";
import type { ShaderPreset } from "../types";
import { ShaderRenderer } from "./renderer";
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

type LiveCard = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; preset: ShaderPreset; visible: boolean };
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
  const anim = defaultAnimation();
  const seconds = ((now - t0) / 1000) * SPEEDUP;
  for (const c of visible) {
    const { width: w, height: h } = c.canvas;
    if (liveRenderer.canvas.width !== w || liveRenderer.canvas.height !== h) liveRenderer.resize(w, h);
    const ok = liveRenderer.render(
      c.preset.look,
      "highp",
      buildUniforms({ preset: c.preset, params: paramsFor(c.preset), animation: anim, phase: phaseAt(seconds, anim), transparent: false, size: { w, h } }),
    );
    // Copy in the same task, before the browser clears the WebGL buffer.
    if (ok) {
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

/** Animate a card's canvas while it's on screen. Returns a function that stops it. */
export function animateThumbnail(canvas: HTMLCanvasElement, preset: ShaderPreset) {
  const ctx = canvas.getContext("2d");
  if (!ctx || !preset.animated) return () => {};
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return () => {};
  const card: LiveCard = { canvas, ctx, preset, visible: false };
  cards.add(card);
  const io = new IntersectionObserver(([e]) => (card.visible = e.isIntersecting), { rootMargin: "40px" });
  io.observe(canvas);
  const ro = new ResizeObserver(([e]) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
