import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown, GripVertical, Lock, RotateCcw, Unlock } from "lucide-react";

/** Small shared primitives for Shader Palette panels (terracotta interface palette). */

export function PendingBadge({ label = "Engine pending" }: { label?: string }) {
  return (
    <span className="inline-flex items-center rounded-full border border-[var(--sp-soft)] bg-[var(--sp-paper)] px-ds-sm py-[2px] font-caption text-[10px] uppercase tracking-[0.16em] text-[var(--sp-mid)]">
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
          <label htmlFor={id} className="font-label text-label text-[var(--sp-dark)]">
            {label}
          </label>
          {onLock && (
            <button
              type="button"
              onClick={onLock}
              aria-pressed={!!locked}
              aria-label={locked ? `Unlock ${label}` : `Lock ${label} so Surprise Me keeps it`}
              title={locked ? "Locked: Surprise Me keeps this" : "Lock"}
              className="ml-[2px] rounded p-[3px] text-[var(--sp-soft)] hover:text-[var(--sp-dark)] aria-pressed:text-[var(--sp-dark)]"
            >
              {locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
            </button>
          )}
          {changed && (
            <button type="button" onClick={() => onChange(defaultValue!)} aria-label={`Reset ${label}`} title="Reset to the preset's value" className="rounded p-[3px] text-[var(--sp-soft)] hover:text-[var(--sp-dark)]">
              <RotateCcw className="h-3 w-3" />
            </button>
          )}
        </span>
        <output htmlFor={id} className="font-caption text-caption tabular-nums text-[var(--sp-mid)]">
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
        className="h-2 w-full cursor-pointer accent-[var(--sp-dark)]"
      />
      {hint && <p className="font-caption text-caption text-[var(--sp-mid)] max-xl:hidden">{hint}</p>}
    </div>
  );
}

export function ToggleRow({ id, label, hint, checked, disabled, onChange, extra }: { id: string; label: string; hint?: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void; extra?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-ds-md">
      <div className="flex flex-col gap-[2px]">
        <label htmlFor={id} className="font-label text-label text-[var(--sp-dark)] aria-disabled:opacity-50" aria-disabled={disabled}>
          {label}
        </label>
        {hint && <p className="font-caption text-caption text-[var(--sp-mid)]">{hint}</p>}
        {extra}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="relative mt-[2px] h-6 w-11 shrink-0 rounded-full bg-[var(--sp-line)] transition-colors aria-checked:bg-[var(--sp-dark)] disabled:cursor-not-allowed disabled:opacity-40"
      >
        <span
          aria-hidden="true"
          className="absolute left-[3px] top-[3px] h-[18px] w-[18px] rounded-full bg-[var(--sp-paper)] shadow transition-transform"
          style={{ transform: checked ? "translateX(20px)" : "translateX(0)" }}
        />
      </button>
    </div>
  );
}

/** True below the desktop layout (tablet and phone), where the settings stack under the preview. */
const STACKED = "(max-width: 1279.98px)";
export function useStacked() {
  const [stacked, setStacked] = useState(() => typeof window !== "undefined" && window.matchMedia(STACKED).matches);
  useEffect(() => {
    const mq = window.matchMedia(STACKED);
    const on = () => setStacked(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return stacked;
}

export const OPEN_KEY = "shader-palette:open-boxes";
const readOpen = (): Record<string, boolean> => {
  try {
    return JSON.parse(localStorage.getItem(OPEN_KEY) || "{}");
  } catch {
    return {};
  }
};

/**
 * A settings box that collapses on tablet and phone. On desktop it is always open
 * and shows its title only when desktopTitle is set. Open and closed boxes are
 * remembered in this browser.
 */
export function Collapsible({ id, title, meta, defaultOpen = true, desktopTitle = true, alwaysCollapsible = false, className = "", bodyClassName = "", order, children }: { id: string; title: ReactNode; meta?: ReactNode; defaultOpen?: boolean; desktopTitle?: boolean; alwaysCollapsible?: boolean; className?: string; bodyClassName?: string; order?: BoxOrder; children: ReactNode }) {
  const stacked = useStacked();
  const [open, setOpen] = useState(() => readOpen()[id] ?? defaultOpen);
  const toggle = () => {
    const next = !open;
    setOpen(next);
    try {
      localStorage.setItem(OPEN_KEY, JSON.stringify({ ...readOpen(), [id]: next }));
    } catch {
      /* private mode: just don't remember */
    }
  };
  // Collapsible on tablet and phone; with alwaysCollapsible, on desktop too (never movable there).
  const collapsible = stacked || alwaysCollapsible;
  const shown = !collapsible || open;
  const movable = stacked && order;
  return (
    <div className={`${className} ${movable && order.dragging === id ? "opacity-60 ring-2 ring-[var(--sp-dark)]" : ""}`} data-box={movable ? id : undefined} data-box-group={movable ? order.group : undefined} style={movable ? { order: order.position(id) } : undefined}>
      {collapsible ? (
        <div className="flex items-center gap-ds-xs">
        {movable && <MoveHandle id={id} order={order} label={typeof title === "string" ? title : id} />}
        <button type="button" aria-expanded={open} aria-controls={`${id}-body`} onClick={toggle} className="-mx-ds-xs -my-[2px] flex flex-1 items-center justify-between gap-ds-sm rounded-md px-ds-xs py-[2px] text-left hover:bg-[var(--sp-paper)]">
          <span className="flex items-baseline gap-ds-sm font-label text-label text-[var(--sp-dark)]">
            {title}
            {meta && <span className="font-caption text-caption text-[var(--sp-mid)]">{meta}</span>}
          </span>
          <ChevronDown aria-hidden="true" strokeWidth={2.25} className={`h-5 w-5 shrink-0 text-[var(--sp-mid)] transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
        </div>
      ) : (
        desktopTitle && <p className="font-label text-label text-[var(--sp-dark)]">{title}</p>
      )}
      <div id={`${id}-body`} hidden={!shown} className={bodyClassName}>
        {children}
      </div>
    </div>
  );
}

const ORDER_KEY = "shader-palette:box-order";
const readOrder = (): Record<string, string[]> => {
  try {
    return JSON.parse(localStorage.getItem(ORDER_KEY) || "{}");
  } catch {
    return {};
  }
};

export type BoxOrder = {
  group: string;
  position: (id: string) => number;
  moveTo: (id: string, target: string) => void;
  step: (id: string, dir: -1 | 1) => void;
  dragging: string | null;
  setDragging: (id: string | null) => void;
};

/** The order of a panel's settings boxes on tablet and phone, remembered in this browser. */
export function useBoxOrder(group: string, ids: string[]): BoxOrder {
  const [order, setOrder] = useState<string[]>(() => {
    const saved = (readOrder()[group] || []).filter((x) => ids.includes(x));
    return [...saved, ...ids.filter((x) => !saved.includes(x))];
  });
  const [dragging, setDragging] = useState<string | null>(null);
  const save = (next: string[]) => {
    setOrder(next);
    try {
      localStorage.setItem(ORDER_KEY, JSON.stringify({ ...readOrder(), [group]: next }));
    } catch {
      /* private mode */
    }
  };
  return {
    group,
    dragging,
    setDragging,
    position: (id) => order.indexOf(id) + 1,
    moveTo: (id, target) => {
      if (id === target) return;
      const next = order.filter((x) => x !== id);
      const at = next.indexOf(target) + (order.indexOf(id) < order.indexOf(target) ? 1 : 0);
      next.splice(at, 0, id);
      save(next);
    },
    step: (id, dir) => {
      const i = order.indexOf(id);
      const j = i + dir;
      if (j < 0 || j >= order.length) return;
      const next = [...order];
      [next[i], next[j]] = [next[j], next[i]];
      save(next);
    },
  };
}

/** Drag to move a box above or below the others; arrow keys do the same. */
function MoveHandle({ id, order, label }: { id: string; order: BoxOrder; label: string }) {
  const over = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>(`[data-box-group="${order.group}"]`);
    const target = el?.dataset.box;
    if (target && target !== id) order.moveTo(id, target);
  };
  return (
    <button
      type="button"
      aria-label={`Move ${label}. Drag, or use the up and down arrow keys.`}
      title="Drag to move"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        order.setDragging(id);
      }}
      onPointerMove={(e) => order.dragging === id && over(e.clientX, e.clientY)}
      onPointerUp={() => order.setDragging(null)}
      onPointerCancel={() => order.setDragging(null)}
      onKeyDown={(e) => {
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          order.step(id, e.key === "ArrowUp" ? -1 : 1);
        }
      }}
      className="-ml-ds-xs flex h-7 w-6 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-[var(--sp-soft)] hover:bg-[var(--sp-paper)] hover:text-[var(--sp-dark)] active:cursor-grabbing"
    >
      <GripVertical className="h-4 w-4" />
    </button>
  );
}
