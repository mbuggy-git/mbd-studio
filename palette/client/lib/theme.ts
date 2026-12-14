/**
 * Interface themes for every palette app. Each app draws its own UI in a set of
 * CSS variables; a generated theme keeps each variable's OKLab lightness and
 * chroma and swaps in one new hue, so contrast stays the same. "Contrast"
 * variables (an app's opposite-color accent) land across the wheel instead.
 * Themes recolor the app's interface only, never the work inside it, and are
 * not saved: a refresh brings back the original colors.
 */
import type { AppView } from "../components/AppSwitcher";

export type ThemeSpec = {
  /** CSS variable → its original color. */
  vars: Record<string, string>;
  /** Variables that take the opposite hue rather than the new one. */
  contrast?: string[];
  /** The round theme button: its fill and icon color. */
  button: { fill: string; icon: string };
};

export type Theme = { hue: number; values: Record<string, string> };

export const THEMES: Record<AppView, ThemeSpec> = {
  shader: {
    vars: {
      "--sp-ink": "#3D2118",
      "--sp-dark": "#522E21",
      "--sp-mid": "#A16C59",
      "--sp-soft": "#BD9281",
      "--sp-line": "#DFC3B6",
      "--sp-paper": "#F6EBE5",
      "--sp-tint": "#E9DCD5",
      "--sp-cream": "#FBF6F3",
      "--sp-blush": "#F1E2DA",
      "--sp-night": "#2A1E19",
      "--sp-black": "#1C1411",
      "--sp-accent": "#E5A615",
    },
    contrast: ["--sp-accent"],
    button: { fill: "var(--sp-dark)", icon: "var(--sp-paper)" },
  },
  brand: {
    vars: {
      "--bp-ink": "#414B32",
      "--bp-mid": "#747E59",
      "--bp-line": "#A4AD89",
      "--bp-soft": "#D3DAC3",
      "--bp-paper": "#EFF1E8",
      "--bp-accent": "#A0B646",
    },
    button: { fill: "var(--bp-ink)", icon: "var(--bp-paper)" },
  },
  type: {
    vars: {
      "--tp-shadow": "#1E0A32",
      "--tp-ink": "#3F1A44",
      "--tp-deep": "#6E4A73",
      "--tp-page": "#954B9D",
      "--tp-mid": "#B77FBE",
      "--tp-soft": "#C79BCD",
      "--tp-line": "#D2ACD7",
      "--tp-edge": "#DCBFE0",
      "--tp-haze": "#E3C6E6",
      "--tp-mist": "#ECD9EE",
      "--tp-blush": "#F0DCF2",
      "--tp-petal": "#F3E1F5",
      "--tp-tint": "#F5EAF6",
      "--tp-paper": "#F8F1F8",
      "--tp-cream": "#FAF3FB",
      "--tp-accent": "#D56B98",
    },
    button: { fill: "var(--tp-ink)", icon: "var(--tp-paper)" },
  },
  vocabulary: {
    vars: {
      "--ap-ink": "#06405E",
      "--ap-deep": "#3D5A66",
      "--ap-page": "#4A7587",
      "--ap-line": "#86B1B6",
      "--ap-soft": "#9FC9CC",
      "--ap-mist": "#CFE0E0",
      "--ap-pale": "#D5E4E6",
      "--ap-lime": "#CCF5A9",
      "--ap-accent": "#36B4A3",
    },
    contrast: ["--ap-lime"],
    button: { fill: "var(--ap-ink)", icon: "var(--ap-pale)" },
  },
  remix: {
    vars: {
      "--primary": "#B267C7",
      "--ring": "#B267C7",
      "--secondary": "#B0DE87",
      "--rp-ink": "#2A1D38",
      "--rp-deep": "#7D67A3",
      "--rp-lilac": "#D6C7EE",
      "--rp-mauve": "#D9CADE",
      "--rp-haze": "#CFCFE6",
      "--rp-accent": "#A868BF",
      "--rp-page": "#614A8A",
      "--rp-pale": "#F3EEFA",
      "--rp-gray": "#C0C0CF",
    },
    contrast: ["--secondary"],
    button: { fill: "var(--rp-ink)", icon: "var(--rp-haze)" },
  },
};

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

/** A new theme for this app, its hue at least 40° from the last one. */
export function generateTheme(spec: ThemeSpec, previousHue?: number): Theme {
  let hue = Math.random() * 360;
  if (previousHue !== undefined) {
    for (let i = 0; i < 20 && Math.abs(((hue - previousHue + 540) % 360) - 180) < 40; i++) hue = Math.random() * 360;
  }
  const h = (hue * Math.PI) / 180;
  const vivid = 0.75 + Math.random() * 0.6;
  const across = h + Math.PI * (0.85 + Math.random() * 0.3);
  const values: Record<string, string> = {};
  for (const [name, hex] of Object.entries(spec.vars)) {
    const [L, C] = toOklch(hex);
    values[name] = spec.contrast?.includes(name) ? fromOklch(L, C, across) : fromOklch(L, C * vivid, h);
  }
  return { hue, values };
}

/** Put a theme on the page, or (null) go back to the app's own colors. */
export function applyTheme(spec: ThemeSpec, theme: Theme | null) {
  const root = document.documentElement.style;
  for (const name of Object.keys(spec.vars)) {
    if (theme) root.setProperty(name, theme.values[name]);
    else root.removeProperty(name);
  }
}
