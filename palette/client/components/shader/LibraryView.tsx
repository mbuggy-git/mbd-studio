import { useEffect, useMemo, useRef, useState } from "react";
import { Copy, Download, Heart, ImageIcon, Pencil, Search, SquarePen, Trash2, Upload } from "lucide-react";
import { downloadBlob, fileSlug, filterLibrary, libraryFile, parseShaderFile, type LibrarySort } from "../../lib/shader/library";
import { useThumbnail } from "../../lib/shader/engine/thumbnails";
import { loadImage, type LoadedImage } from "../../lib/shader/engine/mask";
import { surfaceFor } from "../../lib/shader/engine/surface";
import { db, requestPersistence } from "../../lib/shader/db";
import { aspectRatio } from "../../lib/shader/params";
import { ShaderCanvas } from "./ShaderCanvas";
import { CATEGORIES, categoryLabel, presetById } from "../../lib/shader/presets";
import type { CategoryId, SavedShader } from "../../lib/shader/types";
import type { ShaderPreset } from "../../lib/shader/types";

/** Cards are 4:3; the shader keeps its own ratio and covers the card, like the snapshot does. */
const CARD = 4 / 3;
/** A short wait, so sweeping the pointer across the grid doesn't start every shader it crosses. */
const HOVER_DELAY = 120;

/** The saved shader itself, playing with its own colors, motion, text, shape or photo. */
function LivePreview({ item, preset }: { item: SavedShader; preset: ShaderPreset }) {
  const [image, setImage] = useState<LoadedImage | null>(null);
  const [ready, setReady] = useState(!item.image);
  const [shown, setShown] = useState(false);

  const imageId = item.image?.id;
  useEffect(() => {
    if (!imageId) return;
    let live = true;
    let loaded: LoadedImage | null = null;
    db.getImage(imageId)
      .then((rec) => (rec && live ? loadImage(rec.blob, rec.name, rec.id) : null))
      .then((img) => {
        if (!img) return; // the photo is gone: the snapshot stays
        if (!live) return URL.revokeObjectURL(img.url);
        loaded = img;
        setImage(img);
        setReady(true);
      })
      .catch(() => {});
    return () => {
      live = false;
      if (loaded) URL.revokeObjectURL(loaded.url);
    };
  }, [imageId]);

  // Fade in over the snapshot once the first frame has been drawn.
  useEffect(() => {
    if (!ready) return;
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, [ready]);

  const surface = useMemo(() => surfaceFor(item, image), [item, image]);
  if (!ready) return null;
  const ratio = aspectRatio(item.preview);
  const w = Math.max(100, (ratio / CARD) * 100);
  const h = Math.max(100, (CARD / ratio) * 100);
  return (
    // The same dark backing the snapshot gives see-through shaders.
    <span data-live-preview="" className={`absolute inset-0 bg-[#16110f] transition-opacity duration-200 ${shown ? "opacity-100" : "opacity-0"}`}>
      <ShaderCanvas
        preset={preset}
        params={item.params}
        animation={item.animation}
        animate
        playing
        transparent={item.preview.transparent && (preset.transparent || item.mode !== "background")}
        surface={surface}
        maxDpr={1.5}
        className="absolute"
        style={{ width: `${w}%`, height: `${h}%`, left: `${(100 - w) / 2}%`, top: `${(100 - h) / 2}%` }}
      />
    </span>
  );
}

/** The saved snapshot, or the preset's own thumbnail for older saves. Plays while `active`. */
function LibThumb({ item, preset, active }: { item: SavedShader; preset: ShaderPreset; active: boolean }) {
  const fallback = useThumbnail(preset);
  const src = item.thumb ?? fallback;
  const [playing, setPlaying] = useState(false);
  // Shaders saved as stills stay still, and so does everything when reduced motion is on.
  const moves = preset.animated && item.preview.animated;
  useEffect(() => {
    if (!active || !moves || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setTimeout(() => setPlaying(true), HOVER_DELAY);
    return () => {
      window.clearTimeout(id);
      setPlaying(false);
    };
  }, [active, moves]);
  return (
    <span className="relative block aspect-[4/3] w-full overflow-hidden bg-[var(--sp-line)]">
      {src && <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" />}
      {playing && <LivePreview item={item} preset={preset} />}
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

const plural = (n: number) => `${n} shader${n === 1 ? "" : "s"}`;
const fmt = (t: number) => new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

export function LibraryView({ items, onOpen, onToggleFavorite, onRename, onDuplicate, onDelete, onGoStudio, onImport, status }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const importFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      if (file.size > 300 * 1024 * 1024) throw new Error("That file is over 300 MB. Download shaders one at a time instead.");
      const { items: added, images } = await parseShaderFile(await file.text());
      if (images.length) {
        requestPersistence();
        await db.putImages(images).catch(() => {
          throw new Error("There wasn't room to store the images in that file, so nothing was imported.");
        });
      }
      onImport(added);
      const without = added.filter((s) => s.mode === "image" && !s.image).length;
      setNote({ text: `Imported ${plural(added.length)}.${without ? ` ${plural(without)} came without an image. Open, upload it again, and save.` : ""}` });
    } catch (e) {
      setNote({ text: e instanceof Error ? e.message : "That file couldn't be imported.", error: true });
    }
    if (fileRef.current) fileRef.current.value = "";
  };
  const exportFile = async (filename: string, shaders: SavedShader[]) => {
    try {
      const { file, missing } = await libraryFile(shaders);
      downloadBlob(filename, file);
      setNote(missing ? { text: `Exported, but ${plural(missing)} had no stored image to include.`, error: true } : null);
    } catch {
      setNote({ text: "That export didn't work. Try downloading shaders one at a time.", error: true });
    }
  };
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sort, setSort] = useState<LibrarySort>("modified");
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  /** The card under the pointer (or keyboard focus): only this one plays. */
  const [activeId, setActiveId] = useState<string | null>(null);
  const leave = (id: string) => setActiveId((a) => (a === id ? null : a));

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
              onClick={() => exportFile(`shader-palette-library-${new Date().toISOString().slice(0, 10)}.json`, items)}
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
              <li
                key={s.id}
                data-index={index}
                onPointerEnter={(e) => e.pointerType !== "touch" && setActiveId(s.id)}
                onPointerLeave={() => leave(s.id)}
                className="flex flex-col overflow-hidden rounded-xl border border-[var(--sp-line)] bg-[var(--sp-paper)]"
              >
                <button
                  type="button"
                  onClick={() => onOpen(s)}
                  onFocus={(e) => e.currentTarget.matches(":focus-visible") && setActiveId(s.id)}
                  onBlur={() => leave(s.id)}
                  aria-label={`Edit ${s.name}`}
                  className="group relative block"
                >
                  <LibThumb item={s} preset={preset} active={activeId === s.id} />
                  {/* In the corner, with no tint, so the moving shader stays in full view. */}
                  <span className="pointer-events-none absolute bottom-ds-sm right-ds-sm rounded-full bg-black/55 px-ds-md py-ds-xs font-label text-label text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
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
                    <button type="button" onClick={() => exportFile(`${fileSlug(s.name)}.json`, [s])} aria-label={`Download ${s.name}`} title={s.image ? "Download settings and image (.json)" : "Download settings (.json)"} className="ds-button min-h-[32px] rounded-md px-ds-sm text-[var(--sp-dark)] hover:bg-[var(--sp-line)]">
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
