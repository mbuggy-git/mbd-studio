import { shownColors, type AnimationSettings, type ShaderParams, type ShaderPreset } from "../types";
import type { Uniforms } from "./renderer";

export const hexToRgb = (hex: string): [number, number, number] => {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [0, 0, 0];
  let h = m[1];
  if (h.length === 3) h = h.replace(/./g, (c) => c + c);
  const n = parseInt(h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

/** sRGB to OKLab, so the shaders blend colors the way the eye expects (no muddy midpoints). */
const toOklab = ([r, g, b]: [number, number, number]): [number, number, number] => {
  const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};

const FLOW: Record<AnimationSettings["direction"], [number, number]> = {
  left: [-1, 0],
  right: [1, 0],
  up: [0, 1],
  down: [0, -1],
  orbit: [0, 0],
  zoomIn: [0, 0],
  zoomOut: [0, 0],
};

/** Seconds one loop takes at the chosen speed. */
export const loopDuration = (a: AnimationSettings) => Math.max(0.5, a.loopSeconds / Math.max(0.1, a.speed));

/**
 * Where in the animation a moment falls. Seamless loops wrap at 1, so the last
 * frame flows into the first; free-running motion keeps counting.
 */
export const phaseAt = (seconds: number, a: AnimationSettings) => {
  const p = seconds / loopDuration(a);
  return a.seamless ? p - Math.floor(p) : p % 1000;
};

type Input = {
  preset: ShaderPreset;
  params: ShaderParams;
  animation: AnimationSettings;
  phase: number;
  transparent: boolean;
  /** Pointer position over the canvas, 0–1 from the top left, or null. */
  pointer?: { x: number; y: number } | null;
  /** Canvas size in pixels, for placing the pointer. */
  size: { w: number; h: number };
};

/** Turn the designer's settings into shader uniforms. */
export function buildUniforms({ preset, params: p, animation: a, phase, transparent, pointer, size }: Input): Uniforms {
  // Up to six colors; shorter palettes repeat so every slot holds one of them.
  const used = shownColors(p);
  const list = used.length ? used.slice(0, 6) : ["#000000"];
  const colors = [0, 1, 2, 3, 4, 5].map((i) => hexToRgb(list[i % list.length]));
  const dirRad = (p.direction * Math.PI) / 180;
  const min = Math.max(1, Math.min(size.w, size.h));
  const mouse: [number, number] = pointer ? [((pointer.x - 0.5) * size.w * 2) / min, ((0.5 - pointer.y) * size.h * 2) / min] : [0, 0];
  return {
    u_phase: phase,
    u_loop: a.seamless ? 1 : 0,
    u_n: Math.max(2, list.length),
    u_c: colors.flat(),
    u_L: colors.map(toOklab).flat(),
    u_scale: p.scale,
    u_intensity: p.intensity / 100,
    u_distortion: p.distortion / 100,
    u_complexity: p.complexity,
    u_grain: p.grain / 100,
    u_opacity: p.opacity / 100,
    u_rotation: (p.rotation * Math.PI) / 180,
    u_dir: [Math.cos(dirRad), Math.sin(dirRad)],
    u_brightness: p.brightness / 100,
    u_contrast: p.contrast / 100,
    u_reflect: p.reflectivity / 100,
    u_refract: p.refraction / 100,
    u_seed: p.seed,
    u_variant: preset.variant ?? 0,
    u_transparent: transparent ? 1 : 0,
    u_motion: a.intensity / 100,
    u_flow: FLOW[a.direction],
    u_orbit: a.direction === "orbit" ? 1 : 0,
    u_zoom: a.direction === "zoomIn" ? 1 : a.direction === "zoomOut" ? -1 : 0,
    u_mouse: mouse,
    u_mouseOn: pointer && preset.mouse && a.followMouse ? 1 : 0,
    u_octaves: p.advanced.octaves,
    u_warp: p.advanced.uvWarp,
    u_fresnel: p.advanced.fresnelPower,
  };
}
