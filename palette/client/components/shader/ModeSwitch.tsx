import { useState, type ReactNode } from "react";
import { AlignCenter, AlignLeft, AlignRight, ChevronDown, ImageIcon, Shapes, Square, Type, Upload, X } from "lucide-react";
import type { AdvancedParams, CreativeMode, ModeSettings, ShapeKind, ShapeSettings, TypeSettings, ImageSettings } from "../../lib/shader/types";
import { FONTS } from "../../lib/brand/fonts";
import { IMAGE_ACCEPT, SOFTNESS_SUPPORTED } from "../../lib/shader/engine/mask";
import { OPEN_KEY, SliderRow } from "./ui";

type Props = {
  mode: CreativeMode;
  onModeChange: (m: CreativeMode) => void;
  settings: ModeSettings;
  onSettingsChange: (s: ModeSettings) => void;
  imageName: string | null;
  imageError?: string | null;
  onImage: (file: File | null) => void;
  blendMode: AdvancedParams["blendMode"];
  onBlendChange: (b: AdvancedParams["blendMode"]) => void;
};

const SHAPES: { id: ShapeKind; label: string }[] = [
  { id: "rectangle", label: "Rectangle" },
  { id: "rounded", label: "Rounded" },
  { id: "circle", label: "Circle" },
  { id: "ellipse", label: "Ellipse" },
  { id: "triangle", label: "Triangle" },
  { id: "polygon", label: "Polygon" },
  { id: "star", label: "Star" },
  { id: "blob", label: "Blob" },
  { id: "ring", label: "Ring" },
];

const WEIGHTS = [
  { v: 300, label: "Light" },
  { v: 400, label: "Regular" },
  { v: 700, label: "Bold" },
  { v: 900, label: "Black" },
];

const TAB = "inline-flex items-center gap-ds-sm rounded-lg px-ds-lg py-ds-sm font-label text-[16px] text-[var(--sp-dark)] transition-colors hover:bg-[var(--sp-paper)] aria-selected:bg-[var(--sp-dark)] aria-selected:text-[var(--sp-paper)]";
const CHIP = "rounded-full border border-[var(--sp-line)] bg-white px-ds-md py-ds-xs font-label text-label text-[var(--sp-dark)] hover:border-[var(--sp-dark)] aria-checked:border-[var(--sp-dark)] aria-checked:bg-[var(--sp-dark)] aria-checked:text-[var(--sp-paper)]";
const FIELD = "ds-input h-[38px] min-h-0 rounded-lg border-[var(--sp-line)] bg-white py-0 text-[14px] text-[var(--sp-dark)]";
const PANEL = "flex flex-col gap-ds-md rounded-xl border border-[var(--sp-line)] bg-white p-ds-md";

function Label({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="font-label text-label text-[var(--sp-dark)]">
      {children}
    </label>
  );
}

function ColorField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-col gap-ds-xs">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-ds-xs">
        <span className="relative h-[38px] w-[38px] shrink-0 overflow-hidden rounded-lg border border-[var(--sp-line)]" style={{ backgroundColor: value }}>
          <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={`${label} picker`} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        </span>
        <input
          id={id}
          value={value}
          onChange={(e) => /^#[0-9a-f]{6}$/i.test(e.target.value) && onChange(e.target.value)}
          className={`${FIELD} w-full font-caption uppercase`}
          spellCheck={false}
        />
      </div>
    </div>
  );
}

function TypePanel({ text, t, onText, onType }: { text: string; t: TypeSettings; onText: (v: string) => void; onType: (t: TypeSettings) => void }) {
  const set = <K extends keyof TypeSettings>(k: K, v: TypeSettings[K]) => onType({ ...t, [k]: v });
  return (
    <div className={PANEL}>
      <div className="grid grid-cols-1 gap-ds-md lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-ds-xs">
          <Label htmlFor="sp-text">Your text</Label>
          <textarea
            id="sp-text"
            value={text}
            maxLength={120}
            rows={2}
            onChange={(e) => onText(e.target.value)}
            placeholder="Type a word or headline. Press Return for a new line."
            className="ds-input min-h-[80px] resize-y rounded-lg border-[var(--sp-line)] bg-white text-[var(--sp-dark)]"
          />
        </div>
        <div className="grid grid-cols-2 gap-ds-sm">
          <div className="flex flex-col gap-ds-xs">
            <Label htmlFor="sp-font">Font</Label>
            <select id="sp-font" value={t.font} onChange={(e) => set("font", e.target.value)} className={FIELD}>
              {FONTS.map((f) => (
                <option key={f.name} value={f.name}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-ds-xs">
            <Label htmlFor="sp-weight">Weight</Label>
            <select id="sp-weight" value={t.weight} onChange={(e) => set("weight", Number(e.target.value))} className={FIELD}>
              {WEIGHTS.map((w) => (
                <option key={w.v} value={w.v}>
                  {w.label}
                </option>
              ))}
            </select>
          </div>
          <div className="col-span-2 flex items-end justify-between gap-ds-sm">
            <div role="radiogroup" aria-label="Alignment" className="inline-flex gap-[2px] rounded-lg border border-[var(--sp-line)] bg-white p-[2px]">
              {(
                [
                  ["left", AlignLeft],
                  ["center", AlignCenter],
                  ["right", AlignRight],
                ] as const
              ).map(([a, Icon]) => (
                <button
                  key={a}
                  type="button"
                  role="radio"
                  aria-checked={t.align === a}
                  aria-label={`Align ${a}`}
                  onClick={() => set("align", a)}
                  className="rounded-md px-ds-sm py-ds-xs text-[var(--sp-dark)] aria-checked:bg-[var(--sp-dark)] aria-checked:text-[var(--sp-paper)]"
                >
                  <Icon className="h-4 w-4" />
                </button>
              ))}
            </div>
            <div role="radiogroup" aria-label="Where the shader goes" className="inline-flex gap-[2px] rounded-lg border border-[var(--sp-line)] bg-white p-[2px]">
              <button type="button" role="radio" aria-checked={t.fill === "inside"} onClick={() => set("fill", "inside")} className="rounded-md px-ds-sm py-ds-xs font-label text-label text-[var(--sp-dark)] aria-checked:bg-[var(--sp-dark)] aria-checked:text-[var(--sp-paper)]">
                Inside text
              </button>
              <button type="button" role="radio" aria-checked={t.fill === "behind"} onClick={() => set("fill", "behind")} className="rounded-md px-ds-sm py-ds-xs font-label text-label text-[var(--sp-dark)] aria-checked:bg-[var(--sp-dark)] aria-checked:text-[var(--sp-paper)]">
                Behind text
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-ds-md md:grid-cols-3 xl:grid-cols-5">
        <SliderRow id="sp-t-size" label="Size" value={t.size} min={4} max={80} step={1} unit="%" onChange={(v) => set("size", v)} />
        <SliderRow id="sp-t-track" label="Letter spacing" value={t.letterSpacing} min={-100} max={300} step={5} onChange={(v) => set("letterSpacing", v)} />
        <SliderRow id="sp-t-lead" label="Line spacing" value={t.lineHeight} min={70} max={180} step={1} unit="%" onChange={(v) => set("lineHeight", v)} />
        <SliderRow id="sp-t-x" label="Across" value={t.x} min={0} max={100} step={1} unit="%" onChange={(v) => set("x", v)} />
        <SliderRow id="sp-t-y" label="Down" value={t.y} min={0} max={100} step={1} unit="%" onChange={(v) => set("y", v)} />
      </div>
      <div className="grid grid-cols-2 gap-ds-md md:max-w-[440px]">
        <ColorField id="sp-t-bg" label="Background" value={t.background} onChange={(v) => set("background", v)} />
        {t.fill === "behind" && <ColorField id="sp-t-ink" label="Text color" value={t.ink} onChange={(v) => set("ink", v)} />}
      </div>
    </div>
  );
}

function ShapePanel({ shape, o, onShape, onOpts }: { shape: ShapeKind; o: ShapeSettings; onShape: (s: ShapeKind) => void; onOpts: (o: ShapeSettings) => void }) {
  const set = <K extends keyof ShapeSettings>(k: K, v: ShapeSettings[K]) => onOpts({ ...o, [k]: v });
  const corners = shape === "rounded" || shape === "triangle" || shape === "polygon" || shape === "star";
  const sides = shape === "polygon" || shape === "star";
  const inner = shape === "star" || shape === "ring";
  return (
    <div className={PANEL}>
      <div role="radiogroup" aria-label="Shape" className="flex flex-wrap items-center gap-ds-xs">
        {SHAPES.map((s) => (
          <button key={s.id} type="button" role="radio" aria-checked={shape === s.id} onClick={() => onShape(s.id)} className={CHIP}>
            {s.label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-ds-md md:grid-cols-3 xl:grid-cols-4">
        <SliderRow id="sp-s-size" label="Size" value={o.size} min={10} max={140} step={1} unit="%" onChange={(v) => set("size", v)} />
        <SliderRow id="sp-s-prop" label="Proportions" value={o.proportion} min={30} max={300} step={5} unit="%" onChange={(v) => set("proportion", v)} />
        <SliderRow id="sp-s-rot" label="Rotation" value={o.rotation} min={-180} max={180} step={1} unit="°" onChange={(v) => set("rotation", v)} />
        <SliderRow id="sp-s-x" label="Across" value={o.x} min={0} max={100} step={1} unit="%" onChange={(v) => set("x", v)} />
        <SliderRow id="sp-s-y" label="Down" value={o.y} min={0} max={100} step={1} unit="%" onChange={(v) => set("y", v)} />
        {corners && <SliderRow id="sp-s-rad" label="Corner radius" value={o.radius} min={0} max={50} step={1} unit="%" onChange={(v) => set("radius", v)} />}
        {sides && <SliderRow id="sp-s-sides" label={shape === "star" ? "Points" : "Sides"} value={o.sides} min={3} max={12} step={1} onChange={(v) => set("sides", v)} />}
        {inner && <SliderRow id="sp-s-inner" label="Inner size" value={o.inner} min={10} max={90} step={1} unit="%" onChange={(v) => set("inner", v)} />}
        {SOFTNESS_SUPPORTED && <SliderRow id="sp-s-soft" label="Edge softness" value={o.softness} min={0} max={40} step={1} unit="%" onChange={(v) => set("softness", v)} />}
      </div>
      <div className="md:max-w-[220px]">
        <ColorField id="sp-s-bg" label="Background" value={o.background} onChange={(v) => set("background", v)} />
      </div>
    </div>
  );
}

/** A labeled row of either/or buttons. */
function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string, string?][]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-col gap-ds-xs">
      <span className="font-label text-label text-[var(--sp-dark)]">{label}</span>
      <div role="radiogroup" aria-label={label} className="inline-flex gap-[2px] self-start rounded-lg border border-[var(--sp-line)] bg-white p-[2px]">
        {options.map(([v, text, hint]) => (
          <button key={v} type="button" role="radio" aria-checked={value === v} title={hint} onClick={() => onChange(v)} className="rounded-md px-ds-sm py-ds-xs font-label text-label text-[var(--sp-dark)] aria-checked:bg-[var(--sp-dark)] aria-checked:text-[var(--sp-paper)]">
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

function ImagePanel({ name, error, s, onImage, onImg, blend, onBlend }: { name: string | null; error?: string | null; s: ImageSettings; onImage: (f: File | null) => void; onImg: (s: ImageSettings) => void; blend: AdvancedParams["blendMode"]; onBlend: (b: AdvancedParams["blendMode"]) => void }) {
  const set = <K extends keyof ImageSettings>(k: K, v: ImageSettings[K]) => onImg({ ...s, [k]: v });
  return (
    <div className={PANEL}>
      <div className="flex flex-wrap items-center gap-ds-sm">
        <label className="ds-button cursor-pointer rounded-lg bg-[var(--sp-dark)] px-ds-md text-[var(--sp-paper)] focus-within:outline-2 focus-within:outline-[var(--sp-dark)] hover:bg-[var(--sp-ink)]">
          <Upload className="h-4 w-4" />
          {name ? "Replace image" : "Upload image"}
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
        </label>
        <p className="min-w-0 flex-1 truncate font-caption text-caption text-[var(--sp-mid)]" role={error ? "alert" : undefined}>
          {error ?? name ?? "PNG, JPEG, WebP or SVG. Transparent images keep their transparency. Your image stays in this browser."}
        </p>
        {name && (
          <button type="button" onClick={() => onImage(null)} aria-label="Remove image" className="rounded-full p-ds-xs text-[var(--sp-dark)] hover:bg-[var(--sp-line)]">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      {name && (
        <>
          <div className="flex flex-wrap items-end gap-ds-md">
            <Choice
              label="Fit"
              value={s.fit}
              onChange={(v) => set("fit", v)}
              options={[
                ["cover", "Fill frame"],
                ["contain", "Fit inside"],
                ["fill", "Stretch"],
              ]}
            />
            {s.fit !== "contain" && (
              <Choice
                label="Edges"
                value={s.edges}
                onChange={(v) => set("edges", v)}
                options={[
                  ["mirror", "Mirror", "The photo reflects past its edges, so the frame stays full"],
                  ["stretch", "Smear", "The photo's edge colors pull outward"],
                  ["open", "Open", "Empty space shows where the effect reaches past the photo"],
                ]}
              />
            )}
            <div className="flex flex-col gap-ds-xs">
              <Label htmlFor="sp-blend-img">Blend</Label>
              <select id="sp-blend-img" value={blend} onChange={(e) => onBlend(e.target.value as AdvancedParams["blendMode"])} className={FIELD}>
                <option value="normal">Normal</option>
                <option value="screen">Screen</option>
                <option value="multiply">Multiply</option>
                <option value="overlay">Overlay</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-ds-md md:grid-cols-4">
            <SliderRow id="sp-i-amt" label="Effect strength" value={s.amount} min={0} max={100} step={1} unit="%" onChange={(v) => set("amount", v)} />
            <SliderRow id="sp-i-zoom" label="Zoom" value={s.zoom} min={0.5} max={4} step={0.05} unit="×" onChange={(v) => set("zoom", v)} />
            <SliderRow id="sp-i-x" label="Move across" value={s.x} min={-50} max={50} step={1} unit="%" onChange={(v) => set("x", v)} />
            <SliderRow id="sp-i-y" label="Move down" value={s.y} min={-50} max={50} step={1} unit="%" onChange={(v) => set("y", v)} />
          </div>
        </>
      )}
    </div>
  );
}

export function ModeSwitch({ mode, onModeChange, settings, onSettingsChange, imageName, imageError, onImage, blendMode, onBlendChange }: Props) {
  const patch = (p: Partial<ModeSettings>) => onSettingsChange({ ...settings, ...p });
  const [open, setOpen] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(OPEN_KEY) || "{}").mode ?? true;
    } catch {
      return true;
    }
  });
  const toggle = () => {
    const next = !open;
    setOpen(next);
    try {
      localStorage.setItem(OPEN_KEY, JSON.stringify({ ...JSON.parse(localStorage.getItem(OPEN_KEY) || "{}"), mode: next }));
    } catch {
      /* private mode */
    }
  };
  return (
    <div className="flex flex-col gap-ds-sm">
      <div className="flex min-w-0 items-center gap-ds-md">
        <button type="button" aria-expanded={open} aria-controls="sp-mode-body" aria-label={open ? "Hide mode settings" : "Show mode settings"} onClick={toggle} className="group flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--sp-line)] bg-white text-[var(--sp-dark)] hover:border-[var(--sp-dark)]">
          <ChevronDown className="h-4 w-4 transition-transform group-aria-[expanded=false]:-rotate-90" />
        </button>
        <div className="min-w-0 max-md:overflow-x-auto max-md:pb-[2px]">
        <div role="tablist" aria-label="Creative mode" className="inline-flex shrink-0 gap-ds-xs rounded-xl border border-[var(--sp-soft)] bg-[var(--sp-line)] p-ds-xs">
          <button type="button" role="tab" aria-selected={mode === "background"} onClick={() => onModeChange("background")} className={TAB}>
            <Square className="h-4 w-4" />
            Background
          </button>
          <button type="button" role="tab" aria-selected={mode === "image"} onClick={() => onModeChange("image")} className={TAB}>
            <ImageIcon className="h-4 w-4" />
            Image
          </button>
          <button type="button" role="tab" aria-selected={mode === "typography"} onClick={() => onModeChange("typography")} className={TAB}>
            <Type className="h-4 w-4" />
            Typography
          </button>
          <button type="button" role="tab" aria-selected={mode === "shape"} onClick={() => onModeChange("shape")} className={TAB}>
            <Shapes className="h-4 w-4" />
            Shape
          </button>
        </div>
        </div>
        {open && mode === "background" && <p className="min-w-0 flex-1 line-clamp-2 px-ds-xs font-caption text-caption text-[var(--sp-mid)]">A standalone background or texture — great for heroes, wallpapers and brand fields.</p>}
      </div>

      {open && (
      <div id="sp-mode-body" className="flex flex-col gap-ds-sm empty:hidden">
      {mode === "image" && <ImagePanel name={imageName} error={imageError} s={settings.image} onImage={onImage} onImg={(image) => patch({ image })} blend={blendMode} onBlend={onBlendChange} />}
      {mode === "typography" && <TypePanel text={settings.text} t={settings.type} onText={(text) => patch({ text })} onType={(type) => patch({ type })} />}
      {mode === "shape" && <ShapePanel shape={settings.shape} o={settings.shapeOpts} onShape={(shape) => patch({ shape })} onOpts={(shapeOpts) => patch({ shapeOpts })} />}
      </div>
      )}
    </div>
  );
}
