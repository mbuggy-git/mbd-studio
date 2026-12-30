import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Share2, SlidersHorizontal, Waves, X } from "lucide-react";
import { ShaderHeader } from "../components/shader/ShaderHeader";
import { ShaderNav, type ShaderView } from "../components/shader/ShaderNav";
import { PresetBrowser } from "../components/shader/PresetBrowser";
import { ModeSwitch } from "../components/shader/ModeSwitch";
import { PreviewStage } from "../components/shader/PreviewStage";
import { ControlsPanel } from "../components/shader/ControlsPanel";
import { AnimationPanel } from "../components/shader/AnimationPanel";
import { ExportPanel } from "../components/shader/ExportPanel";
import { LibraryView } from "../components/shader/LibraryView";
import "../components/shader/shader.css";
import { captureThumb, createSaved, duplicateSaved, loadLibrary, loadWorkspace, reorderLibrary, saveWorkspace, workspaceOf } from "../lib/shader/library";
import { db, requestPersistence } from "../lib/shader/db";
import { createWorkspace, defaultParams } from "../lib/shader/params";
import { discoverPreset, surpriseParams } from "../lib/shader/surprise";
import { loadImage, type LoadedImage } from "../lib/shader/engine/mask";
import { presetById } from "../lib/shader/presets";
import type { CategoryId, SavedShader, ShaderParams, Workspace } from "../lib/shader/types";

export default function ShaderPalette() {
  // Reduced motion: open paused; play stays one click away.
  const [workspace, setWorkspace] = useState<Workspace>(() => {
    const ws = loadWorkspace();
    return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? { ...ws, preview: { ...ws.preview, playing: false } } : ws;
  });
  const [library, setLibrary] = useState<SavedShader[]>([]);
  const [libraryState, setLibraryState] = useState<"loading" | "ready" | "unavailable">("loading");
  // What IndexedDB already holds, so only changed entries are written.
  const stored = useRef<Map<string, SavedShader>>(new Map());
  const [view, setView] = useState<ShaderView>("studio");
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [image, setImage] = useState<LoadedImage | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  // Surprise Me history: each entry is a preset and its settings.
  const [history, setHistory] = useState<{ presetId: string; params: ShaderParams }[]>([]);
  const [histIndex, setHistIndex] = useState(-1);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);
  const [sideTab, setSideTab] = useState<"customize" | "motion" | "export">("customize");

  const preset = presetById(workspace.presetId);
  const editing = library.find((s) => s.id === editingId) ?? null;

  useEffect(() => saveWorkspace(workspace), [workspace]);
  useEffect(() => {
    let cancelled = false;
    loadLibrary()
      .then((items) => {
        if (cancelled) return;
        stored.current = new Map(items.map((i) => [i.id, i]));
        setLibrary(items);
        setLibraryState("ready");
      })
      .catch(() => !cancelled && setLibraryState("unavailable"));
    // Bring back the image from the last visit.
    db.get<string>("workspace-image")
      .then((id) => (id ? db.getImage(id) : undefined))
      .then(async (rec) => {
        if (rec && !cancelled) setImage(await loadImage(rec.blob, rec.name, rec.id));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Write changed entries and remove deleted ones.
  useEffect(() => {
    if (libraryState !== "ready") return;
    const prev = stored.current;
    const next = new Map(library.map((i) => [i.id, i]));
    const changed = library.filter((i) => prev.get(i.id) !== i);
    const removed = [...prev.keys()].filter((id) => !next.has(id));
    stored.current = next;
    if (changed.length) db.putShaders(changed).catch(() => setLibraryState("unavailable"));
    removed.forEach((id) => db.deleteShader(id).catch(() => {}));
    // Drop stored images nothing uses any more.
    const removedImages = removed.map((id) => prev.get(id)?.image?.id).filter((x): x is string => !!x);
    removedImages.forEach((imgId) => {
      if (!library.some((i) => i.image?.id === imgId) && image?.storeId !== imgId) db.deleteImage(imgId).catch(() => {});
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [library, libraryState]);
  useEffect(
    () => () => {
      if (image) URL.revokeObjectURL(image.url);
    },
    [image],
  );

  const patch = (p: Partial<Workspace>) => setWorkspace((w) => ({ ...w, ...p }));

  const selectPreset = (id: string) => {
    const next = presetById(id);
    setWorkspace((w) => ({
      ...w,
      presetId: next.id,
      params: { ...defaultParams(next), locks: w.params.locks },
      preview: { ...w.preview, animated: next.animated },
    }));
  };

  /** Remove a stored image once neither the Studio nor any saved shader uses it. */
  const releaseImage = (old: LoadedImage | null) => {
    if (old && !library.some((i) => i.image?.id === old.storeId)) db.deleteImage(old.storeId).catch(() => {});
  };

  const onImage = async (file: File | null) => {
    setImageError(null);
    const old = image;
    if (!file) {
      setImage(null);
      releaseImage(old);
      db.del("workspace-image").catch(() => {});
      return;
    }
    try {
      const img = await loadImage(file);
      setImage(img);
      requestPersistence();
      db.putImage({ id: img.storeId, name: img.name, blob: img.blob, savedAt: Date.now() })
        .then(() => db.set("workspace-image", img.storeId))
        .then(() => releaseImage(old))
        .catch(() => {});
    } catch (e) {
      setImageError(e instanceof Error ? e.message : "That image couldn't be opened.");
    }
  };

  /** Record a variation, dropping any "forward" history after the current point. */
  const pushHistory = useCallback(
    (presetId: string, params: ShaderParams) => {
      setHistory((h) => {
        const base = h.length ? h.slice(0, histIndex + 1) : [{ presetId: workspace.presetId, params: workspace.params }];
        const next = [...base, { presetId, params }].slice(-30);
        setHistIndex(next.length - 1);
        return next;
      });
    },
    [histIndex, workspace.presetId, workspace.params],
  );

  const surprise = () => {
    const params = surpriseParams(workspace.params, preset, workspace.mode);
    pushHistory(workspace.presetId, params);
    patch({ params });
  };

  const discover = () => {
    const next = discoverPreset(workspace.presetId, workspace.mode);
    // Keep the designer's palette and locks; take the new shader's other settings.
    const base = defaultParams(next);
    const keep = workspace.params.locks?.colors.some(Boolean) || workspace.params.colors.length !== base.colors.length;
    const params = { ...base, colors: keep ? workspace.params.colors : base.colors, locks: workspace.params.locks };
    pushHistory(next.id, params);
    setWorkspace((w) => ({ ...w, presetId: next.id, params, preview: { ...w.preview, animated: next.animated } }));
  };

  const goHistory = (i: number) => {
    const h = history[i];
    if (!h) return;
    setHistIndex(i);
    const p = presetById(h.presetId);
    setWorkspace((w) => ({ ...w, presetId: p.id, params: h.params, preview: { ...w.preview, animated: p.animated } }));
  };

  /** Thumbnail and image reference for whatever is in the Studio now. */
  const extras = (): Pick<SavedShader, "thumb" | "image"> => ({
    thumb: captureThumb(),
    image: workspace.mode === "image" && image ? { id: image.storeId, name: image.name } : undefined,
  });

  /** Every save stores its image too, whatever happened to the copy made at upload. */
  const keepImage = () => {
    if (workspace.mode !== "image" || !image) return;
    db.putImage({ id: image.storeId, name: image.name, blob: image.blob, savedAt: Date.now() }).catch(() =>
      setImageError("The shader was saved, but this browser had no room to keep its image."),
    );
  };

  const saveNew = (name = "") => {
    requestPersistence();
    keepImage();
    const item = createSaved(workspace, name, extras());
    setLibrary((l) => [item, ...l]);
    setEditingId(item.id);
  };

  const updateEditing = () => {
    if (!editingId) return;
    keepImage();
    setLibrary((l) => l.map((s) => (s.id === editingId ? { ...s, ...structuredClone(workspace), ...extras(), category: preset.category, updatedAt: Date.now() } : s)));
    setUpdated(true);
    window.setTimeout(() => setUpdated(false), 1800);
  };

  const clearAll = () => {
    if (!window.confirm("Clear everything and start over? Preset, colors, settings, motion, preview and any uploaded image reset to defaults. Your Library is kept.")) return;
    setWorkspace(createWorkspace());
    releaseImage(image);
    setImage(null);
    db.del("workspace-image").catch(() => {});
    setHistory([]);
    setHistIndex(-1);
    setCategory("all");
    setEditingId(null);
    setSideTab("customize");
  };

  const openSaved = (s: SavedShader) => {
    setWorkspace(structuredClone(workspaceOf(s)));
    if (s.image && s.image.id !== image?.storeId) {
      db.getImage(s.image.id)
        .then(async (rec) => {
          if (!rec) return setImageError(`The image “${s.image!.name}” is no longer stored. Upload it again.`);
          const img = await loadImage(rec.blob, rec.name, rec.id);
          setImage(img);
          db.set("workspace-image", img.storeId).catch(() => {});
        })
        .catch(() => {});
    }
    setEditingId(s.id);
    setView("studio");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <main className="min-h-screen bg-[var(--sp-mid)]">
      <div className="mx-auto max-w-[1840px] px-ds-xl py-ds-2xl xl:px-ds-3xl">
        <ShaderHeader onSurprise={surprise} onSave={() => saveNew()} onClearAll={clearAll} />

        <div className="mt-ds-2xl flex flex-wrap items-center justify-between gap-ds-md">
          <ShaderNav view={view} onChange={setView} libraryCount={library.length} />
          {view === "studio" && editing && (
            <div className="flex items-center gap-ds-sm rounded-xl border border-[var(--sp-soft)] bg-[var(--sp-paper)] py-ds-xs pl-ds-md pr-ds-xs">
              <p className="font-label text-label text-[var(--sp-dark)]">
                Editing “{editing.name}” from your Library
              </p>
              <button type="button" onClick={updateEditing} className="ds-button rounded-lg bg-[var(--sp-dark)] px-ds-md text-[var(--sp-paper)] hover:bg-[var(--sp-ink)]">
                {updated && <Check className="h-4 w-4" />}
                {updated ? "Saved" : "Save changes"}
              </button>
              <button type="button" onClick={() => setEditingId(null)} aria-label="Stop editing saved shader" className="rounded-full p-ds-xs text-[var(--sp-dark)] hover:bg-[var(--sp-line)]">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {view === "studio" ? (
          <div className="mt-ds-lg grid grid-cols-1 items-start gap-ds-lg [&>*]:min-w-0 xl:grid-cols-[minmax(0,1fr)_400px] 2xl:grid-cols-[minmax(0,1fr)_440px]">
            <div className="flex min-w-0 flex-col gap-ds-lg max-xl:contents">
              <PresetBrowser category={category} onCategoryChange={setCategory} selectedId={workspace.presetId} onSelect={selectPreset} />
              <PreviewStage workspace={workspace} preset={preset} image={image} imageError={imageError} onImage={onImage} onPreviewChange={(preview) => patch({ preview })} />
              <div className="flex min-w-0 flex-col gap-ds-sm rounded-xl border border-[var(--sp-line)] bg-[var(--sp-paper)] p-ds-md max-xl:order-2">
                <ModeSwitch
                  mode={workspace.mode}
                  onModeChange={(mode) => patch({ mode })}
                  settings={workspace.modeSettings}
                  onSettingsChange={(modeSettings) => patch({ modeSettings })}
                  imageName={image?.name ?? null}
                  imageError={imageError}
                  onImage={onImage}
                  blendMode={workspace.params.advanced.blendMode}
                  onBlendChange={(blendMode) => patch({ params: { ...workspace.params, advanced: { ...workspace.params.advanced, blendMode } } })}
                />
              </div>
            </div>

            <aside aria-label="Shader settings" className="flex flex-col gap-ds-md max-xl:order-3 xl:sticky xl:top-ds-lg xl:max-h-[calc(100vh-3rem)] xl:overflow-y-auto xl:pr-ds-xs">
              <div role="tablist" aria-label="Settings panels" className="grid grid-cols-3 gap-ds-xs rounded-xl border border-[var(--sp-soft)] bg-[var(--sp-line)] p-ds-xs">
                <button type="button" role="tab" aria-selected={sideTab === "customize"} onClick={() => setSideTab("customize")} className="flex items-center justify-center gap-ds-xs rounded-lg bg-white px-ds-sm py-ds-sm font-label text-label text-[var(--sp-dark)] transition-colors hover:bg-[var(--sp-paper)] aria-selected:bg-[var(--sp-dark)] aria-selected:text-[var(--sp-paper)]">
                  <SlidersHorizontal className="h-4 w-4" />
                  Customize
                </button>
                <button type="button" role="tab" aria-selected={sideTab === "motion"} onClick={() => setSideTab("motion")} className="flex items-center justify-center gap-ds-xs rounded-lg bg-white px-ds-sm py-ds-sm font-label text-label text-[var(--sp-dark)] transition-colors hover:bg-[var(--sp-paper)] aria-selected:bg-[var(--sp-dark)] aria-selected:text-[var(--sp-paper)]">
                  <Waves className="h-4 w-4" />
                  Motion
                </button>
                <button type="button" role="tab" aria-selected={sideTab === "export"} onClick={() => setSideTab("export")} className="flex items-center justify-center gap-ds-xs rounded-lg bg-white px-ds-sm py-ds-sm font-label text-label text-[var(--sp-dark)] transition-colors hover:bg-[var(--sp-paper)] aria-selected:bg-[var(--sp-dark)] aria-selected:text-[var(--sp-paper)]">
                  <Share2 className="h-4 w-4" />
                  Export
                </button>
              </div>
              {sideTab === "export" && <ExportPanel workspace={workspace} name={editing?.name ?? `${preset.name} shader`} image={image} onSave={saveNew} />}
              {sideTab === "customize" && <ControlsPanel
                preset={preset}
                params={workspace.params}
                onChange={(params) => patch({ params })}
                onReset={() => patch({ params: defaultParams(preset) })}
                onSurprise={surprise}
                onDiscover={discover}
                history={{ index: histIndex, count: history.length, back: () => goHistory(histIndex - 1), forward: () => goHistory(histIndex + 1) }}
              />
              }
              {sideTab === "motion" && <AnimationPanel preset={preset} animation={workspace.animation} onChange={(animation) => patch({ animation })} />}
            </aside>
          </div>
        ) : (
          <div className="mt-ds-lg">
            <LibraryView
              items={library}
              onOpen={openSaved}
              onToggleFavorite={(id) => setLibrary((l) => l.map((s) => (s.id === id ? { ...s, favorite: !s.favorite } : s)))}
              onRename={(id, name) => setLibrary((l) => l.map((s) => (s.id === id ? { ...s, name, updatedAt: Date.now() } : s)))}
              onDuplicate={(id) =>
                setLibrary((l) => {
                  const src = l.find((s) => s.id === id);
                  return src ? [duplicateSaved(src), ...l] : l;
                })
              }
              onDelete={(id) => {
                setLibrary((l) => l.filter((s) => s.id !== id));
                if (editingId === id) setEditingId(null);
              }}
              onReorder={(ids) => setLibrary((l) => reorderLibrary(l, ids))}
              onGoStudio={() => setView("studio")}
              onImport={(added) => setLibrary((l) => [...added, ...l])}
              status={libraryState}
            />
          </div>
        )}
      </div>
    </main>
  );
}
