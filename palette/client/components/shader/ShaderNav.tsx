import { LayoutGrid, Wand2 } from "lucide-react";

export type ShaderView = "studio" | "library";

export function ShaderNav({ view, onChange, libraryCount }: { view: ShaderView; onChange: (v: ShaderView) => void; libraryCount: number }) {
  return (
    <nav aria-label="Shader Palette sections" className="inline-flex gap-ds-xs rounded-xl border border-[#BD9281] bg-[#DFC3B6] p-ds-xs">
      <button
        type="button"
        aria-current={view === "studio" ? "page" : undefined}
        onClick={() => onChange("studio")}
        className="inline-flex items-center gap-ds-sm rounded-lg px-ds-lg py-ds-sm font-label text-[16px] text-[#522E21] transition-colors hover:bg-[#F6EBE5] aria-[current=page]:bg-[#522E21] aria-[current=page]:text-[#F6EBE5]"
      >
        <Wand2 className="h-4 w-4" />
        Studio
      </button>
      <button
        type="button"
        aria-current={view === "library" ? "page" : undefined}
        onClick={() => onChange("library")}
        className="inline-flex items-center gap-ds-sm rounded-lg px-ds-lg py-ds-sm font-label text-[16px] text-[#522E21] transition-colors hover:bg-[#F6EBE5] aria-[current=page]:bg-[#522E21] aria-[current=page]:text-[#F6EBE5]"
      >
        <LayoutGrid className="h-4 w-4" />
        Library
        <span className="rounded-full bg-[#F6EBE5] px-ds-sm font-caption text-caption text-[#522E21]">{libraryCount}</span>
      </button>
    </nav>
  );
}
