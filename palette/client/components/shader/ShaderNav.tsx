import { LayoutGrid, Wand2 } from "lucide-react";

export type ShaderView = "studio" | "library";

export function ShaderNav({ view, onChange, libraryCount }: { view: ShaderView; onChange: (v: ShaderView) => void; libraryCount: number }) {
  return (
    <nav aria-label="Shader Palette sections" className="inline-flex gap-ds-xs rounded-xl border border-[var(--sp-soft)] bg-[var(--sp-line)] p-ds-xs">
      <button
        type="button"
        aria-current={view === "studio" ? "page" : undefined}
        onClick={() => onChange("studio")}
        className="inline-flex items-center gap-ds-sm rounded-lg px-ds-lg max-[359px]:px-ds-sm py-ds-sm font-label text-[16px] text-[var(--sp-dark)] transition-colors hover:bg-[var(--sp-paper)] aria-[current=page]:bg-[var(--sp-dark)] aria-[current=page]:text-[var(--sp-paper)]"
      >
        <Wand2 className="h-4 w-4" />
        Studio
      </button>
      <button
        type="button"
        aria-current={view === "library" ? "page" : undefined}
        onClick={() => onChange("library")}
        className="inline-flex items-center gap-ds-sm rounded-lg px-ds-lg max-[359px]:px-ds-sm py-ds-sm font-label text-[16px] text-[var(--sp-dark)] transition-colors hover:bg-[var(--sp-paper)] aria-[current=page]:bg-[var(--sp-dark)] aria-[current=page]:text-[var(--sp-paper)]"
      >
        <LayoutGrid className="h-4 w-4" />
        Library
        <span className="rounded-full bg-[var(--sp-paper)] px-ds-sm font-caption text-caption text-[var(--sp-dark)]">{libraryCount}</span>
      </button>
    </nav>
  );
}
