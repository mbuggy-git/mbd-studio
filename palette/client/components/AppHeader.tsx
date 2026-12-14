import { ACCENT } from "../lib/accents";
import { Search, Shuffle, X } from "lucide-react";
import { ConfirmClearButton } from "./ConfirmClearButton";
import { PaletteHeader } from "./PaletteHeader";

type Props = {
  query: string;
  onQueryChange: (value: string) => void;
  onSurprise: () => void;
  onClearAll: () => void;
  selectedCount: number;
  totalCount: number;
};

export function AppHeader({ query, onQueryChange, onSurprise, onClearAll, selectedCount, totalCount }: Props) {
  return (
    <PaletteHeader
      current="vocabulary"
      eyebrow="A visual thesaurus for art directors"
      title={<>Art <em className="text-[var(--ap-mist)]">Palette</em></>}
      tagline="See it. Say it. Prompt it."
      intro="You can see it — now say it. Hover a word to see what it means, collect the ones that match the picture in your head, and turn them into a precise image prompt."
      colors={{ rule: "border-border", eyebrow: "text-[var(--ap-pale)]", title: "text-primary", tagline: "text-[var(--ap-mist)]", intro: "text-[var(--ap-pale)]" }}
    >
      <div className="flex items-center gap-ds-sm">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-ds-md top-1/2 h-4 w-4 -translate-y-1/2 text-[color-mix(in_srgb,var(--primary)_30%,var(--muted-foreground))]" />
            <input
              type="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Search all categories — try “glow”, “angle” or “print”"
              aria-label="Search vocabulary"
              className="ds-input w-full rounded-lg bg-[color-mix(in_srgb,var(--primary)_4%,var(--background))] pl-10 pr-10" />
            
            {query &&
            <button
              type="button"
              onClick={() => onQueryChange("")}
              aria-label="Clear search"
              className="absolute right-ds-sm top-1/2 -translate-y-1/2 rounded-full p-ds-xs text-[color-mix(in_srgb,var(--primary)_30%,var(--muted-foreground))] hover:bg-[color-mix(in_srgb,var(--primary)_12%,var(--background))] hover:text-primary">
              
                <X className="h-4 w-4" />
              </button>
            }
          </div>
          <button type="button" onClick={onSurprise} title="Creative Remix: replaces your picks with a fresh combination across categories" className={`ds-button ds-button-primary h-[42px] rounded-lg px-ds-lg ${ACCENT.art}`}>
            <Shuffle className="h-4 w-4" />
            Remix All
          </button>
        </div>
        <div data-squeeze className="flex flex-wrap items-center gap-ds-sm">
        <ConfirmClearButton
          onConfirm={onClearAll}
          title="Start over?"
          message="This clears every selected word, your brief, the search and the generated prompt." />
        <p className="font-caption text-caption text-[color-mix(in_srgb,var(--primary)_30%,var(--muted-foreground))]" style={{ color: "var(--ap-pale)" }}>
          {selectedCount} of {totalCount} words selected · Remix All replaces your picks
        </p>
        </div>
    </PaletteHeader>
  );
}
