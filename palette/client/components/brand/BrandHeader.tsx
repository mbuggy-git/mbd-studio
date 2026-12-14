import { ACCENT } from "../../lib/accents";
import { FolderOpen, Plus, Save, Sparkles, Undo2 } from "lucide-react";
import type { SavedBrand } from "../../lib/brand/types";
import { PaletteHeader } from "../PaletteHeader";
import { ConfirmClearButton } from "../ConfirmClearButton";

type Props = {
  onSurprise: () => void;
  onUndo: () => void;
  onClear: () => void;
  canUndo: boolean;
  onSave: () => void;
  isSaved: boolean;
  library?: SavedBrand[];
  onOpen?: (id: string) => void;
  onShowLibrary: () => void;
  onNew: () => void;
  aiLabel: string;
};

export function BrandHeader({ onSurprise, onUndo, onClear, canUndo, onSave, isSaved, onShowLibrary, onNew, aiLabel }: Props) {
  return (
    <PaletteHeader
      current="brand"
      eyebrow="An interactive brand identity playground"
      title={<>Brand <em className="text-[var(--bp-paper)]">Palette</em></>}
      tagline="Name it. Style it. Prompt it."
      intro={'Start with what the brand does. Name the brand, then style it yourself or hit "Surprise Me". Enter the Prompt Studio, and leave with a prompt ready for any AI design tool.'}
      colors={{ rule: "border-[color-mix(in_srgb,var(--primary)_40%,var(--border))] [--ring:#fff]", eyebrow: "text-white", title: "text-[var(--bp-ink)]", tagline: "text-[var(--bp-paper)]", intro: "text-white" }}
    >
      <div data-squeeze className="flex flex-wrap items-center gap-ds-sm" data-oid="0e02f8f6bb">
          <button type="button" onClick={onShowLibrary} className="ds-button h-[42px] rounded-lg border border-border bg-[color-mix(in_srgb,var(--primary)_4%,var(--background))] px-ds-md text-foreground hover:border-foreground" data-oid="632dabd27c">
            <FolderOpen className="h-4 w-4" data-oid="1ace29006d" />
            Library
          </button>
          <button type="button" onClick={onNew} title="Start a new blank brand. Saved brands stay in your library." className="ds-button h-[42px] rounded-lg border border-border bg-[color-mix(in_srgb,var(--primary)_4%,var(--background))] px-ds-md text-foreground hover:border-foreground">
            <Plus className="h-4 w-4" />
            New brand
          </button>
          <button type="button" onClick={onSurprise} title="Invent a new brand direction" className={`ds-button ds-button-primary h-[42px] rounded-lg px-ds-lg ${ACCENT.brand}`} data-oid="215e18e7a5">
            <Sparkles className="h-4 w-4" data-oid="77a182ef80" />
            Surprise Me
          </button>
        </div>
        <div data-squeeze className="flex flex-wrap items-center gap-ds-sm" data-oid="a813e14770">
          <button type="button" onClick={onSave} className="inline-flex items-center gap-ds-xs rounded-full border border-[var(--bp-soft)]/40 px-ds-md py-ds-xs font-label text-label text-[var(--bp-paper)] transition-colors hover:bg-[var(--bp-paper)]/10" data-oid="4e777d9dd1" data-oid-text-editable="false">
            <Save className="h-4 w-4" data-oid="9a323fd4d3" />
            {isSaved ? "Update" : "Save brand"}
          </button>
          <button type="button" onClick={onUndo} disabled={!canUndo} className="inline-flex items-center gap-ds-xs rounded-full border border-[var(--bp-soft)]/40 px-ds-md py-ds-xs font-label text-label text-[var(--bp-paper)] transition-colors hover:bg-[var(--bp-paper)]/10 disabled:cursor-not-allowed disabled:opacity-40" data-oid="9d1196d259">
            <Undo2 className="h-4 w-4" data-oid="ef31b7aea1" />
            Undo
          </button>
          <ConfirmClearButton
            tone="olive"
            onConfirm={onClear}
            title="Start over from scratch?"
            message="This clears every section — concept, personality, color, type, logo, copy, imagery and prompts. Saved brands in your library stay safe, and Undo can bring this one back." />
        </div>
    </PaletteHeader>
  );
}
