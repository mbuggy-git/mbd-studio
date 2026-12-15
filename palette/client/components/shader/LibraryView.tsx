import { useRef, useState } from "react";
import { Copy, Download, Heart, ImageIcon, Pencil, Search, SquarePen, Trash2, Upload } from "lucide-react";
import { downloadText, fileSlug, filterLibrary, libraryFile, parseShaderFile, type LibrarySort } from "../../lib/shader/library";
import { useThumbnail } from "../../lib/shader/engine/thumbnails";
import { CATEGORIES, categoryLabel, presetById } from "../../lib/shader/presets";
import type { CategoryId, SavedShader } from "../../lib/shader/types";
import type { ShaderPreset } from "../../lib/shader/types";

/** The saved snapshot, or the preset's own thumbnail for older saves. */
function LibThumb({ item, preset }: { item: SavedShader; preset: ShaderPreset }) {
  const fallback = useThumbnail(preset);
  const src = item.thumb ?? fallback;
  return (
    <span className="relative block aspect-[4/3] w-full overflow-hidden bg-[var(--sp-line)]">
      {src && <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" />}
      {item.image && (
        <span data-tip={item.image.name} className="absolute left-ds-sm top-ds-sm flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white">
          <ImageIcon className="h-3.5 w-3.5" />
        </span>
      )}
    </span>
  );
}

type Props = {
  items: SavedShader[];
  onOpen: (s: SavedShader) => void;
  onToggleFavorite: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onGoStudio: () => void;
  onImport: (items: SavedShader[]) => void;
  status: "loading" | "ready" | "unavailable";
};

const fmt = (t: number) => new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

export function LibraryView({ items, onOpen, onToggleFavorite, onRename, onDuplicate, onDelete, onGoStudio, onImport, status }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const importFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error("That file is over 20 MB.");
      const added = parseShaderFile(await file.text());
      onImport(added);
      setNote({ text: `Imported ${added.length} shader${added.length === 1 ? "" : "s"}.` });
    } catch (e) {
      setNote({ text: e instanceof Error ? e.message : "That file couldn't be imported.", error: true });
    }
    if (fileRef.current) fileRef.current.value = "";
  };
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sort, setSort] = useState<LibrarySort>("modified");
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  const list = filterLibrary(items, { query, category, favoritesOnly, sort });

  const commit = (id: string) => {
    if (draft.trim()) onRename(id, draft.trim());
    setEditing(null);
  };

  return (
    <section aria-labelledby="sp-library-title" className="flex flex-col gap-ds-lg">
      <div className="flex flex-col gap-ds-md rounded-xl border border-[var(--sp-line)] bg-[var(--sp-paper)] p-ds-lg">
        <div className="flex flex-wrap items-end justify-between gap-ds-md">
          <div className="flex flex-col gap-ds-xs">
            <p className="font-caption text-caption uppercase tracking-[0.2em] text-[var(--sp-mid)]">Your saved shaders</p>
            <h2 id="sp-library-title" className="font-display text-[40px] font-semibold leading-none tracking-[-0.02em] text-[var(--sp-dark)]">
              Library
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-ds-sm">
            <p className="font-caption text-caption text-[var(--sp-mid)]">
              {list.length} of {items.length} shown
            </p>
            <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => importFile(e.target.files?.[0])} />
            <button type="button" onClick={() => fileRef.current?.click()} className="ds-button h-[36px] min-h-0 rounded-lg border border-[var(--sp-line)] bg-white px-ds-md text-[14px] text-[var(--sp-dark)] hover:border-[var(--sp-dark)]">
              <Upload className="h-4 w-4" />
              Import
            </button>
            <button
              type="button"
              disabled={!items.length}
              onClick={() => downloadText(`shader-palette-library-${new Date().toISOString().slice(0, 10)}.json`, libraryFile(items))}
              className="ds-button h-[36px] min-h-0 rounded-lg border border-[var(--sp-line)] bg-white px-ds-md text-[14px] text-[var(--sp-dark)] hover:border-[var(--sp-dark)] disabled:opacity-40"
            >
              <Download className="h-4 w-4" />
              Export all
            </button>
          </div>
        </div>
        {(note || status !== "ready") && (
          <p role={note?.error || status === "unavailable" ? "alert" : "status"} className={`font-caption text-caption ${note?.error || status === "unavailable" ? "text-[#8A2B1A]" : "text-[var(--sp-mid)]"}`}>
            {status === "loading"
              ? "Opening your Library…"
              : status === "unavailable"
                ? "This browser isn't letting Shader Palette store data (private browsing can do this). Saves will last until you close the tab; use Export all to keep them."
                : note?.text}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-ds-sm">
          <div className="relative min-w-[280px] flex-1">
            <Search className="pointer-events-none absolute left-ds-md top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sp-mid)]" />
            <label htmlFor="sp-lib-search" className="sr-only">
              Search Library
            </label>
            <input id="sp-lib-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name or effect" className="ds-input w-full rounded-lg border-[var(--sp-line)] bg-white pl-10 text-[var(--sp-dark)]" />
          </div>
          <label htmlFor="sp-lib-cat" className="sr-only">
            Category
          </label>
          <select id="sp-lib-cat" value={category} onChange={(e) => setCategory(e.target.value as CategoryId | "all")} className="ds-input rounded-lg border-[var(--sp-line)] bg-white text-[var(--sp-dark)]">
            <option value="all">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <label htmlFor="sp-lib-sort" className="sr-only">
            Sort
          </label>
          <select id="sp-lib-sort" value={sort} onChange={(e) => setSort(e.target.value as LibrarySort)} className="ds-input rounded-lg border-[var(--sp-line)] bg-white text-[var(--sp-dark)]">
            <option value="modified">Recently modified</option>
            <option value="created">Date created</option>
            <option value="name">Name A–Z</option>
          </select>
          <button
            type="button"
            aria-pressed={favoritesOnly}
            onClick={() => setFavoritesOnly((v) => !v)}
            className="ds-button h-[42px] rounded-lg border border-[var(--sp-line)] bg-white px-ds-md text-[var(--sp-dark)] hover:border-[var(--sp-dark)] aria-pressed:border-[var(--sp-dark)] aria-pressed:bg-[var(--sp-dark)] aria-pressed:text-[var(--sp-paper)]"
          >
            <Heart className="h-4 w-4" />
            Favorites
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-ds-md rounded-xl border border-dashed border-[var(--sp-line)] bg-[var(--sp-paper)]/60 px-ds-xl py-ds-3xl text-center">
          <h3 className="font-display text-[32px] font-semibold leading-none text-[var(--sp-dark)]">{status === "loading" ? "Opening your Library…" : "Your Library is empty"}</h3>
          <p className="max-w-md text-body text-[var(--sp-dark)]">Customize a shader in the Studio and choose Save to Library. Everything — colors, motion and aspect ratio — comes back exactly as you left it.</p>
          <button type="button" onClick={onGoStudio} className="ds-button rounded-lg bg-[var(--sp-dark)] px-ds-lg text-[var(--sp-paper)] hover:bg-[var(--sp-ink)]">
            Open the Studio
          </button>
        </div>
      ) : list.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--sp-line)] bg-[var(--sp-paper)]/60 px-ds-xl py-ds-2xl text-center">
          <p className="text-body text-[var(--sp-dark)]">Nothing matches those filters.</p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-ds-lg sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {list.map((s, index) => {
            const preset = presetById(s.presetId);
            return (
              <li key={s.id} data-index={index} className="flex flex-col overflow-hidden rounded-xl border border-[var(--sp-line)] bg-[var(--sp-paper)]">
                <button type="button" onClick={() => onOpen(s)} aria-label={`Edit ${s.name}`} className="group relative block">
                  <LibThumb item={s} preset={preset} />
                  <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 font-label text-label text-transparent transition-colors group-hover:bg-black/30 group-hover:text-white">
                    Open in Studio
                  </span>
                </button>
                <div className="flex flex-col gap-ds-sm p-ds-md">
                  <div className="flex items-start justify-between gap-ds-sm">
                    {editing === s.id ? (
                      <input
                        autoFocus
                        value={draft}
                        aria-label="Shader name"
                        onChange={(e) => setDraft(e.target.value)}
                        onBlur={() => commit(s.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") commit(s.id);
                          if (e.key === "Escape") setEditing(null);
                        }}
                        className="ds-input min-h-0 flex-1 rounded-md border-[var(--sp-soft)] bg-white px-ds-sm py-ds-xs text-[var(--sp-dark)]"
                      />
                    ) : (
                      <h3 className="font-display text-[20px] font-semibold leading-tight text-[var(--sp-dark)]">{s.name}</h3>
                    )}
                    <button type="button" aria-pressed={s.favorite} aria-label={s.favorite ? "Remove from favorites" : "Add to favorites"} onClick={() => onToggleFavorite(s.id)} className="rounded-full p-ds-xs text-[var(--sp-soft)] hover:text-[var(--sp-dark)] aria-pressed:text-[var(--sp-dark)]">
                      <Heart className="h-5 w-5" fill={s.favorite ? "currentColor" : "none"} />
                    </button>
                  </div>
                  <p className="font-caption text-caption text-[var(--sp-mid)]">
                    {preset.name} · {categoryLabel(s.category)} · {s.preview.aspect} · {s.mode}
                  </p>
                  <p className="font-caption text-[11px] text-[var(--sp-mid)]">
                    Created {fmt(s.createdAt)} · Edited {fmt(s.updatedAt)}
                  </p>
                  <div data-squeeze="row" className="flex gap-ds-xs border-t border-[var(--sp-line)] pt-ds-sm">
                    <button type="button" onClick={() => onOpen(s)} className="ds-button min-h-[32px] rounded-md px-ds-sm text-[var(--sp-dark)] hover:bg-[var(--sp-line)]">
                      <SquarePen className="h-4 w-4" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(s.id);
                        setDraft(s.name);
                      }}
                      className="ds-button min-h-[32px] rounded-md px-ds-sm text-[var(--sp-dark)] hover:bg-[var(--sp-line)]"
                    >
                      <Pencil className="h-4 w-4" />
                      Rename
                    </button>
                    <button type="button" onClick={() => onDuplicate(s.id)} className="ds-button min-h-[32px] rounded-md px-ds-sm text-[var(--sp-dark)] hover:bg-[var(--sp-line)]">
                      <Copy className="h-4 w-4" />
                      Duplicate
                    </button>
                    <button type="button" onClick={() => downloadText(`${fileSlug(s.name)}.json`, libraryFile([s]))} aria-label={`Download ${s.name} settings`} title="Download settings (.json)" className="ds-button min-h-[32px] rounded-md px-ds-sm text-[var(--sp-dark)] hover:bg-[var(--sp-line)]">
                      <Download className="h-4 w-4" />
                      <span className="sr-only">Download</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Delete “${s.name}” from your Library? This can't be undone.`)) onDelete(s.id);
                      }}
                      className="ds-button ml-auto min-h-[32px] rounded-md px-ds-sm text-[var(--sp-dark)] hover:bg-[var(--sp-line)]"
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
