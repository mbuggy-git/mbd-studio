import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Expand, RefreshCw, Shrink } from "lucide-react";
import type { AnimationSettings, ShaderPreset } from "../../lib/shader/types";
import { SliderRow, ToggleRow } from "./ui";

type Props = {
  preset: ShaderPreset;
  animation: AnimationSettings;
  onChange: (a: AnimationSettings) => void;
};

export function AnimationPanel({ preset, animation, onChange }: Props) {
  const set = <K extends keyof AnimationSettings>(k: K, v: AnimationSettings[K]) => onChange({ ...animation, [k]: v });

  return (
    <section aria-labelledby="sp-motion-title" className="flex flex-col gap-ds-lg rounded-xl border border-[var(--sp-line)] bg-[var(--sp-paper)] p-ds-lg">
      <div className="flex flex-col gap-ds-xs">
        <p className="font-caption text-caption uppercase tracking-[0.2em] text-[var(--sp-mid)]">Motion</p>
        <h2 id="sp-motion-title" className="font-display text-[28px] font-semibold leading-none tracking-[-0.015em] text-[var(--sp-dark)]">
          Animation
        </h2>
        {!preset.animated && <p className="font-caption text-caption text-[var(--sp-mid)]">{preset.name} is a still preset. These settings are saved but won't play.</p>}
      </div>

      <fieldset disabled={!preset.animated} className="flex flex-col gap-ds-md disabled:opacity-50">
        <SliderRow id="sp-speed" label="Speed" hint="Slow and calm to fast and lively" value={animation.speed} min={0.1} max={3} step={0.05} unit="×" onChange={(v) => set("speed", v)} />

        <div className="flex flex-col gap-ds-xs">
          <p className="font-label text-label text-[var(--sp-dark)]">Motion direction</p>
          <div role="radiogroup" aria-label="Motion direction" className="grid grid-cols-7 gap-[2px] rounded-lg border border-[var(--sp-line)] bg-white p-[2px]">
            <button type="button" role="radio" aria-checked={animation.direction === "left"} aria-label="Left" onClick={() => set("direction", "left")} className="flex justify-center rounded-md py-ds-sm text-[var(--sp-dark)] aria-checked:bg-[var(--sp-dark)] aria-checked:text-[var(--sp-paper)]">
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button type="button" role="radio" aria-checked={animation.direction === "right"} aria-label="Right" onClick={() => set("direction", "right")} className="flex justify-center rounded-md py-ds-sm text-[var(--sp-dark)] aria-checked:bg-[var(--sp-dark)] aria-checked:text-[var(--sp-paper)]">
              <ArrowRight className="h-4 w-4" />
            </button>
            <button type="button" role="radio" aria-checked={animation.direction === "up"} aria-label="Up" onClick={() => set("direction", "up")} className="flex justify-center rounded-md py-ds-sm text-[var(--sp-dark)] aria-checked:bg-[var(--sp-dark)] aria-checked:text-[var(--sp-paper)]">
              <ArrowUp className="h-4 w-4" />
            </button>
            <button type="button" role="radio" aria-checked={animation.direction === "down"} aria-label="Down" onClick={() => set("direction", "down")} className="flex justify-center rounded-md py-ds-sm text-[var(--sp-dark)] aria-checked:bg-[var(--sp-dark)] aria-checked:text-[var(--sp-paper)]">
              <ArrowDown className="h-4 w-4" />
            </button>
            <button type="button" role="radio" aria-checked={animation.direction === "orbit"} aria-label="Orbit" onClick={() => set("direction", "orbit")} className="flex justify-center rounded-md py-ds-sm text-[var(--sp-dark)] aria-checked:bg-[var(--sp-dark)] aria-checked:text-[var(--sp-paper)]">
              <RefreshCw className="h-4 w-4" />
            </button>
            <button type="button" role="radio" aria-checked={animation.direction === "zoomIn"} aria-label="Zoom in from the center" title="Zoom in from the center" onClick={() => set("direction", "zoomIn")} className="flex justify-center rounded-md py-ds-sm text-[var(--sp-dark)] aria-checked:bg-[var(--sp-dark)] aria-checked:text-[var(--sp-paper)]">
              <Expand className="h-4 w-4" />
            </button>
            <button type="button" role="radio" aria-checked={animation.direction === "zoomOut"} aria-label="Zoom out toward the center" title="Zoom out toward the center" onClick={() => set("direction", "zoomOut")} className="flex justify-center rounded-md py-ds-sm text-[var(--sp-dark)] aria-checked:bg-[var(--sp-dark)] aria-checked:text-[var(--sp-paper)]">
              <Shrink className="h-4 w-4" />
            </button>
          </div>
        </div>

        <SliderRow id="sp-anim-intensity" label="Movement amount" hint="How far things travel" value={animation.intensity} min={0} max={100} step={1} unit="%" onChange={(v) => set("intensity", v)} />
        <SliderRow id="sp-loop" label="Loop length" hint="Time before the motion repeats" value={animation.loopSeconds} min={2} max={30} step={1} unit="s" onChange={(v) => set("loopSeconds", v)} />
        <ToggleRow id="sp-seamless" label="Seamless loop" hint="No visible jump when it repeats" checked={animation.seamless} onChange={(v) => set("seamless", v)} />
        <ToggleRow
          id="sp-mouse"
          label="Follow the mouse"
          hint={preset.mouse ? "Light reacts to the cursor on the web" : "Not available for this preset"}
          checked={animation.followMouse && preset.mouse}
          disabled={!preset.mouse}
          onChange={(v) => set("followMouse", v)}
        />
      </fieldset>
    </section>
  );
}
