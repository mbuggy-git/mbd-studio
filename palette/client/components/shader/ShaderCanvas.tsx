import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ShaderRenderer } from "../../lib/shader/engine/renderer";
import { buildUniforms, loopDuration, phaseAt } from "../../lib/shader/engine/uniforms";
import { drawMask, loadFont } from "../../lib/shader/engine/mask";
import { surfaceUniforms, type Surface } from "../../lib/shader/engine/surface";
import type { AnimationSettings, ShaderParams, ShaderPreset } from "../../lib/shader/types";

export type { Surface };

type Props = {
  preset: ShaderPreset;
  params: ShaderParams;
  animation: AnimationSettings;
  /** Animated preview (as opposed to a still). */
  animate: boolean;
  playing: boolean;
  transparent: boolean;
  /** 0–1 pointer position for mouse-following presets. */
  pointer?: { x: number; y: number } | null;
  /** Change this to start the animation over. */
  restartKey?: number;
  /** Cap on device pixels per CSS pixel, to keep big previews smooth. */
  maxDpr?: number;
  /** Reports loop progress (0–1) each frame, for a progress bar. */
  onProgress?: (phase: number) => void;
  surface?: Surface;
  /** Jump to a point in the loop (0–1). Change `n` to apply the same point again. */
  seek?: { phase: number; n: number } | null;
  className?: string;
  style?: CSSProperties;
};

/**
 * A live WebGL canvas for one shader. Settings change uniforms only; the
 * renderer and its programs stay put. Animation pauses when the canvas is off
 * screen or the tab is hidden.
 */
export function ShaderCanvas({ preset, params, animation, animate, playing, transparent, pointer = null, restartKey = 0, maxDpr = 2, onProgress, surface, seek, className = "", style }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<ShaderRenderer | null>(null);
  const elapsedRef = useRef(0);
  const visibleRef = useRef(true);
  const [error, setError] = useState<string | null>(null);
  const maskCanvas = useRef<HTMLCanvasElement | null>(null);
  const maskVersion = useRef(0);
  const [size, setSize] = useState({ w: 0, h: 0 });
  // Render scale drops on slow computers so motion stays smooth; CSS size never changes.
  const quality = useRef({ scale: 1, css: { w: 0, h: 0 }, slow: 0, fast: 0 });

  // Latest props for the animation loop, without restarting it.
  const live = useRef({ preset, params, animation, animate, playing, transparent, pointer, onProgress, surface });
  live.current = { preset, params, animation, animate, playing, transparent, pointer, onProgress, surface };

  // Snapshot of the current frame: draws, then reads the pixels in the same task
  // (WebGL clears the buffer once a frame is shown). Used by image export.
  useEffect(() => {
    const c = canvasRef.current as (HTMLCanvasElement & { snapshot?: (type?: string, quality?: number) => string; drawNow?: () => void }) | null;
    if (!c) return;
    c.snapshot = (type = "image/png", quality = 0.92) => {
      draw();
      return c.toDataURL(type, quality);
    };
    c.drawNow = () => draw();
    return () => {
      delete c.snapshot;
      delete c.drawNow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const draw = () => {
    const r = rendererRef.current;
    const c = canvasRef.current;
    if (!r || !c) return;
    const { preset: pr, params: pa, animation: an, transparent: tr, pointer: po, animate: am, surface: sf } = live.current;
    const phase = am ? phaseAt(elapsedRef.current, an) : 0.12;
    const img = sf?.image ?? null;
    r.setTexture("u_img", img?.canvas ?? null, img?.id ?? 0);
    if (!sf?.mask) r.setTexture("u_mask", null, -2);
    const extra = surfaceUniforms(sf, pa, c.width, c.height);
    // The moment on screen, so a still export can match it.
    c.dataset.phase = String(phase);
    const ok = r.render(pr.look, pa.advanced.precision, { ...buildUniforms({ preset: pr, params: pa, animation: an, phase, transparent: tr, pointer: po, size: { w: c.width, h: c.height } }), ...extra });
    if (!ok && r.error) setError(r.error);
    live.current.onProgress?.(am ? phase - Math.floor(phase) : 0);
  };

  // Create the renderer once.
  useEffect(() => {
    const canvas = canvasRef.current!;
    const r = new ShaderRenderer(canvas);
    rendererRef.current = r;
    if (r.error) setError(r.error);
    r.onRestore = () => {
      setError(r.error);
      draw();
    };
    const ro = new ResizeObserver(([entry]) => {
      quality.current.css = { w: entry.contentRect.width, h: entry.contentRect.height };
      applySize();
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(([entry]) => (visibleRef.current = entry.isIntersecting));
    io.observe(canvas);
    return () => {
      ro.disconnect();
      io.disconnect();
      r.dispose(false);
      rendererRef.current = null;
      // Hand the GPU context back once the canvas has really left the page.
      setTimeout(() => {
        if (!canvas.isConnected) canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
      }, 0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maxDpr]);

  const applySize = () => {
    const r = rendererRef.current;
    const c = canvasRef.current;
    if (!r || !c) return;
    const q = quality.current;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr) * q.scale;
    r.resize(q.css.w * dpr, q.css.h * dpr);
    setSize({ w: c.width, h: c.height });
    draw();
  };

  // Animation loop: advances time only while playing, visible and the tab is in front.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const { animate: am, playing: pl } = live.current;
      if (am && pl && visibleRef.current && !document.hidden) {
        elapsedRef.current += dt;
        draw();
        // Over ~40 frames, step the render scale down when frames run long, back up when there's room.
        const q = quality.current;
        if (dt > 0.026) q.slow++;
        else if (dt < 0.018) q.fast++;
        if (q.slow + q.fast >= 40) {
          if (q.slow > 24 && q.scale > 0.5) q.scale = Math.max(0.5, q.scale - 0.15);
          else if (q.fast > 36 && q.scale < 1) q.scale = Math.min(1, q.scale + 0.1);
          else q.slow = q.fast = 0;
          if (q.slow || q.fast) {
            q.slow = q.fast = 0;
            applySize();
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    elapsedRef.current = 0;
  }, [restartKey, preset.id]);

  useEffect(() => {
    if (!seek) return;
    elapsedRef.current = seek.phase * loopDuration(animation);
    draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seek?.phase, seek?.n]);

  // Redraw the mask when the text, shape or canvas size changes; wait for the font first.
  const mask = surface?.mask ?? null;
  const maskKey = mask ? JSON.stringify(mask) : "";
  useEffect(() => {
    if (!mask || !size.w) return;
    let cancelled = false;
    const paint = () => {
      if (cancelled || !rendererRef.current) return;
      if (!maskCanvas.current) maskCanvas.current = document.createElement("canvas");
      drawMask(maskCanvas.current, size.w, size.h, mask);
      maskVersion.current += 1;
      rendererRef.current.setTexture("u_mask", maskCanvas.current, maskVersion.current);
      draw();
    };
    if (mask.kind === "type") {
      paint(); // draw now with the fallback face, again once the real one is ready
      loadFont(mask.type.font, mask.type.weight).then(paint);
    } else paint();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maskKey, size.w, size.h]);

  // Redraw on any change while still or paused.
  useEffect(() => {
    draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, params, animation, animate, playing, transparent, pointer, restartKey, surface]);

  return (
    <div className={`${/\b(absolute|fixed)\b/.test(className) ? "" : "relative "}${className}`} style={style}>
      <canvas ref={canvasRef} data-shader-canvas="" className="block h-full w-full" aria-hidden="true" />
      {error && (
        <div role="alert" className="absolute inset-0 flex items-center justify-center bg-[var(--sp-night)] p-ds-lg text-center font-caption text-caption text-[var(--sp-paper)]">
          {error}
        </div>
      )}
    </div>
  );
}
