import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Play } from "lucide-react";
import { CATEGORIES, PRESETS, presetById } from "../../lib/shader/presets";
import type { CategoryId, ShaderPreset } from "../../lib/shader/types";
import { animateThumbnail, useThumbnail } from "../../lib/shader/engine/thumbnails";

/** A preset's thumbnail, rendered by the shader engine; its colors stand in until it is ready. */
function Thumb({ preset, className = "", children }: { preset: ShaderPreset; className?: string; children?: ReactNode }) {
  const src = useThumbnail(preset);
  const liveRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => (liveRef.current ? animateThumbnail(liveRef.current, preset) : undefined), [preset]);
  return (
    <span className={`relative block overflow-hidden ${className}`} style={{ background: `linear-gradient(135deg, ${preset.colors.join(", ")})` }}>
      {src && <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" />}
      {preset.animated && <canvas ref={liveRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />}
      {children}
    </span>
  );
}

type Props = {
  category: CategoryId | "all";
  onCategoryChange: (c: CategoryId | "all") => void;
  selectedId: string;
  onSelect: (id: string) => void;
};

export function PresetBrowser({ category, onCategoryChange, selectedId, onSelect }: Props) {
  const [open, setOpen] = useState(true);
  const [edges, setEdges] = useState({ start: true, end: false });
  const trackRef = useRef<HTMLUListElement>(null);
  const list = category === "all" ? PRESETS : PRESETS.filter((p) => p.category === category);
  const blurb = category === "all" ? `${PRESETS.length} presets across ${CATEGORIES.length} families` : CATEGORIES.find((c) => c.id === category)?.blurb;
  const selected = presetById(selectedId);

  const updateEdges = () => {
    const el = trackRef.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  };

  // Back to the start when the category changes.
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollTo({ left: 0 });
    updateEdges();
  }, [category, open]);

  const page = (dir: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };

  return (
    <section aria-labelledby="sp-presets-title" className="flex flex-col gap-ds-md rounded-xl border border-[var(--sp-line)] bg-[var(--sp-paper)] p-ds-lg">
      <div className="flex flex-wrap items-center justify-between gap-ds-md">
        <button type="button" aria-expanded={open} aria-controls="sp-presets-body" onClick={() => setOpen((v) => !v)} className="group flex min-w-0 items-center gap-ds-md text-left">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--sp-line)] bg-white text-[var(--sp-dark)] group-hover:border-[var(--sp-dark)]">
            <ChevronDown className="h-4 w-4 transition-transform group-aria-[expanded=false]:-rotate-90" />
          </span>
          <span className="flex min-w-0 flex-col gap-[2px]">
            <span className="font-caption text-caption uppercase tracking-[0.2em] text-[var(--sp-mid)]">Discover</span>
            <span id="sp-presets-title" className="font-display text-[28px] font-semibold leading-none tracking-[-0.015em] text-[var(--sp-dark)]">
              Shader presets
            </span>
          </span>
        </button>

        {open ? (
          <div className="flex items-center gap-ds-sm">
            <p className="font-caption text-caption text-[var(--sp-mid)]">{blurb}</p>
            <button type="button" onClick={() => page(-1)} disabled={edges.start} aria-label="Previous presets" className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--sp-line)] bg-white text-[var(--sp-dark)] hover:border-[var(--sp-dark)] disabled:cursor-not-allowed disabled:opacity-40">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => page(1)} disabled={edges.end} aria-label="Next presets" className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--sp-line)] bg-white text-[var(--sp-dark)] hover:border-[var(--sp-dark)] disabled:cursor-not-allowed disabled:opacity-40">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-ds-sm rounded-full border border-[var(--sp-line)] bg-white py-[3px] pl-[3px] pr-ds-md">
            <Thumb preset={selected} className="h-7 w-7 rounded-full" />
            <p className="font-label text-label text-[var(--sp-dark)]">{selected.name}</p>
          </div>
        )}
      </div>

      {open && (
        <div id="sp-presets-body" className="flex flex-col gap-ds-md">
          <div role="group" aria-label="Filter by category" className="flex flex-wrap gap-ds-xs">
            <button
              type="button"
              aria-pressed={category === "all"}
              onClick={() => onCategoryChange("all")}
              className="rounded-full border border-[var(--sp-line)] bg-white px-ds-md py-ds-xs font-label text-label text-[var(--sp-dark)] hover:border-[var(--sp-dark)] aria-pressed:border-[var(--sp-dark)] aria-pressed:bg-[var(--sp-dark)] aria-pressed:text-[var(--sp-paper)]"
            >
              All
            </button>
            {CATEGORIES.map((c, index) => (
              <button
                key={c.id}
                data-index={index}
                type="button"
                aria-pressed={category === c.id}
                onClick={() => onCategoryChange(c.id)}
                className="rounded-full border border-[var(--sp-line)] bg-white px-ds-md py-ds-xs font-label text-label text-[var(--sp-dark)] hover:border-[var(--sp-dark)] aria-pressed:border-[var(--sp-dark)] aria-pressed:bg-[var(--sp-dark)] aria-pressed:text-[var(--sp-paper)]"
              >
                {c.label}
              </button>
            ))}
          </div>

          <ul ref={trackRef} onScroll={updateEdges} className="flex snap-x snap-mandatory gap-ds-sm overflow-x-auto scroll-smooth pb-ds-sm">
            {list.map((preset, index) => (
              <li key={preset.id} data-index={index} className="w-[220px] shrink-0 snap-start">
                <button
                  type="button"
                  aria-pressed={selectedId === preset.id}
                  onClick={() => onSelect(preset.id)}
                  className="group flex h-full w-full flex-col overflow-hidden rounded-lg border-2 border-transparent bg-white text-left transition-colors hover:border-[var(--sp-soft)] aria-pressed:border-[var(--sp-dark)]"
                >
                  <Thumb preset={preset} className="aspect-[4/3] w-full bg-[var(--sp-line)]">
                    {preset.animated && (
                      <span className="absolute right-ds-xs top-ds-xs inline-flex items-center gap-[2px] rounded-full bg-black/40 px-[6px] py-[2px] font-caption text-[10px] text-white backdrop-blur">
                        <Play className="h-2.5 w-2.5" />
                        Motion
                      </span>
                    )}
                  </Thumb>
                  <span className="flex flex-col gap-[2px] px-ds-sm py-ds-sm">
                    <span className="font-label text-label font-medium text-[var(--sp-dark)]">{preset.name}</span>
                    <span className="font-caption text-[11px] leading-tight text-[var(--sp-mid)]">{preset.blurb}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
