import type { ReactNode } from "react";
import { Lock, RotateCcw, Unlock } from "lucide-react";

/** Small shared primitives for Shader Palette panels (terracotta interface palette). */

export function PendingBadge({ label = "Engine pending" }: { label?: string }) {
  return (
    <span className="inline-flex items-center rounded-full border border-[#BD9281] bg-[#F6EBE5] px-ds-sm py-[2px] font-caption text-[10px] uppercase tracking-[0.16em] text-[#A16C59]">
      {label}
    </span>
  );
}

type SliderProps = {
  id: string;
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (v: number) => void;
  /** Shown when set: a lock so Surprise Me keeps this value. */
  locked?: boolean;
  onLock?: () => void;
  /** Shown when set and the value differs from it: reset to this value. */
  defaultValue?: number;
};

export function SliderRow({ id, label, hint, value, min, max, step, unit = "", onChange, locked, onLock, defaultValue }: SliderProps) {
  const changed = defaultValue !== undefined && Math.abs(value - defaultValue) > step / 2;
  const shown = step < 1 ? value.toFixed(2) : String(Math.round(value));
  return (
    <div className="flex flex-col gap-ds-xs">
      <div className="flex items-baseline justify-between gap-ds-sm">
        <span className="flex items-center gap-[2px]">
          <label htmlFor={id} className="font-label text-label text-[#522E21]">
            {label}
          </label>
          {onLock && (
            <button
              type="button"
              onClick={onLock}
              aria-pressed={!!locked}
              aria-label={locked ? `Unlock ${label}` : `Lock ${label} so Surprise Me keeps it`}
              title={locked ? "Locked: Surprise Me keeps this" : "Lock"}
              className="ml-[2px] rounded p-[3px] text-[#BD9281] hover:text-[#522E21] aria-pressed:text-[#522E21]"
            >
              {locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
            </button>
          )}
          {changed && (
            <button type="button" onClick={() => onChange(defaultValue!)} aria-label={`Reset ${label}`} title="Reset to the preset's value" className="rounded p-[3px] text-[#BD9281] hover:text-[#522E21]">
              <RotateCcw className="h-3 w-3" />
            </button>
          )}
        </span>
        <output htmlFor={id} className="font-caption text-caption tabular-nums text-[#A16C59]">
          {shown}
          {unit}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-2 w-full cursor-pointer accent-[#522E21]"
      />
      {hint && <p className="font-caption text-caption text-[#A16C59]">{hint}</p>}
    </div>
  );
}

export function ToggleRow({ id, label, hint, checked, disabled, onChange, extra }: { id: string; label: string; hint?: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void; extra?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-ds-md">
      <div className="flex flex-col gap-[2px]">
        <label htmlFor={id} className="font-label text-label text-[#522E21] aria-disabled:opacity-50" aria-disabled={disabled}>
          {label}
        </label>
        {hint && <p className="font-caption text-caption text-[#A16C59]">{hint}</p>}
        {extra}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="relative mt-[2px] h-6 w-11 shrink-0 rounded-full bg-[#DFC3B6] transition-colors aria-checked:bg-[#522E21] disabled:cursor-not-allowed disabled:opacity-40"
      >
        <span
          aria-hidden="true"
          className="absolute left-[3px] top-[3px] h-[18px] w-[18px] rounded-full bg-[#F6EBE5] shadow transition-transform"
          style={{ transform: checked ? "translateX(20px)" : "translateX(0)" }}
        />
      </button>
    </div>
  );
}
