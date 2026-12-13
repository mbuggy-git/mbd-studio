import { ACCENT } from "../../lib/accents";
import { FolderOpen, Plus, Save, Sparkles, Undo2 } from "lucide-react";
import { PaletteHeader } from "../PaletteHeader";
import { ConfirmClearButton } from "../ConfirmClearButton";

type Props = {
  onSurprise: () => void;
  onShowLibrary: () => void;
  onNew: () => void;
  onSave: () => void;
  isSaved: boolean;
  onUndo: () => void;
  canUndo: boolean;
  onClear: () => void;
};

const whiteButton =
  "ds-button h-[42px] rounded-lg border border-border bg-[color-mix(in_srgb,var(--primary)_4%,var(--background))] px-ds-md text-[#3f1a44] hover:border-foreground";
const pill =
  "inline-flex items-center gap-ds-xs rounded-full border border-[#f0dcf2]/40 px-ds-md py-ds-xs font-label text-label text-[#f8f1f8] transition-colors hover:bg-[#f8f1f8]/10 disabled:cursor-not-allowed disabled:opacity-40";

export function TypeHeader({ onSurprise, onShowLibrary, onNew, onSave, isSaved, onUndo, canUndo, onClear }: Props) {
  return (
    <PaletteHeader
      current="type"
      eyebrow="A typography playground for graphic designers"
      title={<>Type <em className="text-[#f3e1f5]">Palette</em></>}
      tagline="Pick. Pair. Compare."
      intro="Pick a display face, pair it with a supporting face, then color it. Every choice on the left shows up on the right. Add up to three options to compare side by side."
      colors={{ rule: "border-[#b77fbe]", eyebrow: "text-[#f0dcf2]", title: "text-[#3f1a44]", tagline: "text-[#f3e1f5]", intro: "text-white" }}
    >
      <div className="flex flex-wrap items-center gap-ds-sm">
          <button type="button" onClick={onShowLibrary} className={whiteButton}>
            <FolderOpen className="h-4 w-4" />
            Library
          </button>
          <button type="button" onClick={onNew} title="Start a new blank palette. Saved palettes stay in your library." className={whiteButton}>
            <Plus className="h-4 w-4" />
            New palette
          </button>
          <button type="button" onClick={onSurprise} title="Remix the option you're editing. Locked pieces stay." className={`ds-button ds-button-primary h-[42px] rounded-lg px-ds-lg ${ACCENT.type}`}>
            <Sparkles className="h-4 w-4" />
            Surprise Me
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-ds-sm">
          <button type="button" onClick={onSave} className={pill}>
            <Save className="h-4 w-4" />
            {isSaved ? "Update" : "Save palette"}
          </button>
          <button type="button" onClick={onUndo} disabled={!canUndo} className={pill}>
            <Undo2 className="h-4 w-4" />
            Undo
          </button>
          <ConfirmClearButton
            onConfirm={onClear}
            title="Start over from scratch?"
            message="This clears every option: fonts, sizes, colors and the preview copy. Saved palettes in your library stay safe, and Undo can bring this one back." />
        </div>
    </PaletteHeader>
  );
}
