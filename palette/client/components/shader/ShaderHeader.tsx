import { BookmarkPlus, Eraser, Sparkles } from "lucide-react";
import { PaletteHeader } from "../PaletteHeader";
import { ACCENT } from "../../lib/accents";
import { ThemeButton } from "./ThemeButton";

type Props = {
  onSurprise: () => void;
  onSave: () => void;
  onClearAll: () => void;
};

export function ShaderHeader({ onSurprise, onSave, onClearAll }: Props) {
  return (
    <PaletteHeader
      current="shader"
      menuStart={<ThemeButton />}
      eyebrow="A shader playground for visual designers"
      title={
        <>
          Shader <em className="text-[var(--sp-paper)]">Palette</em>
        </>
      }
      tagline="Explore. Customize. Create."
      intro="Pick a preset, choose where it lives — a background, an image, your type or a shape — then tune colors and movement until it feels right. Save your favorites to the Library."
      colors={{ rule: "border-[var(--sp-soft)] [--ring:#fff]", eyebrow: "text-[var(--sp-paper)]", title: "text-[var(--sp-dark)]", tagline: "text-[var(--sp-paper)]", intro: "text-white" }}
    >
      <div className="flex flex-wrap items-center gap-ds-sm">
        <button type="button" onClick={onSave} className="ds-button h-[42px] rounded-lg border border-[var(--sp-line)] bg-[var(--sp-paper)] px-ds-md text-[var(--sp-dark)] hover:border-[var(--sp-dark)]">
          <BookmarkPlus className="h-4 w-4" />
          Save to Library
        </button>
        <button type="button" onClick={onSurprise} title="A fresh variation of the shader you're editing" className={`ds-button ds-button-primary ${ACCENT.shader} h-[42px] rounded-lg px-ds-lg text-white`}>
          <Sparkles className="h-4 w-4" />
          Surprise Me
        </button>
        <button
          type="button"
          onClick={onClearAll}
          title="Start over: default preset, settings, motion and preview. Your Library is kept."
          className="ds-button h-[42px] rounded-lg border border-[var(--sp-paper)] bg-transparent px-ds-md text-[var(--sp-paper)] hover:bg-[var(--sp-paper)] hover:text-[var(--sp-dark)]"
        >
          <Eraser className="h-4 w-4" />
          Clear all
        </button>
      </div>
    </PaletteHeader>
  );
}
