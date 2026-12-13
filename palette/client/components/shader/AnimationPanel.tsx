import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RefreshCw } from "lucide-react";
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
    <section aria-labelledby="sp-motion-title" className="flex flex-col gap-ds-lg rounded-xl border border-[#DFC3B6] bg-[#F6EBE5] p-ds-lg">
      <div className="flex flex-col gap-ds-xs">
        <p className="font-caption text-caption uppercase tracking-[0.2em] text-[#A16C59]">Motion</p>
        <h2 id="sp-motion-title" className="font-display text-[28px] font-semibold leading-none tracking-[-0.015em] text-[#522E21]">
          Animation
        </h2>
        {!preset.animated && <p className="font-caption text-caption text-[#A16C59]">{preset.name} is a still preset. These settings are saved but won't play.</p>}
      </div>

      <fieldset disabled={!preset.animated} className="flex flex-col gap-ds-md disabled:opacity-50">
        <SliderRow id="sp-speed" label="Speed" hint="Slow and calm to fast and lively" value={animation.speed} min={0.1} max={3} step={0.05} unit="×" onChange={(v) => set("speed", v)} />

        <div className="flex flex-col gap-ds-xs">
          <p className="font-label text-label text-[#522E21]">Motion direction</p>
          <div role="radiogroup" aria-label="Motion direction" className="grid grid-cols-5 gap-[2px] rounded-lg border border-[#DFC3B6] bg-white p-[2px]">
            <button type="button" role="radio" aria-checked={animation.direction === "left"} aria-label="Left" onClick={() => set("direction", "left")} className="flex justify-center rounded-md py-ds-sm text-[#522E21] aria-checked:bg-[#522E21] aria-checked:text-[#F6EBE5]">
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button type="button" role="radio" aria-checked={animation.direction === "right"} aria-label="Right" onClick={() => set("direction", "right")} className="flex justify-center rounded-md py-ds-sm text-[#522E21] aria-checked:bg-[#522E21] aria-checked:text-[#F6EBE5]">
              <ArrowRight className="h-4 w-4" />
            </button>
            <button type="button" role="radio" aria-checked={animation.direction === "up"} aria-label="Up" onClick={() => set("direction", "up")} className="flex justify-center rounded-md py-ds-sm text-[#522E21] aria-checked:bg-[#522E21] aria-checked:text-[#F6EBE5]">
              <ArrowUp className="h-4 w-4" />
            </button>
            <button type="button" role="radio" aria-checked={animation.direction === "down"} aria-label="Down" onClick={() => set("direction", "down")} className="flex justify-center rounded-md py-ds-sm text-[#522E21] aria-checked:bg-[#522E21] aria-checked:text-[#F6EBE5]">
              <ArrowDown className="h-4 w-4" />
            </button>
            <button type="button" role="radio" aria-checked={animation.direction === "orbit"} aria-label="Orbit" onClick={() => set("direction", "orbit")} className="flex justify-center rounded-md py-ds-sm text-[#522E21] aria-checked:bg-[#522E21] aria-checked:text-[#F6EBE5]">
              <RefreshCw className="h-4 w-4" />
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
