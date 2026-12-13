import { BookmarkPlus, Eraser, Sparkles } from "lucide-react";
import { PaletteHeader } from "../PaletteHeader";
import { ACCENT } from "../../lib/accents";

type Props = {
  onSurprise: () => void;
  onSave: () => void;
  onClearAll: () => void;
};

export function ShaderHeader({ onSurprise, onSave, onClearAll }: Props) {
  return (
    <PaletteHeader
      current="shader"
      eyebrow="A shader playground for visual designers"
      title={
        <>
          Shader <em className="text-[#F6EBE5]">Palette</em>
        </>
      }
      tagline="Explore. Customize. Create."
      intro="Pick a preset, choose where it lives — a background, an image, your type or a shape — then tune colors and movement until it feels right. Save your favorites to the Library."
      colors={{ rule: "border-[#BD9281] [--ring:#fff]", eyebrow: "text-[#F6EBE5]", title: "text-[#522E21]", tagline: "text-[#F6EBE5]", intro: "text-white" }}
    >
      <div className="flex flex-wrap items-center gap-ds-sm">
        <button type="button" onClick={onSave} className="ds-button h-[42px] rounded-lg border border-[#DFC3B6] bg-[#F6EBE5] px-ds-md text-[#522E21] hover:border-[#522E21]">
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
          className="ds-button h-[42px] rounded-lg border border-[#F6EBE5] bg-transparent px-ds-md text-[#F6EBE5] hover:bg-[#F6EBE5] hover:text-[#522E21]"
        >
          <Eraser className="h-4 w-4" />
          Clear all
        </button>
      </div>
    </PaletteHeader>
  );
}
