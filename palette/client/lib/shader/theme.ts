/**
 * Shader Palette's interface theme: the terracotta tones the app is drawn in,
 * as CSS variables (--sp-*). A generated theme keeps each tone's lightness and
 * swaps its hue, so contrast stays the same; the accent comes from across the wheel.
 * These recolor the app only, never the shader's own colors, and are not saved.
 */

export type Tone = "ink" | "dark" | "mid" | "soft" | "line" | "paper" | "tint" | "cream" | "blush" | "night" | "black";

export type ShaderTheme = { hue: number; tones: Record<Tone, string>; accent: string };

export const ORIGINAL: Record<Tone, string> = {
  ink: "#3D2118",
  dark: "#522E21",
  mid: "#A16C59",
  soft: "#BD9281",
  line: "#DFC3B6",
  paper: "#F6EBE5",
  tint: "#E9DCD5",
  cream: "#FBF6F3",
  blush: "#F1E2DA",
  night: "#2A1E19",
  black: "#1C1411",
};
export const ORIGINAL_ACCENT = "#E5A615";

// sRGB <-> OKLab, for hue swaps that keep perceived lightness.
const toLin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGam = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function toOklch(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => toLin(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(a, B), Math.atan2(B, a)];
}

function oklchToRgb(L: number, C: number, H: number): number[] {
  const a = C * Math.cos(H);
  const b = C * Math.sin(H);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** The color at this lightness and hue, with chroma eased down until it fits sRGB. */
function fromOklch(L: number, C: number, H: number): string {
  let c = C;
  let rgb = oklchToRgb(L, c, H);
  while (c > 0 && rgb.some((v) => v < -0.0005 || v > 1.0005)) {
    c -= 0.005;
    rgb = oklchToRgb(L, Math.max(0, c), H);
  }
  return "#" + rgb.map((v) => Math.round(toGam(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, "0")).join("").toUpperCase();
}

const BASE = Object.fromEntries(Object.entries(ORIGINAL).map(([k, v]) => [k, toOklch(v)])) as Record<Tone, [number, number, number]>;

/** A new theme whose hue sits at least 40° from the last one. */
export function generateTheme(previousHue?: number): ShaderTheme {
  let hue = Math.random() * 360;
  if (previousHue !== undefined) {
    for (let i = 0; i < 20 && Math.abs(((hue - previousHue + 540) % 360) - 180) < 40; i++) hue = Math.random() * 360;
  }
  const h = (hue * Math.PI) / 180;
  const vivid = 0.75 + Math.random() * 0.6;
  const tones = Object.fromEntries((Object.keys(BASE) as Tone[]).map((k) => [k, fromOklch(BASE[k][0], BASE[k][1] * vivid, h)])) as Record<Tone, string>;
  const accent = fromOklch(0.76, 0.16, h + Math.PI * (0.85 + Math.random() * 0.3));
  return { hue, tones, accent };
}

export function applyTheme(theme: ShaderTheme | null) {
  const root = document.documentElement.style;
  for (const k of Object.keys(ORIGINAL) as Tone[]) {
    if (theme) root.setProperty(`--sp-${k}`, theme.tones[k]);
    else root.removeProperty(`--sp-${k}`);
  }
  if (theme) root.setProperty("--sp-accent", theme.accent);
  else root.removeProperty("--sp-accent");
}
