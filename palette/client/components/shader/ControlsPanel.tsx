import { ChevronLeft, ChevronRight, Dices, Lock, RotateCcw, Shuffle, Sparkles, Unlock } from "lucide-react";
import { defaultParams } from "../../lib/shader/params";
import { PaletteEditor } from "./PaletteEditor";
import { CONTROL_LABELS, categoryLabel, controlsFor } from "../../lib/shader/presets";
import type { AdvancedParams, ShaderParams, ShaderPreset } from "../../lib/shader/types";
import { Collapsible, SliderRow, useBoxOrder } from "./ui";
import { ACCENT } from "../../lib/accents";

type Props = {
  preset: ShaderPreset;
  params: ShaderParams;
  onChange: (p: ShaderParams) => void;
  onReset: () => void;
  onSurprise: () => void;
  /** Jump to a different compatible shader. */
  onDiscover: () => void;
  /** Surprise Me history: step back and forward through variations. */
  history: { index: number; count: number; back: () => void; forward: () => void };
};

const COLOR_ROLES = ["Base", "Highlight", "Accent", "Depth"];

export function ControlsPanel({ preset, params, onChange, onReset, onSurprise, onDiscover, history }: Props) {
  const controls = controlsFor(preset);
  const sliders = controls.filter((c): c is keyof typeof CONTROL_LABELS => c !== "palette" && c !== "seed");
  const set = <K extends keyof ShaderParams,>(key: K, value: ShaderParams[K]) => onChange({ ...params, [key]: value });
  const defaults = defaultParams(preset);
  const locks = params.locks ?? { colors: [], params: [] };
  const toggleLock = (id: string) =>
    onChange({ ...params, locks: { ...locks, params: locks.params.includes(id) ? locks.params.filter((x) => x !== id) : [...locks.params, id] } });
  const setAdv = <K extends keyof AdvancedParams,>(key: K, value: AdvancedParams[K]) => onChange({ ...params, advanced: { ...params.advanced, [key]: value } });

  const boxes = useBoxOrder("customize", ["customize-colors", "customize-adjust"]);

  return (
    <section aria-labelledby="sp-customize-title" className="flex flex-col gap-ds-lg rounded-xl border border-[var(--sp-line)] bg-[var(--sp-paper)] p-ds-lg">
      <div className="flex flex-col gap-ds-xs">
        <p className="font-caption text-caption uppercase tracking-[0.2em] text-[var(--sp-mid)]">Customize · {categoryLabel(preset.category)}</p>
        <h2 id="sp-customize-title" className="font-display text-[28px] font-semibold leading-none tracking-[-0.015em] text-[var(--sp-dark)]">
          {preset.name}
        </h2>
        <p className="text-body text-[var(--sp-dark)] max-xl:hidden">{preset.blurb}</p>
      </div>

      <div className="flex gap-ds-sm">
        <button type="button" onClick={onReset} className="ds-button flex-1 rounded-lg border border-[var(--sp-line)] bg-white text-[var(--sp-dark)] hover:border-[var(--sp-dark)]">
          <RotateCcw className="h-4 w-4" />
          Reset
        </button>
        <button type="button" onClick={onSurprise} title="A fresh variation of this shader. Locked colors and settings stay." className={`ds-button ds-button-primary ${ACCENT.shader} flex-1 rounded-lg text-white`}>
          <Sparkles className="h-4 w-4" />
          Surprise Me
        </button>
      </div>
      <div className="-mt-ds-sm flex flex-wrap items-center justify-between gap-ds-sm">
        <button type="button" onClick={onDiscover} className="ds-button h-[34px] min-h-0 rounded-lg border border-[var(--sp-line)] bg-white px-ds-sm text-[13px] text-[var(--sp-dark)] hover:border-[var(--sp-dark)]">
          <Shuffle className="h-3.5 w-3.5" />
          Try a different shader
        </button>
        <div className="flex items-center gap-[2px]" aria-label="Variations">
          <button type="button" onClick={history.back} disabled={history.index <= 0} aria-label="Previous variation" className="rounded-md p-ds-xs text-[var(--sp-dark)] hover:bg-[var(--sp-line)] disabled:opacity-30">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="whitespace-nowrap font-caption text-caption tabular-nums text-[var(--sp-mid)]" aria-label={history.count > 1 ? `Variation ${history.index + 1} of ${history.count}` : "No variations yet"} title="Surprise Me history">
            {history.count > 1 ? `${history.index + 1} / ${history.count}` : "–"}
          </span>
          <button type="button" onClick={history.forward} disabled={history.index >= history.count - 1} aria-label="Next variation" className="rounded-md p-ds-xs text-[var(--sp-dark)] hover:bg-[var(--sp-line)] disabled:opacity-30">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {controls.includes("palette") && (
        <Collapsible id="customize-colors" order={boxes} title="Color palette" meta={`${params.colors.length} of 6`} desktopTitle={false} className="max-xl:flex max-xl:flex-col max-xl:gap-ds-md max-xl:rounded-lg max-xl:border max-xl:border-[var(--sp-line)] max-xl:bg-white max-xl:p-ds-md">
          <PaletteEditor colors={params.colors} locks={locks.colors} hidden={params.hiddenColors ?? []} onChange={(colors, colorLocks, hiddenColors) => onChange({ ...params, colors, locks: { ...locks, colors: colorLocks }, hiddenColors })} />
        </Collapsible>
      )}

      <Collapsible id="customize-adjust" order={boxes} title="Adjustments" desktopTitle={false} className="max-xl:flex max-xl:flex-col max-xl:gap-ds-md max-xl:rounded-lg max-xl:border max-xl:border-[var(--sp-line)] max-xl:bg-white max-xl:p-ds-md" bodyClassName="flex flex-col gap-ds-lg">
      <div className="flex flex-col gap-ds-md">
        {sliders.map((id, index) => {
          const meta = CONTROL_LABELS[id];
          return (
            <div key={id} data-index={index}>
              <SliderRow
                id={`sp-${id}`}
                label={meta.label}
                hint={meta.hint}
                value={params[id]}
                min={meta.min}
                max={meta.max}
                step={meta.step}
                unit={meta.unit}
                onChange={(v) => set(id, v)}
                locked={locks.params.includes(id)}
                onLock={() => toggleLock(id)}
                defaultValue={defaults[id]}
              />
            </div>);

        })}
      </div>

      {controls.includes("seed") &&
      <div className="flex items-center justify-between gap-ds-sm rounded-lg border border-[var(--sp-line)] bg-white px-ds-md py-ds-sm">
          <div className="flex flex-col">
            <p className="flex items-center gap-[2px] font-label text-label text-[var(--sp-dark)]">
              Variation
              <button type="button" onClick={() => toggleLock("seed")} aria-pressed={locks.params.includes("seed")} aria-label={locks.params.includes("seed") ? "Unlock variation" : "Lock variation so Surprise Me keeps it"} className="rounded p-[3px] text-[var(--sp-soft)] hover:text-[var(--sp-dark)] aria-pressed:text-[var(--sp-dark)]">
                {locks.params.includes("seed") ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
              </button>
            </p>
            <p className="font-caption text-caption text-[var(--sp-mid)]">Same look, different arrangement · #{params.seed}</p>
          </div>
          <button type="button" onClick={() => set("seed", Math.floor(Math.random() * 9999) + 1)} className="ds-button rounded-lg border border-[var(--sp-line)] bg-[var(--sp-paper)] px-ds-sm text-[var(--sp-dark)] hover:border-[var(--sp-dark)]">
            <Dices className="h-4 w-4" />
            Shuffle
          </button>
        </div>
      }
      </Collapsible>

      <details style={{ order: 99 }} className="group rounded-lg border border-dashed border-[var(--sp-soft)] bg-white/50 px-ds-md py-ds-sm">
        <summary className="cursor-pointer list-none font-label text-label text-[var(--sp-dark)]">
          Advanced settings <span className="font-caption text-caption text-[var(--sp-mid)]">· for developers</span>
        </summary>
        <div className="mt-ds-md flex flex-col gap-ds-md">
          <p className="font-caption text-caption text-[var(--sp-mid)]">Engine parameters, saved with your shader. Noise octaves sets fine detail, UV warp adds to Distortion, and Fresnel power shapes edge reflections on metal and glass.</p>
          <SliderRow id="sp-octaves" label="Noise octaves" value={params.advanced.octaves} min={1} max={8} step={1} onChange={(v) => setAdv("octaves", v)} />
          <SliderRow id="sp-uvwarp" label="UV warp" value={params.advanced.uvWarp} min={0} max={1} step={0.01} onChange={(v) => setAdv("uvWarp", v)} />
          <SliderRow id="sp-fresnel" label="Fresnel power" value={params.advanced.fresnelPower} min={0.5} max={8} step={0.1} onChange={(v) => setAdv("fresnelPower", v)} />
          <div className="grid grid-cols-2 gap-ds-sm">
            <div className="flex flex-col gap-ds-xs">
              <label htmlFor="sp-blend" className="font-label text-label text-[var(--sp-dark)]">
                Blend mode
              </label>
              <select id="sp-blend" value={params.advanced.blendMode} onChange={(e) => setAdv("blendMode", e.target.value as AdvancedParams["blendMode"])} className="ds-input rounded-lg border-[var(--sp-line)] bg-white text-[var(--sp-dark)]">
                <option value="normal">normal</option>
                <option value="screen">screen</option>
                <option value="multiply">multiply</option>
                <option value="overlay">overlay</option>
              </select>
            </div>
            <div className="flex flex-col gap-ds-xs">
              <label htmlFor="sp-precision" className="font-label text-label text-[var(--sp-dark)]">
                Float precision
              </label>
              <select id="sp-precision" value={params.advanced.precision} onChange={(e) => setAdv("precision", e.target.value as AdvancedParams["precision"])} className="ds-input rounded-lg border-[var(--sp-line)] bg-white text-[var(--sp-dark)]">
                <option value="lowp">lowp</option>
                <option value="mediump">mediump</option>
                <option value="highp">highp</option>
              </select>
            </div>
          </div>
        </div>
      </details>
    </section>);

}