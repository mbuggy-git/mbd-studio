/** Color helpers for Shader Palette's palettes: OKLCH generation, parsing and Brand Palette import. */

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const toHex = (r: number, g: number, b: number) => `#${[r, g, b].map((v) => Math.round(clamp01(v) * 255).toString(16).padStart(2, "0")).join("")}`.toUpperCase();

/** OKLCH (L 0–1, C ~0–0.37, H degrees) to sRGB, or null when out of gamut. */
function oklchToRgb(L: number, C: number, H: number): [number, number, number] | null {
  const a = C * Math.cos((H * Math.PI) / 180);
  const b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  if (lin.some((v) => v < -0.001 || v > 1.001)) return null;
  const g = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.max(v, 0) ** (1 / 2.4) - 0.055);
  return [g(lin[0]), g(lin[1]), g(lin[2])];
}

/** The closest in-gamut color, found by easing off chroma. */
export function oklchHex(L: number, C: number, H: number) {
  for (let c = C; c >= 0; c -= 0.005) {
    const rgb = oklchToRgb(L, c, H);
    if (rgb) return toHex(...rgb);
  }
  return toHex(L, L, L);
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

type Scheme = "analogous" | "complementary" | "triad" | "split" | "tonal";

/**
 * A palette with a clear light-to-dark spread, so shaders never collapse into
 * one flat color. Hues follow a classic color scheme.
 */
export function harmoniousPalette(n: number): string[] {
  const schemes: Scheme[] = ["analogous", "complementary", "triad", "split", "tonal"];
  const scheme = schemes[Math.floor(Math.random() * schemes.length)];
  const h0 = rand(0, 360);
  const offsets: Record<Scheme, number[]> = {
    analogous: [0, 25, -25, 50, -50, 12],
    complementary: [0, 180, 15, 195, -15, 165],
    triad: [0, 120, 240, 20, 140, 260],
    split: [0, 150, 210, 15, 165, 225],
    tonal: [0, 8, -8, 16, -16, 4],
  };
  const lights = Array.from({ length: n }, (_, i) => 0.22 + (0.72 * i) / Math.max(1, n - 1) + rand(-0.04, 0.04));
  // Shuffle which hue gets which lightness, keeping the spread.
  const order = lights.map((l) => ({ l, k: Math.random() })).sort((a, b) => a.k - b.k);
  return order.map(({ l }, i) => oklchHex(clamp01(l), scheme === "tonal" ? rand(0.04, 0.12) : rand(0.08, 0.19), (h0 + offsets[scheme][i % 6] + 360) % 360));
}

/** Every hex code in a pasted string, e.g. "#ff0000, 00ff00 #00f". */
export function parseHexList(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/#?\b([0-9a-f]{6}|[0-9a-f]{3})\b/gi)) {
    let h = m[1];
    if (h.length === 3) h = h.replace(/./g, (c) => c + c);
    out.push(`#${h.toUpperCase()}`);
  }
  return out;
}

export type BrandPaletteOption = { id: string; name: string; colors: string[] };

/**
 * Palettes saved in Brand Palette on this browser. Read-only: Shader Palette
 * never writes to Brand Palette's storage.
 */
export function brandPalettes(): BrandPaletteOption[] {
  const read = (key: string) => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? "null");
    } catch {
      return null;
    }
  };
  const list: BrandPaletteOption[] = [];
  const toColors = (palette: unknown) =>
    Array.isArray(palette) ? palette.map((s) => (s && typeof s === "object" && "hex" in s ? String((s as { hex: string }).hex) : "")).filter((h) => /^#[0-9a-f]{6}$/i.test(h)) : [];
  const saved = read("brand-palette:library:v1");
  if (Array.isArray(saved)) {
    for (const b of saved) {
      const colors = toColors(b?.state?.palette);
      if (colors.length >= 2) list.push({ id: String(b.id), name: String(b.name || b.state?.name || "Untitled brand"), colors: colors.slice(0, 6) });
    }
  }
  const draft = read("brand-palette:draft:v1");
  const dc = toColors(draft?.palette);
  if (dc.length >= 2) list.unshift({ id: "draft", name: `${draft?.name || "Current brand"} (in progress)`, colors: dc.slice(0, 6) });
  return list;
}
