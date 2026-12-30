import type { SavedShader } from "./types";

/**
 * Shader Palette's own IndexedDB: saved shaders, their uploaded images, and a
 * small key-value store. IndexedDB holds far more than localStorage (images
 * and thumbnails included) and never blocks the page while it writes.
 */

const DB_NAME = "shader-palette";
const VERSION = 1;
type Store = "shaders" | "images" | "kv";

export type StoredImage = { id: string; name: string; blob: Blob; savedAt: number };

let dbPromise: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("IndexedDB unavailable"));
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("shaders")) db.createObjectStore("shaders", { keyPath: "id" });
      if (!db.objectStoreNames.contains("images")) db.createObjectStore("images", { keyPath: "id" });
      if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error("IndexedDB blocked"));
  });
  dbPromise.catch(() => {
    dbPromise = null;
  });
  return dbPromise;
}

function run<T>(store: Store, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(store, mode);
        const req = fn(tx.objectStore(store));
        tx.oncomplete = () => resolve(req ? req.result : (undefined as T));
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      }),
  );
}

export const db = {
  allShaders: () => run<SavedShader[]>("shaders", "readonly", (s) => s.getAll() as IDBRequest<SavedShader[]>),
  putShader: (item: SavedShader) => run("shaders", "readwrite", (s) => void s.put(item)),
  putShaders: (items: SavedShader[]) => run("shaders", "readwrite", (s) => void items.forEach((i) => s.put(i))),
  deleteShader: (id: string) => run("shaders", "readwrite", (s) => void s.delete(id)),
  getImage: (id: string) => run<StoredImage | undefined>("images", "readonly", (s) => s.get(id) as IDBRequest<StoredImage | undefined>),
  putImage: (img: StoredImage) => run("images", "readwrite", (s) => void s.put(img)),
  putImages: (imgs: StoredImage[]) => run("images", "readwrite", (s) => void imgs.forEach((i) => s.put(i))),
  deleteImage: (id: string) => run("images", "readwrite", (s) => void s.delete(id)),
  get: <T>(key: string) => run<T | undefined>("kv", "readonly", (s) => s.get(key) as IDBRequest<T | undefined>),
  set: (key: string, value: unknown) => run("kv", "readwrite", (s) => void s.put(value, key)),
  del: (key: string) => run("kv", "readwrite", (s) => void s.delete(key)),
};

/** Ask the browser not to clear this site's data under storage pressure. */
export function requestPersistence() {
  try {
    navigator.storage?.persist?.();
  } catch {
    /* optional */
  }
}
