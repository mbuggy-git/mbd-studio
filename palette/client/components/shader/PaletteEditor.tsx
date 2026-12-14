import { useMemo, useState } from "react";
import { ArrowLeftRight, Check, ChevronDown, ChevronUp, ClipboardPaste, Copy, Dices, Eye, EyeOff, Lock, Plus, Unlock, X } from "lucide-react";
import { brandPalettes, harmoniousPalette, parseHexList } from "../../lib/shader/color";
import { copyText } from "../../lib/shader/export";

type Props = {
  colors: string[];
  locks: boolean[];
  /** One flag per color: hidden colors stay listed but the shader skips them. */
  hidden: boolean[];
  onChange: (colors: string[], locks: boolean[], hidden: boolean[]) => void;
};

const MIN = 2;
const MAX = 6;
const ROLES = ["Base", "Highlight", "Accent", "Depth", "Fifth", "Sixth"];
const ICON_BTN = "flex h-7 w-[26px] shrink-0 items-center justify-center rounded-md text-[var(--sp-dark)] hover:bg-[var(--sp-line)] disabled:cursor-not-allowed disabled:opacity-30 aria-pressed:bg-[var(--sp-dark)] aria-pressed:text-[var(--sp-paper)]";
const TOOL = "ds-button h-[34px] min-h-0 rounded-lg border border-[var(--sp-line)] bg-white px-ds-sm text-[13px] text-[var(--sp-dark)] hover:border-[var(--sp-dark)] disabled:cursor-not-allowed disabled:opacity-40";

/**
 * The output palette: 2–6 colors to add, remove, reorder, lock, hide, randomize,
 * reverse, copy or paste. These colors feed the shader only; the app's own
 * terracotta interface never changes.
 */
export function PaletteEditor({ colors, locks, hidden, onChange: emit }: Props) {
  const [paste, setPaste] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const lk = colors.map((_, i) => !!locks[i]);
  const hd = colors.map((_, i) => !!hidden[i]);
  const shownCount = hd.filter((h) => !h).length;
  // Most edits keep each color's hide flag with it; a whole new palette shows every color.
  const onChange = (c: string[], l: boolean[], h: boolean[] = c.map(() => false)) => emit(c, l, h);
  const brands = useMemo(() => brandPalettes(), []);

  const flash = (msg: string) => {
    setNote(msg);
    window.setTimeout(() => setNote(null), 1800);
  };
  const setAt = (i: number, hex: string) => onChange(colors.map((c, j) => (j === i ? hex.toUpperCase() : c)), lk, hd);
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    const c = [...colors];
    const l = [...lk];
    const h = [...hd];
    [c[i], c[j]] = [c[j], c[i]];
    [l[i], l[j]] = [l[j], l[i]];
    [h[i], h[j]] = [h[j], h[i]];
    onChange(c, l, h);
  };
  const remove = (i: number) => onChange(colors.filter((_, j) => j !== i), lk.filter((_, j) => j !== i), hd.filter((_, j) => j !== i));
  const add = () => onChange([...colors, harmoniousPalette(1)[0]], [...lk, false], [...hd, false]);
  const randomize = () => {
    const fresh = harmoniousPalette(colors.length);
    onChange(colors.map((c, i) => (lk[i] ? c : fresh[i])), lk, hd);
  };
  const applyPaste = (text: string) => {
    const hexes = parseHexList(text).slice(0, MAX);
    if (hexes.length < MIN) {
      flash("Paste at least two hex codes, like #FF8A5B #7B5CFF");
      return;
    }
    onChange(hexes, hexes.map(() => false));
    setPaste("");
    flash(`${hexes.length} colors pasted`);
  };

  return (
    <fieldset className="flex min-w-0 flex-col gap-ds-sm">
      <legend className="mb-ds-sm flex w-full items-baseline justify-between font-label text-label text-[var(--sp-dark)] max-xl:sr-only">
        Color palette
        <span className="font-caption text-caption text-[var(--sp-mid)]">
          {colors.length} of {MAX}
        </span>
      </legend>

      <div aria-hidden="true" className="h-3 rounded-full border border-[var(--sp-line)]" style={{ background: `linear-gradient(90deg, ${(shownCount >= 2 ? colors.filter((_, i) => !hd[i]) : colors).join(", ")})` }} />

      <ul className="flex flex-col gap-[6px]">
        {colors.map((c, i) => (
          <li key={i} className={`flex items-center gap-ds-xs ${hd[i] ? "[&>*:not(button)]:opacity-40" : ""}`}>
            <span className="relative block h-8 w-10 shrink-0 overflow-hidden rounded-md border border-[var(--sp-line)]" style={{ backgroundColor: c }}>
              <input type="color" value={c.toLowerCase()} onChange={(e) => setAt(i, e.target.value)} aria-label={`${ROLES[i]} color, pick`} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
            </span>
            <input
              value={c}
              aria-label={`${ROLES[i]} color, hex value`}
              onChange={(e) => {
                const v = e.target.value.trim();
                const hex = parseHexList(v)[0];
                if (hex && v.replace("#", "").length >= 6) setAt(i, hex);
              }}
              spellCheck={false}
              className="h-8 w-[80px] min-w-0 rounded-md border border-[var(--sp-line)] bg-white px-ds-xs font-caption text-[12px] uppercase text-[var(--sp-dark)]"
            />
            <span className="min-w-0 flex-1 truncate font-caption text-caption text-[var(--sp-mid)]">{ROLES[i]}</span>
            <button
              type="button"
              className={ICON_BTN}
              aria-pressed={lk[i]}
              aria-label={lk[i] ? `Unlock color ${i + 1}` : `Lock color ${i + 1} so Surprise Me keeps it`}
              title={lk[i] ? "Locked: Surprise Me keeps this color" : "Lock this color"}
              onClick={() => onChange(colors, lk.map((v, j) => (j === i ? !v : v)), hd)}
            >
              {lk[i] ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              className={ICON_BTN}
              aria-pressed={hd[i]}
              aria-label={hd[i] ? `Show color ${i + 1}` : `Hide color ${i + 1}`}
              title={hd[i] ? "Hidden: the shader skips this color" : shownCount <= MIN ? "At least two colors stay visible" : "Hide this color"}
              disabled={!hd[i] && shownCount <= MIN}
              onClick={() => onChange(colors, lk, hd.map((v, j) => (j === i ? !v : v)))}
            >
              {hd[i] ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
            <button type="button" className={`${ICON_BTN} max-sm:hidden`} aria-label={`Move color ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>
              <ChevronUp className="h-3.5 w-3.5" />
            </button>
            <button type="button" className={`${ICON_BTN} max-sm:hidden`} aria-label={`Move color ${i + 1} down`} disabled={i === colors.length - 1} onClick={() => move(i, 1)}>
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
            <button type="button" className={ICON_BTN} aria-label={`Remove color ${i + 1}`} disabled={colors.length <= MIN} onClick={() => remove(i)}>
              <X className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
      </ul>

      <div data-squeeze className="flex flex-wrap gap-ds-xs">
        <button type="button" className={TOOL} onClick={add} disabled={colors.length >= MAX}>
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
        <button type="button" className={TOOL} onClick={randomize} title="A new harmonious palette; locked colors stay">
          <Dices className="h-3.5 w-3.5" />
          Random
        </button>
        <button type="button" className={TOOL} onClick={() => onChange([...colors].reverse(), [...lk].reverse(), [...hd].reverse())}>
          <ArrowLeftRight className="h-3.5 w-3.5" />
          Reverse
        </button>
        <button type="button" className={TOOL} onClick={async () => flash((await copyText(colors.join(", "))) ? "Palette copied" : "Couldn't reach the clipboard")}>
          <Copy className="h-3.5 w-3.5" />
          Copy
        </button>
      </div>

      <div className="flex items-center gap-ds-xs">
        <label htmlFor="sp-paste" className="sr-only">
          Paste hex codes
        </label>
        <input
          id="sp-paste"
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
          onPaste={(e) => {
            const t = e.clipboardData.getData("text");
            if (parseHexList(t).length >= MIN) {
              e.preventDefault();
              applyPaste(t);
            }
          }}
          onKeyDown={(e) => e.key === "Enter" && applyPaste(paste)}
          placeholder="Paste hex codes: #FF8A5B, #7B5CFF…"
          className="h-[34px] min-w-0 flex-1 rounded-lg border border-[var(--sp-line)] bg-white px-ds-sm font-caption text-[12px] text-[var(--sp-dark)]"
        />
        <button type="button" className={TOOL} onClick={() => applyPaste(paste)} disabled={!paste.trim()}>
          <ClipboardPaste className="h-3.5 w-3.5" />
          Use
        </button>
      </div>

      {brands.length > 0 && (
        <div className="flex items-center gap-ds-xs">
          <label htmlFor="sp-brand-pal" className="shrink-0 font-caption text-caption text-[var(--sp-mid)]">
            From Brand Palette
          </label>
          <select
            id="sp-brand-pal"
            value=""
            onChange={(e) => {
              const b = brands.find((x) => x.id === e.target.value);
              if (b) {
                onChange(b.colors, b.colors.map(() => false));
                flash(`Using ${b.name}`);
              }
            }}
            className="h-[34px] min-w-0 flex-1 rounded-lg border border-[var(--sp-line)] bg-white px-ds-sm text-[13px] text-[var(--sp-dark)]"
          >
            <option value="">Choose a saved brand…</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <p aria-live="polite" className="min-h-[1em] font-caption text-caption text-[var(--sp-mid)]">
        {note && (
          <span className="inline-flex items-center gap-ds-xs">
            <Check className="h-3 w-3" />
            {note}
          </span>
        )}
      </p>
    </fieldset>
  );
}
