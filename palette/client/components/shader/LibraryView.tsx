import { useEffect, useRef, useState } from "react";
import { Copy, Download, GripVertical, Heart, ImageIcon, Pencil, Search, SquarePen, Trash2, Upload } from "lucide-react";
import { downloadBlob, fileSlug, filterLibrary, libraryFile, loadSort, parseShaderFile, saveSort, type LibrarySort } from "../../lib/shader/library";
import { animateSaved, useThumbnail } from "../../lib/shader/engine/thumbnails";
import { loadImage, type LoadedImage } from "../../lib/shader/engine/mask";
import { db, requestPersistence } from "../../lib/shader/db";
import { aspectRatio } from "../../lib/shader/params";
import { CATEGORIES, categoryLabel, presetById } from "../../lib/shader/presets";
import { moveTo, useCardDrag } from "./useCardDrag";
import type { CategoryId, SavedShader } from "../../lib/shader/types";
import type { ShaderPreset } from "../../lib/shader/types";

/** Cards are 2:1, like the Studio presets; the shader keeps its own ratio and covers the card, like the snapshot does. */
const CARD = 2;
/** Longest side of a photo on a card. The full-size original stays in storage. */
const CARD_PHOTO = 1200;

/** Photos in use on cards, shared by every shader that uses the same one. */
const photos = new Map<string, { image: Promise<LoadedImage | null>; users: number }>();

async function cardPhoto(id: string): Promise<LoadedImage | null> {
  const rec = await db.getImage(id);
  if (!rec) return null;
  const img = await loadImage(rec.blob, rec.name, rec.id);
  URL.revokeObjectURL(img.url);
  const k = Math.min(1, CARD_PHOTO / Math.max(img.width, img.height));
  if (k === 1) return img;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * k);
  canvas.height = Math.round(img.height * k);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img.canvas, 0, 0, canvas.width, canvas.height);
  return { ...img, canvas, width: canvas.width, height: canvas.height };
}

/** A saved shader's photo, or null while it loads or if it's no longer stored. */
function useCardPhoto(id: string | undefined) {
  const [image, setImage] = useState<LoadedImage | null>(null);
  useEffect(() => {
    setImage(null);
    if (!id) return;
    let live = true;
    const photo = photos.get(id) ?? { image: cardPhoto(id).catch(() => null), users: 0 };
    photo.users++;
    photos.set(id, photo);
    photo.image.then((img) => live && setImage(img));
    return () => {
      live = false;
      if (--photo.users === 0) photos.delete(id);
    };
  }, [id]);
  return image;
}

/** The saved shader, playing on its card like the Studio's presets, over its snapshot. */
function LibThumb({ item, preset }: { item: SavedShader; preset: ShaderPreset }) {
  const fallback = useThumbnail(preset);
  const src = item.thumb ?? fallback;
  const liveRef = useRef<HTMLCanvasElement>(null);
  const { presetId, params, animation, preview, mode, modeSettings } = item;
  // Shaders saved as stills stay still.
  const moves = preset.animated && preview.animated;
  const photoId = moves && mode === "image" ? item.image?.id : undefined;
  const image = useCardPhoto(photoId);
  // Without its photo the shader would look wrong, so the snapshot stays.
  const ready = moves && (mode !== "image" || !!image);
  useEffect(
    () => (ready && liveRef.current ? animateSaved(liveRef.current, { presetId, params, animation, preview, mode, modeSettings }, image) : undefined),
    [ready, presetId, params, animation, preview, mode, modeSettings, image],
  );
  const ratio = aspectRatio(preview);
  const w = Math.max(100, (ratio / CARD) * 100);
  const h = Math.max(100, (CARD / ratio) * 100);
  return (
    <span className="relative block aspect-[2/1] w-full overflow-hidden bg-[var(--sp-line)]">
      {src && <img src={src} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" />}
      {ready && (
        // The same dark backing the snapshot gives see-through shaders. Hidden until its first frame.
        <canvas
          ref={liveRef}
          aria-hidden="true"
          className="absolute max-w-none bg-[#16110f] opacity-0 transition-opacity duration-200 data-[live]:opacity-100"
          style={{ width: `${w}%`, height: `${h}%`, left: `${(100 - w) / 2}%`, top: `${(100 - h) / 2}%` }}
        />
      )}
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
  /** The whole Library in its new order. */
  onReorder: (ids: string[]) => void;
  onGoStudio: () => void;
  onImport: (items: SavedShader[]) => void;
  status: "loading" | "ready" | "unavailable";
};

const plural = (n: number) => `${n} shader${n === 1 ? "" : "s"}`;
const fmt = (t: number) => new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

export function LibraryView({ items, onOpen, onToggleFavorite, onRename, onDuplicate, onDelete, onReorder, onGoStudio, onImport, status }: Props) {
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
  const [sort, setSort] = useState<LibrarySort>(loadSort);
  useEffect(() => saveSort(sort), [sort]);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  const list = filterLibrary(items, { query, category, favoritesOnly, sort });

  // Dragging starts from the order on screen and switches to "My order".
  const gridRef = useRef<HTMLUListElement>(null);
  const [moved, setMoved] = useState("");
  const listIds = list.map((s) => s.id);
  const drag = useCardDrag(gridRef, listIds, (id, shown) => {
    // Filters may hide some cards, so place it in the full Library by the card it took over from.
    const all = filterLibrary(items, { query: "", category: "all", favoritesOnly: false, sort }).map((s) => s.id);
    onReorder(moveTo(all, id, listIds[shown.indexOf(id)]));
    setSort("custom");
    setMoved(`${items.find((s) => s.id === id)?.name} moved to ${shown.indexOf(id) + 1} of ${shown.length}`);
  });

  const rename = (s: SavedShader) => {
    setEditing(s.id);
    setDraft(s.name);
  };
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
            <option value="custom">My order</option>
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

      <p role="status" className="sr-only">
        {moved}
      </p>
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
        <ul ref={gridRef} data-dragging={!!drag.draggingId} className="relative data-[dragging=true]:cursor-grabbing data-[dragging=true]:select-none [&[data-dragging=true]_*]:cursor-grabbing grid grid-cols-1 gap-ds-lg sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {list.map((s, index) => {
            const preset = presetById(s.presetId);
            return (
              <li
                key={s.id}
                data-index={index}
                data-card={s.id}
                data-lifted={drag.draggingId === s.id}
                style={{ order: drag.orderOf(s.id) }}
                onPointerDown={(e) => drag.onPointerDown(e, s.id)}
                onDragStart={(e) => e.preventDefault()}
                className="flex cursor-grab flex-col overflow-hidden rounded-xl border border-[var(--sp-line)] bg-[var(--sp-paper)] transition-shadow data-[lifted=true]:relative data-[lifted=true]:z-10 data-[lifted=true]:shadow-[0_24px_48px_-16px_rgba(60,30,20,0.6)]"
              >
                <button
                  type="button"
                  onClick={() => onOpen(s)}
                  aria-label={`Edit ${s.name}`}
                  className="group relative block"
                >
                  <LibThumb item={s} preset={preset} />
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
                        onFocus={(e) => e.currentTarget.select()}
                        maxLength={80}
                        value={draft}
                        aria-label="Shader name"
                        onChange={(e) => setDraft(e.target.value)}
                        onBlur={() => commit(s.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") commit(s.id);
                          if (e.key === "Escape") setEditing(null);
                        }}
                        className="ds-input min-h-0 min-w-0 flex-1 rounded-md border-[var(--sp-soft)] bg-white px-ds-sm py-ds-xs text-[var(--sp-dark)]"
                      />
                    ) : (
                      <h3 className="min-w-0 flex-1 font-display text-[20px] font-semibold leading-tight text-[var(--sp-dark)]">
                        <button type="button" onClick={() => rename(s)} title="Rename" aria-label={`Rename ${s.name}`} className="group/title -mx-ds-xs cursor-text rounded-md px-ds-xs text-left [overflow-wrap:anywhere] hover:bg-[var(--sp-line)]">
                          {s.name}
                          <Pencil aria-hidden="true" className="ml-ds-sm inline h-4 w-4 align-[-1px] text-[var(--sp-soft)] group-hover/title:text-[var(--sp-dark)]" />
                        </button>
                      </h3>
                    )}
                    <button type="button" aria-pressed={s.favorite} aria-label={s.favorite ? "Remove from favorites" : "Add to favorites"} onClick={() => onToggleFavorite(s.id)} className="rounded-full p-ds-xs text-[var(--sp-soft)] hover:text-[var(--sp-dark)] aria-pressed:text-[var(--sp-dark)]">
                      <Heart className="h-5 w-5" fill={s.favorite ? "currentColor" : "none"} />
                    </button>
                    <button type="button" data-drag-handle onKeyDown={(e) => drag.onHandleKey(e, s.id)} aria-label={`Move ${s.name}. Use the arrow keys, or drag.`} title="Drag to reorder" className="-ml-ds-xs cursor-grab touch-none rounded-full p-ds-xs text-[var(--sp-soft)] hover:text-[var(--sp-dark)]">
                      <GripVertical className="h-5 w-5" />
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
