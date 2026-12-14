import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Download, X } from "lucide-react";
import type { LoadedImage } from "../../lib/shader/engine/mask";
import { loopDuration } from "../../lib/shader/engine/uniforms";
import { fileSlug } from "../../lib/shader/library";
import { presetById } from "../../lib/shader/presets";
import { canStreamToDisk, exportSize, loopFrames, SIZES } from "../../lib/shader/render/offline";
import type { StillFormat, VideoFormat } from "../../lib/shader/render/exporters";

// The encoders load only when an export starts.
const exporters = () => import("../../lib/shader/render/exporters");
import type { Workspace } from "../../lib/shader/types";

const CHIP = "rounded-full border border-[var(--sp-line)] bg-white px-ds-sm py-[3px] font-label text-[13px] text-[var(--sp-dark)] hover:border-[var(--sp-dark)] aria-checked:border-[var(--sp-dark)] aria-checked:bg-[var(--sp-dark)] aria-checked:text-[var(--sp-paper)] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-[var(--sp-line)]";
const PRIMARY = "ds-button h-[36px] min-h-0 rounded-lg bg-[var(--sp-dark)] px-ds-md text-[14px] text-[var(--sp-paper)] hover:bg-[var(--sp-ink)] disabled:opacity-50";
const SECONDARY = "ds-button h-[36px] min-h-0 rounded-lg border border-[var(--sp-line)] bg-white px-ds-md text-[14px] text-[var(--sp-dark)] hover:border-[var(--sp-dark)]";
const LABEL = "w-[64px] shrink-0 font-caption text-caption text-[var(--sp-mid)]";
const NOTE = "font-caption text-caption text-[var(--sp-mid)]";

type Kind = "still" | "video" | "gif" | "frames";
const KINDS: { id: Kind; label: string }[] = [
  { id: "still", label: "Image" },
  { id: "video", label: "Video" },
  { id: "gif", label: "GIF" },
  { id: "frames", label: "PNG frames" },
];
const GIF_SIZES = [480, 720, 1080];
const FRAME_SIZES = [1280, 1920, 2560];
const MAX_PLAIN_SECONDS = 120;

type Props = { workspace: Workspace; name: string; image: LoadedImage | null };

function Chips<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: string; disabled?: boolean }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex items-center gap-ds-sm">
      <span className={LABEL}>{label}</span>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-[6px]">
        {options.map((o) => (
          <button key={String(o.id)} type="button" role="radio" aria-checked={value === o.id} disabled={o.disabled} onClick={() => onChange(o.id)} className={CHIP}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

const mb = (bytes: number) => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(bytes / 1e6))} MB`);
const clock = (s: number) => (s < 60 ? `${Math.round(s)}s` : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`);

/** Stills, video, GIF and PNG frames, drawn frame by frame at the chosen size. */
export function MediaExport({ workspace: ws, name, image }: Props) {
  const preset = presetById(ws.presetId);
  const moving = preset.animated;
  const previewMoving = moving && ws.preview.animated;
  const seamless = ws.animation.seamless;
  const loopSec = loopDuration(ws.animation);

  const [kind, setKind] = useState<Kind>("still");
  const [stillFormat, setStillFormat] = useState<StillFormat>("png");
  const [size, setSize] = useState<string>("1080");
  const [videoFormat, setVideoFormat] = useState<VideoFormat>("mp4");
  const [fps, setFps] = useState(30);
  const [length, setLength] = useState<"loop" | "60" | "600" | "custom">("loop");
  const [customSec, setCustomSec] = useState(30);
  const [gifLong, setGifLong] = useState(480);
  const [gifFps, setGifFps] = useState(15);
  const [frameLong, setFrameLong] = useState(1920);

  const [busy, setBusy] = useState<{ p: number; label: string } | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  const long = SIZES.find((s) => s.id === size)?.long ?? 1920;
  const dims = useMemo(() => {
    if (kind === "gif") return exportSize(ws, gifLong);
    if (kind === "frames") return exportSize(ws, frameLong);
    return exportSize(ws, long);
  }, [kind, ws, long, gifLong, frameLong]);

  const seconds = length === "loop" ? loopSec : length === "custom" ? Math.min(10800, Math.max(1, customSec)) : Number(length);

  const videoBytes = (Math.min(80e6, Math.max(6e6, dims.w * dims.h * fps * 0.2)) / 8) * seconds * 0.6;
  const bigVideo = seconds > 90 || videoBytes > 8e8;
  // Without writing straight to disk, a browser can hold about 2 GB.
  const tooBig = kind === "video" && videoBytes > 1.8e9 && !canStreamToDisk();
  const tooLong = kind === "video" && ((!seamless && seconds > MAX_PLAIN_SECONDS) || tooBig);
  const frameCount = loopFrames(ws, kind === "gif" ? gifFps : fps);
  const slug = fileSlug(name);

  type Ex = Awaited<ReturnType<typeof exporters>>;
  const run = async (job: (E: Ex, signal: AbortSignal, progress: (p: number, label: string) => void) => Promise<Blob | null>, file: string, done: string) => {
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    setMessage(null);
    setBusy({ p: 0, label: "Starting" });
    try {
      const E = await exporters();
      const blob = await job(E, ctl.signal, (p, label) => setBusy({ p, label }));
      if (blob) E.saveBlob(blob, file);
      setMessage({ tone: "ok", text: blob ? `${done} · ${mb(blob.size)}` : done });
    } catch (e) {
      if ((e as Error)?.name === "ExportCancelled" || (e as Error)?.name === "AbortError") setMessage({ tone: "ok", text: "Export cancelled." });
      else setMessage({ tone: "error", text: (e as Error)?.message || "Something went wrong. Try a smaller size." });
    } finally {
      setBusy(null);
      if (abort.current === ctl) abort.current = null;
    }
  };

  const go = () => {
    const tag = `${dims.w}x${dims.h}`;
    if (kind === "still") {
      const canvas = document.querySelector<HTMLCanvasElement>("[data-shader-canvas]");
      const phase = previewMoving ? Number(canvas?.dataset.phase ?? 0.12) : 0.12;
      const ext = stillFormat === "jpeg" ? "jpg" : stillFormat;
      return run((E) => E.exportStill(ws, image, { ...dims, format: stillFormat, phase }), `${slug}-${tag}.${ext}`, `Saved ${dims.w} × ${dims.h} ${stillFormat === "jpeg" ? "JPEG" : stillFormat.toUpperCase()}`);
    }
    if (kind === "video") {
      const file = `${slug}-${tag}-${fps}fps${length === "loop" ? "" : `-${clock(seconds).replace(":", "m")}`}.${videoFormat}`;
      const toDisk = bigVideo && canStreamToDisk();
      return run(
        (E, signal, onProgress) => E.exportVideo(ws, image, { ...dims, fps, format: videoFormat, seconds, fileName: file, toDisk, signal, onProgress }),
        file,
        toDisk ? `Saved ${clock(seconds)} of video to the file you chose` : `Saved ${clock(seconds)} ${videoFormat.toUpperCase()}`,
      );
    }
    if (kind === "gif") return run((E, signal, onProgress) => E.exportGif(ws, image, { ...dims, fps: gifFps, signal, onProgress }), `${slug}-${tag}.gif`, `Saved ${frameCount}-frame GIF`);
    return run((E, signal, onProgress) => E.exportPngSequence(ws, image, { ...dims, fps, base: slug, signal, onProgress }), `${slug}-${tag}-${fps}fps-png.zip`, `Saved ${frameCount} PNG frames`);
  };

  const label =
    kind === "still" ? `Download ${stillFormat === "jpeg" ? "JPEG" : stillFormat.toUpperCase()}` : kind === "video" ? `Make ${videoFormat.toUpperCase()}` : kind === "gif" ? "Make GIF" : "Make PNG frames";

  return (
    <div className="flex flex-col gap-ds-sm">
      <div role="radiogroup" aria-label="Export as" className="flex flex-wrap gap-[6px]">
        {KINDS.map((k) => (
          <button key={k.id} type="button" role="radio" aria-checked={kind === k.id} disabled={k.id !== "still" && !moving} onClick={() => setKind(k.id)} className={CHIP}>
            {k.label}
          </button>
        ))}
      </div>
      {!moving && <p className={NOTE}>This preset is a still, so it exports as an image.</p>}

      <div className="flex flex-col gap-[10px] rounded-md bg-[var(--sp-cream)] p-ds-sm">
        {kind === "still" && (
          <>
            <Chips label="Format" value={stillFormat} onChange={setStillFormat} options={[{ id: "png", label: "PNG" }, { id: "jpeg", label: "JPEG" }, { id: "webp", label: "WebP" }]} />
            <Chips label="Size" value={size} onChange={setSize} options={SIZES.map((s) => ({ id: s.id, label: s.label }))} />
          </>
        )}
        {kind === "video" && (
          <>
            <Chips label="Format" value={videoFormat} onChange={setVideoFormat} options={[{ id: "mp4", label: "MP4" }, { id: "webm", label: "WebM" }]} />
            <Chips label="Size" value={size} onChange={setSize} options={SIZES.map((s) => ({ id: s.id, label: s.label }))} />
            <Chips label="Frames" value={fps} onChange={setFps} options={[24, 30, 60].map((f) => ({ id: f, label: `${f} fps` }))} />
            <Chips
              label="Length"
              value={length}
              onChange={setLength}
              options={[
                { id: "loop", label: `One loop · ${clock(loopSec)}` },
                { id: "60", label: "1 min" },
                { id: "600", label: "10 min", disabled: !seamless },
                { id: "custom", label: "Custom" },
              ]}
            />
            {length === "custom" && (
              <div className="flex items-center gap-ds-sm">
                <label htmlFor="sp-seconds" className={LABEL}>
                  Seconds
                </label>
                <input id="sp-seconds" type="number" min={1} max={10800} value={customSec} onChange={(e) => setCustomSec(Math.min(10800, Math.max(1, Math.round(Number(e.target.value) || 1))))} className="ds-input h-[32px] w-[88px] rounded-lg border-[var(--sp-line)] bg-white text-[var(--sp-dark)]" />
                <span className={NOTE}>{customSec >= 60 ? `${clock(customSec)} · ` : ""}up to 10800 (3 hours)</span>
              </div>
            )}
          </>
        )}
        {kind === "gif" && (
          <>
            <Chips label="Size" value={gifLong} onChange={setGifLong} options={GIF_SIZES.map((s) => ({ id: s, label: `${s}px` }))} />
            <Chips label="Frames" value={gifFps} onChange={setGifFps} options={[15, 20, 25].map((f) => ({ id: f, label: `${f} fps` }))} />
          </>
        )}
        {kind === "frames" && (
          <>
            <Chips label="Size" value={frameLong} onChange={setFrameLong} options={FRAME_SIZES.map((s) => ({ id: s, label: `${s}px` }))} />
            <Chips label="Frames" value={fps} onChange={setFps} options={[24, 30, 60].map((f) => ({ id: f, label: `${f} fps` }))} />
          </>
        )}
        <p className="font-caption text-caption text-[var(--sp-dark)]">
          {dims.w} × {dims.h}
          {kind === "video" && ` · about ${mb(videoBytes)}`}
          {(kind === "gif" || kind === "frames") && ` · ${frameCount} frames, one seamless loop`}
        </p>
      </div>

      {kind === "still" && <p className={NOTE}>{previewMoving ? "Saves the moment showing in the preview. Pause or scrub to pick it." : "Saves the frame showing in the preview, at full size."}{stillFormat === "jpeg" && ws.preview.transparent ? " JPEG has no transparency; use PNG or WebP to keep it." : ""}</p>}
      {kind === "video" && (
        <p className={NOTE}>
          {seamless
            ? length === "loop"
              ? "One seamless loop. Lay it end to end on any timeline with no seam."
              : `Draws the loop once, then repeats it to ${clock(seconds)}, so long files take about as long as one loop.${bigVideo && canStreamToDisk() ? " You'll pick where to save it first; it writes straight to disk." : ""}`
            : "Seamless loop is off, so every frame is drawn. Turn it on for 10-minute lengths and custom lengths over 2 minutes."}
          {ws.preview.transparent ? " Video has no transparency; use PNG frames to keep it." : ""}
          {tooBig && " That's more than this browser can hold at once: choose a shorter length or smaller size, or use Chrome or Edge, which save long videos straight to disk."}
        </p>
      )}
      {kind === "gif" && <p className={NOTE}>Loops forever. GIFs hold 256 colors and get big fast, so smooth gradients can band; video looks better wherever it's allowed.</p>}
      {kind === "frames" && <p className={NOTE}>Numbered PNGs in a zip, with transparency, for After Effects, Premiere or Resolve.</p>}

      {busy ? (
        <div className="flex flex-col gap-ds-xs" role="status" aria-live="polite">
          <div className="flex items-center gap-ds-sm">
            <div role="progressbar" aria-label="Export progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(busy.p * 100)} className="h-[6px] flex-1 overflow-hidden rounded-full bg-[var(--sp-blush)]">
              <div className="h-full rounded-full bg-[var(--sp-dark)] transition-[width] duration-150" style={{ width: `${Math.max(2, busy.p * 100)}%` }} />
            </div>
            <button type="button" onClick={() => abort.current?.abort()} className={SECONDARY}>
              <X className="h-4 w-4" /> Cancel
            </button>
          </div>
          <p className={NOTE}>
            {busy.label} · {Math.round(busy.p * 100)}%
          </p>
        </div>
      ) : (
        <button type="button" onClick={go} disabled={tooLong} className={`${PRIMARY} self-start`}>
          <Download className="h-4 w-4" /> {label}
        </button>
      )}
      {message && (
        <p role={message.tone === "error" ? "alert" : "status"} className={`inline-flex items-center gap-ds-xs font-caption text-caption ${message.tone === "error" ? "text-[#A3341F]" : "text-[var(--sp-dark)]"}`}>
          {message.tone === "ok" && <Check className="h-4 w-4" />}
          {message.text}
        </p>
      )}
    </div>
  );
}
