import { ACCENT } from "../../lib/accents";
import { useState, type CSSProperties } from "react";
import { Check, ChevronDown, ChevronsDownUp, ChevronsUpDown, Code2, Download, Eraser, Pencil, Plus, X } from "lucide-react";
import { optionCss } from "../../lib/type/css";
import { exportOptionsPng } from "../../lib/type/exportPng";
import { previewStyle, resolveFont } from "../../lib/brand/fonts";
import { PALETTE_ROLES } from "../../lib/brand/color";
import { BODY_PREVIEW_SIZE, darkColors, displaySpacingEm, leadingOf, MAX_OPTIONS, OPTION_LABELS, paragraphOf, paragraphs, type TypeOption } from "../../lib/type/state";

export type GroundMode = "both" | "light" | "dark";

/** Shows primary, secondary and accent as type in one theme. */
function GroundColors({ colors, fontStyle, inkColor }: { colors: string[]; fontStyle: CSSProperties; inkColor: string }) {
  return (
    <div className="grid grid-cols-3 gap-ds-md border-t pt-ds-md" style={{ borderColor: `${inkColor}33` }}>
      {colors.map((hex, k) => (
        <div key={k} className="flex min-w-0 items-center gap-ds-sm">
          <span className="shrink-0 text-[40px] leading-none" style={{ ...fontStyle, color: hex }}>Aa</span>
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-caption text-caption" style={{ color: inkColor }}>{PALETTE_ROLES[k]}</span>
            <span className="truncate font-caption text-caption" style={{ color: inkColor, opacity: 0.75 }}>{hex.toUpperCase()}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

type Props = {
  options: TypeOption[];
  activeId: string;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onClear: (id: string) => void;
  onAdd: () => void;
  headline: string;
  body: string;
  mode: GroundMode;
  onModeChange: (m: GroundMode) => void;
};

export function TypePreview({ options, activeId, onSelect, onRemove, onClear, onAdd, headline, body, mode, onModeChange }: Props) {
  const head = headline.trim() || "Your headline";
  const copy = body.trim() || "Your body copy appears here.";
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const isCollapsed = (id: string) => collapsed.includes(id);
  const toggle = (id: string) => setCollapsed((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const othersOpen = options.some((o) => o.id !== activeId && !collapsed.includes(o.id));
  const collapseOthers = () => setCollapsed(options.filter((o) => o.id !== activeId).map((o) => o.id));
  const expandAll = () => setCollapsed([]);
  const [saving, setSaving] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const copyCss = async (o: TypeOption, index: number) => {
    try {
      await navigator.clipboard.writeText(optionCss(o, index));
      setCopied(o.id);
      setTimeout(() => setCopied((c) => (c === o.id ? null : c)), 1800);
    } catch (err) {
      console.error(err);
    }
  };
  const paras = paragraphs(copy);
  const savePng = async (id: string, index: number) => {
    setSaving(id);
    try {
      await exportOptionsPng(options, headline, body, index);
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(null);
    }
  };
  const addAndFocus = () => {
    setCollapsed(options.map((o) => o.id));
    onAdd();
  };

  return (
    <div className="flex flex-col gap-ds-md">
      <div className="flex flex-wrap items-center justify-between gap-ds-md">
        <div className="flex flex-col gap-1">
          <h2 className="font-heading text-heading text-[var(--tp-paper)]">Live preview</h2>
          <p className="font-caption text-caption text-[var(--tp-blush)]">
            {options.length} of {MAX_OPTIONS} options · click a card to edit it
          </p>
        </div>
        <div className="flex max-w-full flex-wrap items-center gap-ds-sm">
        {options.length > 1 && (
          <button
            type="button"
            onClick={othersOpen ? collapseOthers : expandAll}
            className="inline-flex items-center gap-ds-xs rounded-full border border-[var(--tp-line)] bg-white px-ds-md py-ds-sm font-label text-label font-medium text-[var(--tp-ink)] hover:border-foreground"
          >
            {othersOpen ? <ChevronsDownUp className="h-4 w-4" /> : <ChevronsUpDown className="h-4 w-4" />}
            {othersOpen ? "Collapse others" : "Expand all"}
          </button>
        )}
        <div role="group" aria-label="Background" data-mode={mode} className="group relative grid w-[300px] max-w-full grid-cols-3 rounded-full border border-[var(--tp-line)] bg-white p-1 shadow-[inset_0_1px_3px_color-mix(in_srgb,var(--tp-ink)_18%,transparent)]">
          <span aria-hidden="true" className="pointer-events-none absolute bottom-1 left-1 top-1 w-[calc((100%-8px)/3)] rounded-full bg-foreground shadow-[0_2px_6px_color-mix(in_srgb,var(--tp-shadow)_35%,transparent)] transition-transform duration-300 ease-out group-data-[mode=light]:translate-x-full group-data-[mode=dark]:translate-x-[200%]" />
          <button type="button" aria-pressed={mode === "both"} onClick={() => onModeChange("both")} className="relative z-10 rounded-full py-ds-xs text-center font-label text-label font-medium text-[var(--tp-deep)] transition-colors duration-300 aria-pressed:text-background">
            Both
          </button>
          <button type="button" aria-pressed={mode === "light"} onClick={() => onModeChange("light")} className="relative z-10 rounded-full py-ds-xs text-center font-label text-label font-medium text-[var(--tp-deep)] transition-colors duration-300 aria-pressed:text-background">
            Light
          </button>
          <button type="button" aria-pressed={mode === "dark"} onClick={() => onModeChange("dark")} className="relative z-10 rounded-full py-ds-xs text-center font-label text-label font-medium text-[var(--tp-deep)] transition-colors duration-300 aria-pressed:text-background">
            Dark
          </button>
        </div>
        </div>
      </div>

      {options.map((o, i) => {
        const d = resolveFont(o.display, [], "display");
        const b = resolveFont(o.body, [], "body");
        const p = o.palette;
        // The dark theme set: the light hues lightened to read on the deep neutral, unless the user set their own.
        const dark = darkColors(o);
        const dStyle = previewStyle(o.display, d);
        const headStyle = { ...dStyle, letterSpacing: `${displaySpacingEm(o, dStyle.letterSpacing as string | undefined)}em`, fontSize: `${o.displaySize}px`, lineHeight: leadingOf(o, "display"), marginBottom: paragraphOf(o, "display") };
        const kern = o.displayTracking ?? 0;
        const bodyStyle = { ...previewStyle(o.body, b), fontSize: `${BODY_PREVIEW_SIZE}px`, lineHeight: leadingOf(o, "body") };
        const gap = paragraphOf(o, "body");
        // Headline, then each body paragraph, spaced by the option's leading and paragraph settings.
        const text = (headColor: string, bodyColor: string, faded = false) => (
          <div>
            <p className="break-words" style={{ ...headStyle, color: headColor }}>{head}</p>
            {paras.map((t, k) => (
              <p key={k} className={`max-w-[62ch] ${faded ? "opacity-80" : ""}`} style={{ ...bodyStyle, color: bodyColor, marginBottom: k < paras.length - 1 ? gap : 0 }}>{t}</p>
            ))}
          </div>
        );
        const isActive = o.id === activeId;
        const shut = isCollapsed(o.id);
        return (
          <article
            key={o.id}
            aria-current={isActive ? "true" : undefined}
            aria-label={`Option ${OPTION_LABELS[i]}`}
            data-collapsed={shut ? "true" : undefined}
            onClick={() => onSelect(o.id)}
            className="group cursor-pointer rounded-xl border-2 border-transparent bg-[var(--tp-mist)] p-ds-md shadow-[0_12px_30px_-18px_color-mix(in_srgb,var(--tp-shadow)_60%,transparent)] transition-colors hover:border-[var(--tp-line)] aria-[current=true]:border-[var(--tp-ink)]"
          >
            <div className="mb-ds-md flex flex-wrap items-center justify-between gap-ds-sm px-ds-xs group-data-[collapsed=true]:mb-0">
              <div className="flex flex-col gap-1">
                <span className="font-caption text-caption uppercase tracking-[0.2em] text-[var(--tp-deep)]">Option {OPTION_LABELS[i]}</span>
                <p className="font-label text-label font-medium text-[var(--tp-ink)]">
                  {d.name} + {b.name} · {o.displaySize}px · kerning {kern > 0 ? `+${kern}` : kern}
                </p>
              </div>
              <div data-squeeze className="flex items-center gap-ds-xs">
                <button
                  type="button"
                  aria-pressed={isActive}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(o.id);
                  }}
                  className="inline-flex items-center gap-ds-xs rounded-full border border-border bg-white px-ds-md py-ds-xs font-label text-label text-[var(--tp-ink)] hover:border-foreground aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  {isActive ? "Editing" : "Edit"}
                </button>
                <button
                  type="button"
                  title={`Copy option ${OPTION_LABELS[i]} as CSS: font imports, colors, sizes, leading and spacing`}
                  onClick={(e) => {
                    e.stopPropagation();
                    copyCss(o, i);
                  }}
                  className="inline-flex items-center gap-ds-xs rounded-full border border-border bg-white px-ds-md py-ds-xs font-label text-label text-[var(--tp-ink)] hover:border-foreground"
                >
                  {copied === o.id ? <Check className="h-3.5 w-3.5" /> : <Code2 className="h-3.5 w-3.5" />}
                  {copied === o.id ? "Copied" : "Copy CSS"}
                </button>
                <button
                  type="button"
                  disabled={saving === o.id}
                  title={`Download a PNG of option ${OPTION_LABELS[i]} with fonts, sizes and color chips`}
                  onClick={(e) => {
                    e.stopPropagation();
                    savePng(o.id, i);
                  }}
                  className={`inline-flex items-center gap-ds-xs rounded-full px-ds-md py-ds-xs font-label text-label disabled:cursor-wait disabled:opacity-60 bg-primary text-white hover:bg-[color-mix(in_srgb,var(--primary)_88%,var(--foreground))] ${ACCENT.type}`}
                >
                  <Download className="h-3.5 w-3.5" />
                  {saving === o.id ? "Saving…" : "Save PNG"}
                </button>
                <button
                  type="button"
                  title={`Reset every choice on option ${OPTION_LABELS[i]}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (window.confirm(`Clear all choices on option ${OPTION_LABELS[i]}? Fonts, size, kerning and colors will reset.`)) onClear(o.id);
                  }}
                  className="inline-flex items-center gap-ds-xs rounded-full border border-border bg-white px-ds-md py-ds-xs font-label text-label text-[var(--tp-ink)] hover:border-destructive hover:text-destructive"
                >
                  <Eraser className="h-3.5 w-3.5" />
                  Clear all
                </button>
                {options.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove option ${OPTION_LABELS[i]}`}
                    title="Remove this option"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemove(o.id);
                    }}
                    className="rounded-full border border-border bg-white p-ds-xs text-[var(--tp-ink)] hover:border-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  aria-expanded={!shut}
                  aria-label={shut ? `Expand option ${OPTION_LABELS[i]}` : `Collapse option ${OPTION_LABELS[i]}`}
                  title={shut ? "Show this option" : "Collapse this option"}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggle(o.id);
                  }}
                  className="rounded-full border border-border bg-white p-ds-xs text-[var(--tp-ink)] hover:border-foreground"
                >
                  <ChevronDown className={shut ? "h-4 w-4 -rotate-90 transition-transform" : "h-4 w-4 transition-transform"} />
                </button>
              </div>
            </div>

            {!shut && (
            <div className="flex flex-col gap-ds-sm">
              {mode !== "dark" && (
                <div className="flex flex-col gap-ds-md overflow-hidden rounded-lg p-ds-xl" style={{ background: p[3].hex }}>
                  <span className="font-caption text-caption uppercase tracking-[0.2em]" style={{ color: p[2].hex }}>Light theme</span>
                  {text(p[0].hex, p[4].hex)}
                  <GroundColors colors={[p[0].hex, p[1].hex, p[2].hex]} fontStyle={dStyle} inkColor={p[4].hex} />
                </div>
              )}
              {mode !== "light" && (
                <div className="flex flex-col gap-ds-md overflow-hidden rounded-lg p-ds-xl" style={{ background: p[4].hex }}>
                  <span className="font-caption text-caption uppercase tracking-[0.2em]" style={{ color: dark[2] }}>Dark theme</span>
                  {text(dark[0], p[3].hex, true)}
                  <GroundColors colors={dark} fontStyle={dStyle} inkColor={p[3].hex} />
                </div>
              )}
              <div className="flex h-3 overflow-hidden rounded-full" aria-hidden="true">
                <div className="flex-[3]" style={{ background: p[0].hex }} />
                <div className="flex-[2]" style={{ background: p[1].hex }} />
                <div className="flex-1" style={{ background: p[2].hex }} />
                <div className="flex-[2]" style={{ background: p[3].hex }} />
                <div className="flex-[2]" style={{ background: p[4].hex }} />
              </div>
            </div>
            )}
          </article>
        );
      })}

      {options.length < MAX_OPTIONS && (
        <button
          type="button"
          onClick={addAndFocus}
          className="flex items-center justify-center gap-ds-sm rounded-xl border-2 border-dashed border-[var(--tp-haze)] px-ds-lg py-ds-xl font-label text-label text-[var(--tp-paper)] transition-colors hover:bg-[var(--tp-paper)]/10"
        >
          <Plus className="h-4 w-4" />
          Add option {OPTION_LABELS[options.length]} to compare
        </button>
      )}
    </div>
  );
}
