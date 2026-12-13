import { harmoniousPalette } from "./color";
import { PRESETS, controlsFor } from "./presets";
import type { CreativeMode, ShaderParams, ShaderPreset } from "./types";

/**
 * Surprise Me picks from ranges that look good, not the full slider range, so
 * results are never blank, washed out or torn apart. Locked colors and locked
 * settings stay as they are.
 */
const CURATED: Record<string, [number, number, number]> = {
  scale: [0.6, 2, 0.05],
  intensity: [40, 95, 1],
  distortion: [5, 75, 1],
  complexity: [2, 8, 1],
  grain: [0, 30, 1],
  opacity: [100, 100, 1],
  direction: [0, 360, 1],
  rotation: [-45, 45, 1],
  brightness: [92, 112, 1],
  contrast: [92, 125, 1],
  reflectivity: [30, 95, 1],
  refraction: [15, 85, 1],
};

/** Typography stays readable: less tearing and no harsh contrast. */
const TYPE_LIMITS: Record<string, [number, number]> = { distortion: [5, 45], contrast: [92, 112], grain: [0, 15], scale: [0.7, 1.6] };

const pick = (min: number, max: number, step: number) => Math.round((min + Math.random() * (max - min)) / step) * step;

export function surpriseParams(current: ShaderParams, preset: ShaderPreset, mode: CreativeMode): ShaderParams {
  const locks = current.locks ?? { colors: [], params: [] };
  const next: ShaderParams = { ...current, advanced: { ...current.advanced } };
  for (const id of controlsFor(preset)) {
    if (id === "palette" || id === "seed" || locks.params.includes(id)) continue;
    let [min, max, step] = CURATED[id] ?? [0, 100, 1];
    if (mode === "typography" && TYPE_LIMITS[id]) [min, max] = TYPE_LIMITS[id];
    (next as unknown as Record<string, number>)[id] = pick(min, max, step);
  }
  if (!locks.params.includes("seed")) next.seed = pick(1, 9999, 1);

  // Colors: a fresh harmonious palette for the unlocked slots, or now and then a reshuffle.
  if (!locks.params.includes("palette")) {
    const n = current.colors.length;
    const fresh = harmoniousPalette(n);
    if (Math.random() < 0.25 && locks.colors.every((l) => !l)) {
      next.colors = [...current.colors].sort(() => Math.random() - 0.5);
    } else {
      next.colors = current.colors.map((c, i) => (locks.colors[i] ? c : fresh[i]));
    }
  }
  return next;
}

/** A different preset that works in this mode, usually from another family. */
export function discoverPreset(currentId: string, mode: CreativeMode): ShaderPreset {
  const current = PRESETS.find((p) => p.id === currentId);
  const pool = PRESETS.filter((p) => p.id !== currentId && p.modes.includes(mode));
  const elsewhere = pool.filter((p) => p.category !== current?.category);
  const from = elsewhere.length && Math.random() < 0.75 ? elsewhere : pool;
  return from[Math.floor(Math.random() * from.length)];
}
