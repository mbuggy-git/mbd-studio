import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent } from "react";
import { Expand, Eye, Info, Keyboard, Minimize, MousePointer2, Pause, Play, RotateCcw, Upload } from "lucide-react";
import { aspectRatio, defaultParams } from "../../lib/shader/params";
import type { AspectId, PreviewSettings, ShaderPreset, Workspace } from "../../lib/shader/types";
import { ShaderCanvas, type Surface } from "./ShaderCanvas";
import { IMAGE_ACCEPT, type LoadedImage } from "../../lib/shader/engine/mask";
import { surfaceFor } from "../../lib/shader/engine/surface";
import { loopDuration as loopLength } from "../../lib/shader/engine/uniforms";
import { Collapsible, useStacked } from "./ui";

type Props = {
  workspace: Workspace;
  preset: ShaderPreset;
  image: LoadedImage | null;
  imageError: string | null;
  onImage: (file: File) => void;
  onPreviewChange: (p: PreviewSettings) => void;
};

type Surround = "studio" | "light" | "dark";
type Guide = "none" | "thirds" | "safe" | "center";

const ASPECTS: { id: AspectId; w: number; h: number }[] = [
  { id: "1:1", w: 1, h: 1 },
  { id: "16:9", w: 16, h: 9 },
  { id: "9:16", w: 9, h: 16 },
  { id: "4:5", w: 4, h: 5 },
  { id: "3:2", w: 3, h: 2 },
  { id: "custom", w: 5, h: 4 },
];

const MODE_LABEL: Record<Workspace["mode"], string> = { background: "Background", image: "Image", typography: "Typography", shape: "Shape" };


const PAD = 24;

const isTyping = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
};

export function PreviewStage({ workspace, preset, image, imageError, onImage, onPreviewChange }: Props) {
  const { animation, preview, mode, modeSettings } = workspace;
  const shellRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const stacked = useStacked();
  const [fullscreen, setFullscreen] = useState(false);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const [surround, setSurround] = useState<Surround>("studio");
  const [guide, setGuide] = useState<Guide>("none");
  const [comparing, setComparing] = useState(false);
  const [restartKey, setRestartKey] = useState(0);
  const [seek, setSeek] = useState<{ phase: number; n: number } | null>(null);
  const [scrub, setScrub] = useState(0);
  const progressRef = useRef<HTMLDivElement>(null);
  const scrubRef = useRef<HTMLInputElement>(null);
  const onProgress = (ph: number) => {
    if (progressRef.current) progressRef.current.style.transform = `scaleX(${ph})`;
    if (scrubRef.current && document.activeElement !== scrubRef.current) scrubRef.current.value = String(Math.round(ph * 1000));
  };

  const params = comparing ? defaultParams(preset) : workspace.params;
  const ratio = aspectRatio(preview);
  const animate = preview.animated && preset.animated;
  const playing = animate && preview.playing;
  const transparentOk = preset.transparent || mode !== "background";
  const transparent = preview.transparent && transparentOk;
  const mouseOk = preset.mouse && animation.followMouse;
  const loopDuration = loopLength(animation);
  const set = (patch: Partial<PreviewSettings>) => onPreviewChange({ ...preview, ...patch });

  // Stage height follows the chosen ratio so wide formats don't float in empty space.
  const pad = stacked && !fullscreen ? 6 : PAD;
  const availW = Math.max(0, stage.w - pad * 2);
  // Pinned on tablet and phone: a shorter stage so the settings below stay in view.
  const stageH = fullscreen
    ? stage.h
    : stacked
      ? Math.round(Math.min(window.innerHeight * 0.5, Math.max(160, availW / ratio + pad * 2)))
      : Math.round(Math.min(880, Math.max(480, availW / ratio + PAD * 2)));
  const availH = Math.max(0, stageH - pad * 2);
  let boxW = availW;
  let boxH = boxW / ratio;
  if (boxH > availH) {
    boxH = availH;
    boxW = boxH * ratio;
  }
  const box = { w: Math.floor(boxW), h: Math.floor(boxH) };

  const outW = preview.aspect === "custom" ? preview.customW : ratio >= 1 ? 1920 : Math.round(1920 * ratio);
  const outH = preview.aspect === "custom" ? preview.customH : ratio >= 1 ? Math.round(1920 / ratio) : 1920;

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setStage({ w: entry.contentRect.width, h: entry.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === shellRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void shellRef.current?.requestFullscreen?.();
  };

  // Shortcuts: Space = play/pause, F = full screen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === " " && animate && (e.target as HTMLElement)?.tagName !== "BUTTON") {
        e.preventDefault();
        onPreviewChange({ ...preview, playing: !preview.playing });
      } else if (e.key === "f" || e.key === "F") {
        toggleFullscreen();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [animate, preview, onPreviewChange]);

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!mouseOk) return;
    const r = e.currentTarget.getBoundingClientRect();
    setPointer({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height });
  };

  const compareKey = (e: ReactKeyboardEvent<HTMLButtonElement>, on: boolean) => {
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      setComparing(on);
    }
  };

  // What the shader is applied to in this mode.
  const surface = useMemo<Surface>(() => surfaceFor({ mode, modeSettings }, image), [mode, modeSettings, image]);


  return (
    <div
      ref={shellRef}
      data-fs={fullscreen}
      className="flex flex-col gap-ds-md rounded-xl border border-[var(--sp-line)] bg-[var(--sp-paper)] p-ds-md max-xl:order-1 max-xl:sticky max-xl:top-ds-sm max-xl:z-30 max-xl:gap-ds-sm max-xl:p-ds-sm max-xl:shadow-[0_12px_32px_-12px_rgba(60,30,20,0.45)] data-[fs=true]:static data-[fs=true]:h-screen data-[fs=true]:rounded-none data-[fs=true]:border-0 data-[fs=true]:p-ds-lg"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-ds-md px-ds-xs max-xl:justify-end">
        <div className="flex min-w-0 items-center gap-ds-md max-xl:hidden">
          <div className="flex -space-x-1.5" aria-hidden="true">
            {params.colors.map((c, i) => (
              <span key={i} data-index={i} className="h-6 w-6 rounded-full border-2 border-[var(--sp-paper)]" style={{ backgroundColor: c }} />
            ))}
          </div>
          <div className="flex min-w-0 flex-col">
            <p className="font-caption text-caption uppercase tracking-[0.2em] text-[var(--sp-mid)]">Live preview</p>
            <h2 className="truncate font-display text-[22px] font-semibold leading-tight tracking-[-0.015em] text-[var(--sp-dark)]">{preset.name}</h2>
          </div>
          <span className="rounded-full border border-[var(--sp-line)] bg-white px-ds-sm py-[2px] font-caption text-caption text-[var(--sp-dark)]">{MODE_LABEL[mode]}</span>
          <span className="font-caption text-caption tabular-nums text-[var(--sp-mid)]">
            {outW} × {outH}px
          </span>
        </div>
        <div data-squeeze className="flex items-center gap-ds-sm">
          <button
            type="button"
            aria-pressed={comparing}
            onPointerDown={() => setComparing(true)}
            onPointerUp={() => setComparing(false)}
            onPointerLeave={() => setComparing(false)}
            onKeyDown={(e) => compareKey(e, true)}
            onKeyUp={(e) => compareKey(e, false)}
            onBlur={() => setComparing(false)}
            title="Hold to see the original preset"
            className="ds-button select-none rounded-lg border border-[var(--sp-line)] bg-white px-ds-md text-[var(--sp-dark)] hover:border-[var(--sp-dark)] aria-pressed:border-[var(--sp-dark)] aria-pressed:bg-[var(--sp-dark)] aria-pressed:text-[var(--sp-paper)]"
          >
            <Eye className="h-4 w-4" />
            <span className="max-sm:hidden">Hold to compare</span>
            <span className="sm:hidden">Compare</span>
          </button>
          <button type="button" onClick={toggleFullscreen} className="ds-button rounded-lg border border-[var(--sp-line)] bg-white px-ds-md text-[var(--sp-dark)] hover:border-[var(--sp-dark)]">
            {fullscreen ? <Minimize className="h-4 w-4" /> : <Expand className="h-4 w-4" />}
            {fullscreen ? "Exit full screen" : "Full screen"}
          </button>
        </div>
      </div>

      {/* Stage */}
      <div
        ref={stageRef}
        data-surround={surround}
        className="relative flex w-full items-center justify-center overflow-hidden rounded-lg bg-[var(--sp-line)] transition-colors data-[surround=dark]:bg-[var(--sp-black)] data-[surround=light]:bg-white data-[fs=true]:min-h-0 data-[fs=true]:flex-1"
        data-fs={fullscreen}
        style={fullscreen ? undefined : { height: stageH }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{ backgroundImage: "radial-gradient(circle, rgba(105,68,55,0.25) 1px, transparent 1px)", backgroundSize: "18px 18px" }}
        />
        <div
          onPointerMove={onMove}
          onPointerLeave={() => setPointer(null)}
          className={`relative overflow-hidden rounded-md shadow-[0_30px_80px_-24px_rgba(60,30,20,0.6)] ring-1 ring-black/10 ${transparent ? "sp-checker" : ""}`}
          style={{ width: box.w, height: box.h, backgroundColor: transparent ? undefined : mode === "background" ? "#000000" : "var(--sp-black)", cursor: mouseOk ? "crosshair" : undefined }}
        >
          {(mode !== "image" || image) && (
            <ShaderCanvas
              preset={preset}
              params={params}
              animation={animation}
              animate={animate}
              playing={playing}
              transparent={transparent}
              pointer={mouseOk ? pointer : null}
              restartKey={restartKey}
              onProgress={onProgress}
              surface={surface}
              seek={seek}
              className="absolute inset-0"
            />
          )}

          {mode === "image" && !image && (
            <label className="group absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-ds-sm bg-[var(--sp-night)] px-ds-md text-center focus-within:outline-2 focus-within:-outline-offset-8 focus-within:outline-[var(--sp-line)]">
              <input
                type="file"
                accept={IMAGE_ACCEPT}
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = ""; // so the same file can be picked again
                  if (file) onImage(file);
                }}
              />
              <Upload className="h-8 w-8 text-[var(--sp-line)] transition-transform group-hover:-translate-y-1 motion-reduce:transition-none" />
              <p className="font-display text-[24px] font-semibold text-[var(--sp-paper)]">Upload an image to begin</p>
              <p className="max-w-xs font-caption text-caption text-[var(--sp-soft)]" role={imageError ? "alert" : undefined}>
                {imageError ?? "Click anywhere here to choose a picture. The shader works on your image."}
              </p>
            </label>
          )}

          {/* Guides */}
          {guide === "thirds" && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              <div className="absolute inset-y-0 left-1/3 w-px bg-white/60" />
              <div className="absolute inset-y-0 left-2/3 w-px bg-white/60" />
              <div className="absolute inset-x-0 top-1/3 h-px bg-white/60" />
              <div className="absolute inset-x-0 top-2/3 h-px bg-white/60" />
            </div>
          )}
          {guide === "safe" && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-[8%] rounded-sm border border-dashed border-white/70">
              <span className="absolute left-ds-xs top-ds-xs font-caption text-[10px] uppercase tracking-[0.16em] text-white/80">Safe area</span>
            </div>
          )}
          {guide === "center" && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              <div className="absolute inset-y-0 left-1/2 w-px bg-white/60" />
              <div className="absolute inset-x-0 top-1/2 h-px bg-white/60" />
              <div className="absolute left-1/2 top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/70" />
            </div>
          )}

          {/* Status chips */}
          <div className="pointer-events-none absolute right-ds-sm top-ds-sm flex items-center gap-ds-xs">
            {comparing && <span className="rounded-full bg-[var(--sp-paper)] px-ds-sm py-[3px] font-caption text-[11px] text-[var(--sp-dark)]">Original preset</span>}
            <span className="inline-flex items-center gap-ds-xs rounded-full bg-black/45 px-ds-sm py-[3px] font-caption text-[11px] text-white backdrop-blur">
              <span
                className="h-1.5 w-1.5 rounded-full bg-white/50 data-[live=true]:bg-[#7dffb0]"
                data-live={playing}
              />
              {!animate ? "Still" : playing ? `Playing · ${loopDuration.toFixed(1)}s loop` : "Paused"}
            </span>
          </div>

          {mouseOk && !pointer && (
            <span className="pointer-events-none absolute bottom-ds-xl left-1/2 inline-flex -translate-x-1/2 items-center gap-ds-xs rounded-full bg-black/45 px-ds-sm py-[3px] font-caption text-[11px] text-white backdrop-blur">
              <MousePointer2 className="h-3 w-3" />
              Move your cursor over the preview
            </span>
          )}

          <span className="pointer-events-none absolute bottom-ds-sm left-ds-sm inline-flex items-center gap-ds-xs rounded-full bg-black/35 px-ds-sm py-[2px] font-caption text-[10px] text-white/90 backdrop-blur">
            <Info className="h-3 w-3" />
            Live GPU render
          </span>

          {/* Loop progress */}
          {animate && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-black/20">
              <div ref={progressRef} className="h-full origin-left bg-white/80" style={{ transform: "scaleX(0)" }} />
            </div>
          )}
        </div>
      </div>

      {/* Toolbar */}
      <Collapsible id="preview-options" title="Preview options" defaultOpen={false} alwaysCollapsible className="px-ds-xs" bodyClassName="grid grid-cols-1 gap-ds-md mt-ds-sm xl:flex xl:flex-wrap xl:items-start xl:gap-x-ds-lg xl:gap-y-ds-md xl:[&>*:nth-child(2)]:order-last">
        <div className="flex flex-col gap-ds-xs">
          <p className="font-caption text-caption uppercase tracking-[0.16em] text-[var(--sp-mid)]">Playback</p>
          <div className="flex items-center gap-ds-sm">
            <div role="radiogroup" aria-label="Preview mode" className="inline-flex gap-[2px] rounded-lg border border-[var(--sp-line)] bg-white p-[2px]">
              <button type="button" role="radio" aria-checked={!preview.animated} onClick={() => set({ animated: false })} className="rounded-md px-ds-md py-ds-xs font-label text-label text-[var(--sp-dark)] aria-checked:bg-[var(--sp-dark)] aria-checked:text-[var(--sp-paper)]">
                Static
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={preview.animated}
                disabled={!preset.animated}
                title={preset.animated ? undefined : "This preset is still-only"}
                onClick={() => set({ animated: true })}
                className="rounded-md px-ds-md py-ds-xs font-label text-label text-[var(--sp-dark)] aria-checked:bg-[var(--sp-dark)] aria-checked:text-[var(--sp-paper)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Animated
              </button>
            </div>
            <button
              type="button"
              onClick={() => set({ playing: !preview.playing })}
              disabled={!animate}
              aria-label={preview.playing ? "Pause" : "Play"}
              title="Space"
              className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-[var(--sp-dark)] text-[var(--sp-paper)] hover:bg-[var(--sp-ink)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {preview.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-[1px]" />}
            </button>
            <label htmlFor="sp-scrub" className="sr-only">
              Timeline
            </label>
            <input
              ref={scrubRef}
              id="sp-scrub"
              type="range"
              min={0}
              max={1000}
              defaultValue={0}
              disabled={!animate}
              title="Drag to scrub through the loop"
              onChange={(e) => {
                const ph = Number(e.target.value) / 1000;
                if (preview.playing) set({ playing: false });
                setScrub((n) => n + 1);
                setSeek({ phase: ph, n: scrub + 1 });
              }}
              className="h-2 w-28 cursor-pointer accent-[var(--sp-dark)] disabled:opacity-40"
            />
            <button
              type="button"
              onClick={() => setRestartKey((k) => k + 1)}
              disabled={!animate}
              aria-label="Restart animation"
              title="Restart"
              className="flex h-[38px] w-[38px] items-center justify-center rounded-full border border-[var(--sp-line)] bg-white text-[var(--sp-dark)] hover:border-[var(--sp-dark)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-ds-xs">
          <p className="font-caption text-caption uppercase tracking-[0.16em] text-[var(--sp-mid)]">Format</p>
          <div className="flex flex-wrap items-center gap-ds-sm">
            <div role="radiogroup" aria-label="Aspect ratio" className="inline-flex flex-wrap gap-[2px] rounded-lg border border-[var(--sp-line)] bg-white p-[2px]">
              {ASPECTS.map((a, index) => (
                <button
                  key={a.id}
                  data-index={index}
                  type="button"
                  role="radio"
                  aria-checked={preview.aspect === a.id}
                  onClick={() => set({ aspect: a.id })}
                  className="group inline-flex items-center gap-ds-xs rounded-md px-ds-sm py-ds-xs font-label text-label capitalize text-[var(--sp-dark)] aria-checked:bg-[var(--sp-dark)] aria-checked:text-[var(--sp-paper)]"
                >
                  <span className="flex h-4 w-4 items-center justify-center" aria-hidden="true">
                    <span
                      className="block rounded-[2px] border-[1.5px] border-current data-[custom=true]:border-dashed"
                      data-custom={a.id === "custom"}
                      style={a.w >= a.h ? { width: 16, height: Math.round((16 * a.h) / a.w) } : { height: 16, width: Math.round((16 * a.w) / a.h) }}
                    />
                  </span>
                  {a.id}
                </button>
              ))}
            </div>

            {preview.aspect === "custom" && (
              <div className="flex items-center gap-ds-xs">
                <label htmlFor="sp-cw" className="sr-only">
                  Custom width
                </label>
                <input id="sp-cw" type="number" min={64} max={8000} value={preview.customW} onChange={(e) => set({ customW: Number(e.target.value) || 1 })} className="ds-input h-[38px] min-h-0 w-20 rounded-lg border-[var(--sp-line)] bg-white px-ds-sm py-0 text-[var(--sp-dark)]" />
                <span className="font-caption text-caption text-[var(--sp-mid)]">×</span>
                <label htmlFor="sp-ch" className="sr-only">
                  Custom height
                </label>
                <input id="sp-ch" type="number" min={64} max={8000} value={preview.customH} onChange={(e) => set({ customH: Number(e.target.value) || 1 })} className="ds-input h-[38px] min-h-0 w-20 rounded-lg border-[var(--sp-line)] bg-white px-ds-sm py-0 text-[var(--sp-dark)]" />
              </div>
            )}

            <label
              className="inline-flex cursor-pointer items-center gap-ds-xs rounded-lg border border-[var(--sp-line)] bg-white px-ds-sm py-ds-xs font-label text-label text-[var(--sp-dark)] aria-disabled:cursor-not-allowed aria-disabled:opacity-40"
              aria-disabled={!transparentOk}
              title={transparentOk ? undefined : "Not available for this preset in Background mode"}
            >
              <input type="checkbox" checked={transparent} disabled={!transparentOk} onChange={(e) => set({ transparent: e.target.checked })} className="h-4 w-4 accent-[var(--sp-dark)]" />
              Transparent
            </label>
          </div>
        </div>

        <div className="flex flex-col gap-ds-xs">
          <p className="font-caption text-caption uppercase tracking-[0.16em] text-[var(--sp-mid)]">View</p>
          <div className="flex flex-wrap items-center gap-ds-sm">
            <div role="radiogroup" aria-label="Surround" className="inline-flex gap-[2px] rounded-lg border border-[var(--sp-line)] bg-white p-[2px]">
              <button type="button" role="radio" aria-checked={surround === "studio"} onClick={() => setSurround("studio")} title="Studio surround" className="inline-flex items-center gap-ds-xs rounded-md px-ds-sm py-ds-xs font-label text-label text-[var(--sp-dark)] aria-checked:bg-[var(--sp-dark)] aria-checked:text-[var(--sp-paper)]">
                <span className="h-3 w-3 rounded-full border border-current bg-[var(--sp-line)]" aria-hidden="true" />
                Studio
              </button>
              <button type="button" role="radio" aria-checked={surround === "light"} onClick={() => setSurround("light")} title="Light surround" className="inline-flex items-center gap-ds-xs rounded-md px-ds-sm py-ds-xs font-label text-label text-[var(--sp-dark)] aria-checked:bg-[var(--sp-dark)] aria-checked:text-[var(--sp-paper)]">
                <span className="h-3 w-3 rounded-full border border-current bg-white" aria-hidden="true" />
                Light
              </button>
              <button type="button" role="radio" aria-checked={surround === "dark"} onClick={() => setSurround("dark")} title="Dark surround" className="inline-flex items-center gap-ds-xs rounded-md px-ds-sm py-ds-xs font-label text-label text-[var(--sp-dark)] aria-checked:bg-[var(--sp-dark)] aria-checked:text-[var(--sp-paper)]">
                <span className="h-3 w-3 rounded-full border border-current bg-[var(--sp-black)]" aria-hidden="true" />
                Dark
              </button>
            </div>
            <label htmlFor="sp-guides" className="sr-only">
              Guides
            </label>
            <select id="sp-guides" value={guide} onChange={(e) => setGuide(e.target.value as Guide)} className="ds-input h-[38px] min-h-0 rounded-lg border-[var(--sp-line)] bg-white py-0 text-[14px] text-[var(--sp-dark)]">
              <option value="none">No guides</option>
              <option value="thirds">Rule of thirds</option>
              <option value="safe">Safe area</option>
              <option value="center">Center</option>
            </select>
          </div>
        </div>

        <p className="inline-flex basis-full items-center gap-ds-xs font-caption text-caption text-[var(--sp-mid)] max-xl:hidden xl:order-last">
          <Keyboard className="h-3.5 w-3.5" />
          Space to play or pause · F for full screen · hold Compare to see the original preset
        </p>
      </Collapsible>

    </div>
  );
}
