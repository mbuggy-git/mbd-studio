import { createWorkspace } from "./params";
import { PRESETS, presetById } from "./presets";
import { db, type StoredImage } from "./db";
import { EDGE_MODES, type CategoryId, type SavedShader, type Workspace } from "./types";

const LIB_KEY = "shader-palette:library:v1";
const WS_KEY = "shader-palette:workspace:v1";

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const HEX = /^#[0-9a-f]{6}$/i;

/** Keep only values of the same kind as the defaults, so a bad file can never break the renderer. */
function sameShape<T extends Record<string, unknown>>(base: T, raw: unknown): T {
  if (!isObj(raw)) return base;
  const out: Record<string, unknown> = { ...base };
  for (const k of Object.keys(base)) {
    const v = raw[k];
    const d = base[k];
    if (typeof d === "number") {
      if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
    } else if (typeof d === "string" || typeof d === "boolean") {
      if (typeof v === typeof d) out[k] = v;
    } else if (isObj(d)) {
      out[k] = sameShape(d, v);
    }
  }
  return out as T;
}

/**
 * Turn anything (a stored workspace, an imported file, an old save) into a
 * complete, valid workspace. Unknown presets fall back to the default.
 */
export function normalizeWorkspace(raw: unknown): Workspace {
  const r = isObj(raw) ? raw : {};
  const presetId = typeof r.presetId === "string" && PRESETS.some((p) => p.id === r.presetId) ? r.presetId : undefined;
  const base = createWorkspace(presetId);
  const rp = isObj(r.params) ? r.params : {};
  const colors = Array.isArray(rp.colors) ? rp.colors.filter((c): c is string => typeof c === "string" && HEX.test(c)).slice(0, 6) : [];
  const params = { ...sameShape(base.params as unknown as Record<string, unknown>, rp), colors: colors.length >= 2 ? colors : base.params.colors } as unknown as Workspace["params"];
  if (isObj(rp.locks)) {
    const l = rp.locks;
    params.locks = {
      colors: Array.isArray(l.colors) ? l.colors.map(Boolean).slice(0, 6) : [],
      params: Array.isArray(l.params) ? l.params.filter((x): x is string => typeof x === "string") : [],
    };
  }
  if (Array.isArray(rp.hiddenColors)) params.hiddenColors = rp.hiddenColors.map(Boolean).slice(0, 6);
  const blend = ["normal", "screen", "multiply", "overlay"];
  if (!blend.includes(params.advanced.blendMode)) params.advanced.blendMode = "normal";
  const rm = isObj(r.modeSettings) ? r.modeSettings : {};
  const shape = (rm.shape as string) === "square" ? "rounded" : rm.shape;
  const shapes = ["rectangle", "rounded", "circle", "ellipse", "triangle", "polygon", "star", "blob", "ring"];
  const image = sameShape(base.modeSettings.image as unknown as Record<string, unknown>, rm.image) as unknown as Workspace["modeSettings"]["image"];
  if (!EDGE_MODES.includes(image.edges)) image.edges = base.modeSettings.image.edges;
  const modes = ["background", "image", "typography", "shape"];
  return {
    ...base,
    presetId: base.presetId,
    mode: typeof r.mode === "string" && modes.includes(r.mode) ? (r.mode as Workspace["mode"]) : base.mode,
    params,
    animation: sameShape(base.animation as unknown as Record<string, unknown>, r.animation) as unknown as Workspace["animation"],
    preview: sameShape(base.preview as unknown as Record<string, unknown>, r.preview) as unknown as Workspace["preview"],
    modeSettings: {
      ...sameShape(base.modeSettings as unknown as Record<string, unknown>, rm),
      text: typeof rm.text === "string" ? rm.text.slice(0, 120) : base.modeSettings.text,
      shape: typeof shape === "string" && shapes.includes(shape) ? (shape as Workspace["modeSettings"]["shape"]) : base.modeSettings.shape,
      image,
    } as Workspace["modeSettings"],
  };
}

/** Saved shaders, from IndexedDB. Moves any older localStorage Library across once. */
export async function loadLibrary(): Promise<SavedShader[]> {
  const items = await db.allShaders();
  const legacy = localStorage.getItem(LIB_KEY);
  if (legacy) {
    try {
      const old = JSON.parse(legacy);
      if (Array.isArray(old)) {
        const known = new Set(items.map((i) => i.id));
        const moved = old.filter((o) => isObj(o) && typeof o.id === "string" && !known.has(o.id)).map((o) => toSaved(o));
        if (moved.length) await db.putShaders(moved);
        items.push(...moved);
      }
      localStorage.removeItem(LIB_KEY);
    } catch {
      /* keep the old copy if anything goes wrong */
    }
  }
  return items.map(toSaved);
}

/** A stored or imported entry as a complete saved shader. */
function toSaved(raw: Record<string, unknown>): SavedShader {
  const ws = normalizeWorkspace(raw);
  // Photos saved before Edges existed keep the open edges they were saved with.
  const rawImage = isObj(raw.modeSettings) && isObj(raw.modeSettings.image) ? raw.modeSettings.image : {};
  if (ws.mode === "image" && rawImage.edges === undefined) ws.modeSettings.image.edges = "open";
  const now = Date.now();
  const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
  return {
    ...ws,
    id: typeof raw.id === "string" ? raw.id : uid(),
    name: typeof raw.name === "string" && raw.name.trim() ? raw.name.trim().slice(0, 80) : `${presetById(ws.presetId).name} variation`,
    category: presetById(ws.presetId).category as CategoryId,
    favorite: raw.favorite === true,
    createdAt: num(raw.createdAt, now),
    updatedAt: num(raw.updatedAt, now),
    order: typeof raw.order === "number" && Number.isFinite(raw.order) ? raw.order : undefined,
    thumb: typeof raw.thumb === "string" && raw.thumb.startsWith("data:image/") ? raw.thumb : undefined,
    image: isObj(raw.image) && typeof raw.image.id === "string" ? { id: raw.image.id, name: String(raw.image.name ?? "image") } : undefined,
  };
}

export const loadWorkspace = (): Workspace => {
  try {
    const raw = localStorage.getItem(WS_KEY);
    return raw ? normalizeWorkspace(JSON.parse(raw)) : createWorkspace();
  } catch {
    return createWorkspace();
  }
};

export const saveWorkspace = (ws: Workspace) => {
  try {
    localStorage.setItem(WS_KEY, JSON.stringify(ws));
  } catch {
    /* ignore */
  }
};

const uid = () => Math.random().toString(36).slice(2, 10);

export const workspaceOf = (s: SavedShader): Workspace => ({
  presetId: s.presetId,
  mode: s.mode,
  params: s.params,
  animation: s.animation,
  preview: s.preview,
  modeSettings: s.modeSettings,
});

export const createSaved = (ws: Workspace, name?: string, extra?: Pick<SavedShader, "thumb" | "image">): SavedShader => {
  const preset = presetById(ws.presetId);
  const now = Date.now();
  return {
    ...structuredClone(ws),
    id: uid(),
    name: name?.trim() || `${preset.name} variation`,
    category: preset.category as CategoryId,
    favorite: false,
    createdAt: now,
    updatedAt: now,
    ...extra,
  };
};

/** Dragged cards count up from 0; anything newer sorts above them, latest first. */
const orderKey = (s: SavedShader) => s.order ?? -s.createdAt;
const byOrder = (a: SavedShader, b: SavedShader) => orderKey(a) - orderKey(b) || b.createdAt - a.createdAt;

/** Number the Library to match `ids`. Leaves "edited" dates and unchanged entries alone. */
export const reorderLibrary = (items: SavedShader[], ids: string[]) => {
  const place = new Map(ids.map((id, i) => [id, i]));
  return items.map((s) => (place.has(s.id) && place.get(s.id) !== s.order ? { ...s, order: place.get(s.id) } : s));
};

export const duplicateSaved = (s: SavedShader): SavedShader => {
  const now = Date.now();
  return { ...structuredClone(s), id: uid(), name: `${s.name} copy`, favorite: false, createdAt: now, updatedAt: now, order: orderKey(s) };
};

// ——— Files ———

const FORMAT = "shader-palette";

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

/**
 * A .json file of one or more shaders with their images inside, each image
 * once however many shaders use it. `missing` counts shaders whose image is no
 * longer stored. Built as a Blob in pieces, so many large photos can't exceed
 * the browser's longest string.
 */
export async function libraryFile(items: SavedShader[]): Promise<{ file: Blob; missing: number }> {
  const ids = [...new Set(items.map((i) => i.image?.id).filter((x): x is string => !!x))];
  const images: string[] = [];
  const found = new Set<string>();
  for (const id of ids) {
    const rec = await db.getImage(id).catch(() => undefined);
    if (!rec) continue;
    found.add(id);
    images.push(`${images.length ? "," : ""}\n${JSON.stringify({ id, name: rec.name, data: await toDataUrl(rec.blob) })}`);
  }
  const head = JSON.stringify({ format: FORMAT, version: 2, exportedAt: new Date().toISOString(), shaders: items }, null, 2);
  return {
    file: new Blob([head.slice(0, head.lastIndexOf("}")).trimEnd(), ',\n  "images": [', ...images, "\n]\n}\n"], { type: "application/json" }),
    missing: items.filter((i) => i.image && !found.has(i.image.id)).length,
  };
}

/**
 * Read a Shader Palette file, a single shader's settings, or a list of them.
 * Every entry, and every image, gets a fresh id so importing never overwrites
 * what's there. `images` must be stored before the shaders are added.
 */
export async function parseShaderFile(text: string): Promise<{ items: SavedShader[]; images: StoredImage[] }> {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("That file isn't valid JSON.");
  }
  const list = isObj(data) && Array.isArray(data.shaders) ? data.shaders : Array.isArray(data) ? data : [data];
  const items = list.filter((x) => isObj(x) && (typeof x.presetId === "string" || isObj(x.params))) as Record<string, unknown>[];
  if (!items.length) throw new Error("No Shader Palette settings found in that file.");
  if (items.length > 500) throw new Error("That file has more than 500 shaders. Split it into smaller files.");
  const now = Date.now();
  const images: StoredImage[] = [];
  const newIds = new Map<string, string>();
  for (const rec of isObj(data) && Array.isArray(data.images) ? data.images : []) {
    if (!isObj(rec) || typeof rec.id !== "string" || typeof rec.data !== "string") continue;
    // Only embedded images are read, never an address in the file.
    if (newIds.has(rec.id) || !/^data:image\/(png|jpe?g|webp|gif|svg\+xml|avif);base64,/i.test(rec.data)) continue;
    const blob = await fetch(rec.data).then((r) => r.blob()).catch(() => null);
    if (!blob) continue;
    const id = `img-${now.toString(36)}-${uid()}`;
    newIds.set(rec.id, id);
    images.push({ id, name: typeof rec.name === "string" ? rec.name : "image", blob, savedAt: now });
  }
  const saved = items.map(toSaved);
  // Imports arrive on top, together, in the order they had in the file.
  const rank = new Map([...saved].sort(byOrder).map((s, i) => [s, i]));
  return {
    images,
    items: saved.map((s, i) => {
      const raw = items[i];
      const imageId = s.image && newIds.get(s.image.id);
      return { ...s, id: uid(), updatedAt: now + i, order: rank.get(s)! - now, favorite: raw.favorite === true, image: imageId ? { id: imageId, name: s.image!.name } : undefined };
    }),
  };
}

export const downloadText = (filename: string, text: string, type = "application/json") => downloadBlob(filename, new Blob([text], { type }));

export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export const fileSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "shader";

/** A small JPEG of the live preview for Library cards. */
export function captureThumb(width = 480): string | undefined {
  const c = document.querySelector<HTMLCanvasElement & { drawNow?: () => void }>("canvas[data-shader-canvas]");
  if (!c?.drawNow || !c.width) return undefined;
  try {
    // WebGL clears its buffer after each shown frame, so draw and copy in the same task.
    c.drawNow();
    const out = document.createElement("canvas");
    out.width = width;
    out.height = Math.round((width * c.height) / c.width);
    const g = out.getContext("2d")!;
    g.fillStyle = "#16110f";
    g.fillRect(0, 0, out.width, out.height);
    g.drawImage(c, 0, 0, out.width, out.height);
    return out.toDataURL("image/jpeg", 0.82);
  } catch {
    return undefined;
  }
}

export type LibrarySort = "custom" | "modified" | "created" | "name";

const SORT_KEY = "shader-palette:library-sort";
export const loadSort = (): LibrarySort => {
  try {
    const v = localStorage.getItem(SORT_KEY);
    return v === "custom" || v === "created" || v === "name" ? v : "modified";
  } catch {
    return "modified";
  }
};
export const saveSort = (sort: LibrarySort) => {
  try {
    localStorage.setItem(SORT_KEY, sort);
  } catch {
    /* ignore */
  }
};

export const filterLibrary = (
  items: SavedShader[],
  opts: { query: string; category: CategoryId | "all"; favoritesOnly: boolean; sort: LibrarySort },
) => {
  const q = opts.query.trim().toLowerCase();
  return items
    .filter((s) => (opts.category === "all" ? true : s.category === opts.category))
    .filter((s) => (opts.favoritesOnly ? s.favorite : true))
    .filter((s) => (q ? `${s.name} ${presetById(s.presetId).name} ${s.category}`.toLowerCase().includes(q) : true))
    .sort((a, b) =>
      opts.sort === "custom" ? byOrder(a, b) : opts.sort === "created" ? b.createdAt - a.createdAt : opts.sort === "name" ? a.name.localeCompare(b.name) : b.updatedAt - a.updatedAt,
    );
};
