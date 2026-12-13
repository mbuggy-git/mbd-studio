import type { CategoryId, ControlId, ShaderPreset } from "./types";

export const CATEGORIES: { id: CategoryId; label: string; blurb: string }[] = [
  { id: "gradients", label: "Gradients", blurb: "Mesh, aurora, fluid and moving color fields" },
  { id: "metallic", label: "Metallic", blurb: "Chrome, iridescent, holographic and brushed metal" },
  { id: "glass", label: "Glass", blurb: "Frosted, refractive, translucent and rippled" },
  { id: "organic", label: "Organic", blurb: "Liquid, smoke, marble and flowing waves" },
  { id: "textures", label: "Textures", blurb: "Grain, noise, paper and film" },
  { id: "print", label: "Print", blurb: "Halftone, risograph, stippling and dithering" },
  { id: "geometric", label: "Geometric", blurb: "Grids, patterns, moiré and kaleidoscope" },
  { id: "distortion", label: "Distortion", blurb: "Glitch, displacement, pixelation and warping" },
  { id: "light", label: "Light", blurb: "Glow, caustics, reflections and light rays" },
  { id: "retro", label: "Retro", blurb: "CRT, scanlines, VHS and analog" },
];

/** Default designer-facing controls per category. Presets may override. */
export const CATEGORY_CONTROLS: Record<CategoryId, ControlId[]> = {
  gradients: ["palette", "scale", "intensity", "distortion", "grain", "direction", "seed"],
  metallic: ["palette", "scale", "reflectivity", "distortion", "rotation", "brightness", "contrast", "seed"],
  glass: ["palette", "scale", "refraction", "distortion", "opacity", "brightness", "seed"],
  organic: ["palette", "scale", "intensity", "distortion", "complexity", "direction", "seed"],
  textures: ["palette", "scale", "grain", "intensity", "opacity", "contrast", "seed"],
  print: ["palette", "scale", "intensity", "rotation", "contrast", "grain", "seed"],
  geometric: ["palette", "scale", "complexity", "rotation", "distortion", "seed"],
  distortion: ["palette", "scale", "intensity", "distortion", "complexity", "seed"],
  light: ["palette", "scale", "intensity", "brightness", "direction", "reflectivity", "seed"],
  retro: ["palette", "scale", "intensity", "distortion", "grain", "contrast", "seed"],
};

export const CONTROL_LABELS: Record<Exclude<ControlId, "palette" | "seed">, { label: string; hint: string; min: number; max: number; step: number; unit?: string }> = {
  scale: { label: "Scale", hint: "How big the pattern feels", min: 0.25, max: 3, step: 0.05, unit: "×" },
  intensity: { label: "Intensity", hint: "How strong the effect reads", min: 0, max: 100, step: 1, unit: "%" },
  distortion: { label: "Distortion", hint: "How much the shapes bend", min: 0, max: 100, step: 1, unit: "%" },
  complexity: { label: "Complexity", hint: "Simple to richly detailed", min: 1, max: 10, step: 1 },
  grain: { label: "Grain", hint: "Film-like texture on top", min: 0, max: 100, step: 1, unit: "%" },
  opacity: { label: "Opacity", hint: "How see-through it is", min: 0, max: 100, step: 1, unit: "%" },
  direction: { label: "Direction", hint: "Which way the color flows", min: 0, max: 360, step: 1, unit: "°" },
  rotation: { label: "Rotation", hint: "Turn the whole pattern", min: -180, max: 180, step: 1, unit: "°" },
  brightness: { label: "Brightness", hint: "Lighter or darker", min: 50, max: 150, step: 1, unit: "%" },
  contrast: { label: "Contrast", hint: "Soft to punchy", min: 50, max: 150, step: 1, unit: "%" },
  reflectivity: { label: "Reflectivity", hint: "How mirror-like the surface is", min: 0, max: 100, step: 1, unit: "%" },
  refraction: { label: "Refraction", hint: "How much light bends through it", min: 0, max: 100, step: 1, unit: "%" },
};

/** Every shader so far is original GLSL written for Shader Palette. */
export const ORIGINAL = "Original GLSL · © MBD Studio";

const p = (
  id: string,
  name: string,
  category: CategoryId,
  look: ShaderPreset["look"],
  colors: ShaderPreset["colors"],
  blurb: string,
  flags: Partial<Pick<ShaderPreset, "animated" | "transparent" | "mouse" | "controls" | "variant" | "tune">> = {},
): ShaderPreset => ({
  id,
  name,
  category,
  look,
  colors,
  blurb,
  animated: flags.animated ?? true,
  transparent: flags.transparent ?? false,
  mouse: flags.mouse ?? false,
  controls: flags.controls,
  variant: flags.variant,
  tune: flags.tune,
  modes: ["background", "image", "typography", "shape"],
  seamless: true,
  license: ORIGINAL,
});

export const PRESETS: ShaderPreset[] = [
  // Gradients
  p("mesh-bloom", "Mesh Bloom", "gradients", "mesh", ["#ff8a5b", "#ffd166", "#7b5cff", "#2ec4b6"], "Soft color pools that melt into each other.", { mouse: true }),
  p("aurora-veil", "Aurora Veil", "gradients", "aurora", ["#0b1d3a", "#29f0b4", "#8a5cff", "#00b3ff"], "Curtains of northern light over a night sky.", { mouse: true }),
  p("fluid-sorbet", "Fluid Sorbet", "gradients", "mesh", ["#ffd6e0", "#ff5d8f", "#ffb347", "#a0e7e5"], "Creamy, slow-moving pastel blend.", { variant: 1, tune: { intensity: 35, distortion: 55, scale: 0.8 } }),
  p("color-wheel", "Color Wheel", "gradients", "conic", ["#ff5f6d", "#ffc371", "#47cacc", "#6a4cff"], "A conic gradient turning around its center.", { mouse: true, tune: { intensity: 40, distortion: 20, complexity: 4 } }),
  p("satin-folds", "Satin Folds", "gradients", "folds", ["#b0156f", "#c8238a", "#d9389f", "#e553b4"], "Soft fabric folds with crisp creases.", { tune: { complexity: 4, intensity: 45, distortion: 30, grain: 6 } }),
  p("lilac-haze", "Lilac Haze", "gradients", "folds", ["#b46fe6", "#c785e8", "#dc9fe3", "#f0b6dc"], "Pale silk sheets with fine light streaks.", { variant: 1, tune: { complexity: 3, intensity: 40, distortion: 50, grain: 4 } }),
  p("gradient-shift", "Gradient Shift", "gradients", "shift", ["#221d3d", "#3f86d6", "#3c3a8c", "#7a2bc2"], "Blue and violet light drifting across a dusky field.", { tune: { intensity: 45, distortion: 25, grain: 4 } }),
  p("galaxy-gradient", "Galaxy Gradient", "gradients", "glitter", ["#7a1fe0", "#c68af2", "#ecb8ee", "#fdeef0"], "A glowing violet haze full of twinkling glitter.", { tune: { complexity: 5, intensity: 55, distortion: 50, grain: 0 } }),
  p("corner-glow", "Corner Glow", "gradients", "cornerglow", ["#000000", "#05054f", "#a020f0", "#efb4f6"], "A soft sweep of light from one corner, leaving dark space for your copy.", { tune: { intensity: 50, distortion: 30, grain: 2 } }),
  p("sunset-sweep", "Sunset Sweep", "gradients", "sweep", ["#ff4e50", "#fc913a", "#f9d423", "#6a3093"], "A looping gradient that drifts across the frame.", { tune: { distortion: 20, complexity: 3 } }),
  // Metallic
  p("liquid-chrome", "Liquid Chrome", "metallic", "chrome", ["#c9d6ff", "#ff9a8b", "#8fd3f4", "#ffffff"], "Molten mirror with colored reflections.", { mouse: true, tune: { complexity: 5, distortion: 45 } }),
  p("oil-slick", "Oil Slick", "metallic", "iridescent", ["#ff00a8", "#00e5ff", "#ffe600", "#7a00ff"], "Iridescent sheen that shifts with angle.", { mouse: true, tune: { intensity: 55 } }),
  p("holo-foil", "Holo Foil", "metallic", "iridescent", ["#b8f2e6", "#ffa6c1", "#aed9e0", "#fffbbd"], "Holographic sticker-foil shimmer.", { variant: 1, tune: { scale: 1.3, distortion: 25 } }),
  p("crumpled-foil", "Crumpled Foil", "metallic", "foil", ["#3b2a10", "#d4a73a", "#fff2c2", "#8a6a2a"], "Gold leaf creased into catching facets.", { mouse: true, tune: { complexity: 5, intensity: 55, reflectivity: 70, distortion: 25 } }),
  p("brushed-copper", "Brushed Copper", "metallic", "brushed", ["#3a1f14", "#b8734a", "#f2c49b", "#7a4128"], "Fine directional strokes on warm metal.", { animated: false, tune: { direction: 0, reflectivity: 75 } }),
  // Glass
  p("frosted-pane", "Frosted Pane", "glass", "frosted", ["#a8c0ff", "#fbc2eb", "#c2f0e8", "#ffffff"], "Blurred color behind sandblasted glass.", { transparent: true, tune: { refraction: 70, intensity: 55 } }),
  p("prism-lens", "Prism Lens", "glass", "iridescent", ["#ff6b6b", "#feca57", "#48dbfb", "#5f27cd"], "Light split into rainbow edges.", { transparent: true, mouse: true, variant: 2, tune: { refraction: 60, complexity: 4 } }),
  p("clear-acrylic", "Clear Acrylic", "glass", "frosted", ["#e0f7fa", "#80deea", "#ffffff", "#b39ddb"], "Clean translucent layers with soft edges.", { transparent: true, variant: 1, tune: { refraction: 15, distortion: 10, intensity: 80 } }),
  p("stained-glass", "Stained Glass", "glass", "cells", ["#1a1423", "#e63946", "#f4a261", "#2a9d8f"], "Jewel-toned panes bound by dark lead.", { transparent: true, tune: { complexity: 4, intensity: 55, refraction: 40, distortion: 15 } }),
  p("rain-ripple", "Rain Ripple", "glass", "ripple", ["#0f2027", "#2c5364", "#9be7ff", "#ffffff"], "Concentric ripples across a wet surface.", { transparent: true, mouse: true, tune: { complexity: 6, refraction: 60 } }),
  // Organic
  p("ink-liquid", "Ink in Water", "organic", "smoke", ["#05060f", "#3a0ca3", "#f72585", "#4cc9f0"], "Dye blooming through clear liquid.", { tune: { intensity: 80, distortion: 60 } }),
  p("soft-smoke", "Soft Smoke", "organic", "smoke", ["#1b1b1f", "#6b6b78", "#d8d8e0", "#a28cff"], "Drifting wisps of grey haze.", { variant: 1, tune: { intensity: 45, distortion: 30, scale: 1.3 } }),
  p("rose-marble", "Rose Marble", "organic", "marble", ["#fbeee6", "#d9a5a0", "#8c5a5a", "#ffffff"], "Veined stone with a polished finish.", { animated: false, tune: { intensity: 60, distortion: 50 } }),
  p("topographic", "Topographic", "organic", "contour", ["#14211d", "#7fb069", "#e6aa68", "#f4f1de"], "Contour lines rising over shifting terrain.", { transparent: true, tune: { complexity: 5, intensity: 30, distortion: 30, grain: 0 } }),
  p("silk-ribbons", "Silk Ribbons", "organic", "ribbons", ["#1d2a9e", "#5a2bbd", "#ff3fc6", "#b48cff"], "Translucent ribbons twisting through light.", { tune: { complexity: 5, intensity: 50, distortion: 35, grain: 5 } }),
  p("tidal-waves", "Tidal Waves", "organic", "ripple", ["#003049", "#00a6a6", "#f2e8cf", "#e76f51"], "Layered waves rolling in rhythm.", { variant: 1, tune: { complexity: 8, distortion: 40 } }),
  // Textures
  p("fine-grain", "Fine Grain", "textures", "noise", ["#f4e9dc", "#d6b89c", "#8a6a50", "#2b2018"], "Subtle tooth, like matte print stock.", { animated: false, transparent: true, tune: { intensity: 40, grain: 20 } }),
  p("static-noise", "Static Noise", "textures", "noise", ["#111111", "#5c5c5c", "#e5e5e5", "#ff3366"], "Lively speckle that flickers.", { transparent: true, variant: 1, tune: { grain: 10, intensity: 70 } }),
  p("cold-press", "Cold Press Paper", "textures", "noise", ["#fbf7ef", "#eadfc8", "#c9b99a", "#7f6f55"], "Watercolor paper fibre and texture.", { animated: false, variant: 2, tune: { intensity: 45, grain: 15 } }),
  p("linen-weave", "Linen Weave", "textures", "weave", ["#e9e1d3", "#cdbfa6", "#a8977b", "#f7f2ea"], "Woven threads with soft slubs.", { animated: false, tune: { complexity: 4, intensity: 35, distortion: 40, grain: 8 } }),
  p("film-35", "35mm Film", "textures", "noise", ["#2b1d0e", "#c47f3a", "#f6d6a8", "#3c6e71"], "Warm film stock with gentle grain.", { variant: 3, tune: { intensity: 45, grain: 25 } }),
  // Print
  p("halftone-pop", "Halftone Pop", "print", "halftone", ["#fff4d6", "#e63946", "#1d3557", "#f1c453"], "Comic-book dots in bold ink.", { animated: false, transparent: true, tune: { complexity: 4, intensity: 75 } }),
  p("riso-duo", "Riso Duo", "print", "riso", ["#fbf6ee", "#ff48b0", "#0078bf", "#ffe800"], "Misregistered two-color riso layers.", { animated: false, tune: { complexity: 5, distortion: 40, grain: 20 } }),
  p("stipple-ink", "Stipple Ink", "print", "halftone", ["#f7f1e3", "#2d3436", "#636e72", "#b2bec3"], "Hand-dotted shading, like an etching.", { animated: false, transparent: true, variant: 1, tune: { complexity: 6, intensity: 70, grain: 0 } }),
  p("line-engraving", "Line Engraving", "print", "engrave", ["#f3ead7", "#1f2a44", "#7d8597", "#c9ada7"], "Swelling lines like a banknote portrait.", { animated: false, transparent: true, tune: { complexity: 5, intensity: 65, distortion: 40, grain: 0 } }),
  p("bit-dither", "Bit Dither", "print", "dither", ["#0f380f", "#8bac0f", "#306230", "#9bbc0f"], "Ordered dither from early screens.", { animated: false, tune: { complexity: 4, grain: 0 } }),
  // Geometric
  p("blueprint-grid", "Blueprint Grid", "geometric", "grid", ["#0b3d91", "#9ec5ff", "#ffffff", "#1e5bc6"], "Precise lines on a technical ground.", { transparent: true, tune: { distortion: 10, intensity: 40, grain: 0 } }),
  p("op-pattern", "Op Pattern", "geometric", "kaleido", ["#111111", "#f5f5f5", "#ff5a36", "#ffd23f"], "Bold repeating op-art geometry.", { variant: 1, tune: { complexity: 5, distortion: 30, grain: 0 } }),
  p("moire-drift", "Moiré Drift", "geometric", "moire", ["#ffffff", "#141414", "#ff3d7f", "#3df5ff"], "Interference rings that shimmer as they move.", { mouse: true, tune: { complexity: 4, intensity: 80, grain: 0 } }),
  p("truchet-maze", "Truchet Maze", "geometric", "truchet", ["#101820", "#f2aa4c", "#ff6f61", "#6bd5c9"], "Quarter-circle tiles joined into flowing paths.", { tune: { complexity: 4, intensity: 45, distortion: 20, grain: 0 } }),
  p("bubble-overlap", "Bubble Overlap", "geometric", "bubbles", ["#3442a6", "#3d82cf", "#5ab7dd", "#7fdbe6"], "Large translucent circles drifting over each other.", { mouse: true, tune: { complexity: 4, intensity: 55, distortion: 40, grain: 0 } }),
  p("geometric-wave", "Geometric Wave", "geometric", "trimesh", ["#16245e", "#2c4ea6", "#5a8fd2", "#b0cdee"], "A triangle mesh rolling like fabric in the wind.", { tune: { complexity: 4, intensity: 35, distortion: 55, grain: 0 } }),
  p("kaleido-bloom", "Kaleido Bloom", "geometric", "kaleido", ["#ff006e", "#fb5607", "#ffbe0b", "#3a86ff"], "Mirrored segments spinning from the center.", { tune: { complexity: 5, scale: 1.1 } }),
  // Distortion
  p("signal-glitch", "Signal Glitch", "distortion", "glitch", ["#0d0d0d", "#ff0055", "#00f0ff", "#f5f5f5"], "Torn digital bands and color shifts.", { tune: { intensity: 65, distortion: 45 } }),
  p("heat-displace", "Heat Haze", "distortion", "sweep", ["#2d0b00", "#ff6d00", "#ffd000", "#7a1f00"], "Wavering air like heat off asphalt.", { variant: 1, tune: { direction: 90, distortion: 85, scale: 1.5, complexity: 2 } }),
  p("mosaic-pixel", "Mosaic Pixel", "distortion", "pixel", ["#264653", "#2a9d8f", "#e9c46a", "#e76f51"], "Chunky pixel blocks over color.", { animated: false, tune: { complexity: 3, grain: 0 } }),
  p("vortex-twist", "Vortex Twist", "distortion", "twirl", ["#16003b", "#f72585", "#7209b7", "#4cc9f0"], "Colors wound into a spinning whirlpool.", { mouse: true, tune: { distortion: 55, intensity: 50, complexity: 4 } }),
  p("liquid-warp", "Liquid Warp", "distortion", "sweep", ["#7400b8", "#5390d9", "#56cfe1", "#80ffdb"], "Colors stretched and twisted like taffy.", { variant: 1, tune: { distortion: 75, complexity: 4 } }),
  // Light
  p("neon-glow", "Neon Glow", "light", "glow", ["#07010f", "#ff2fd1", "#7a2bff", "#2ff3ff"], "A soft luminous core with halo.", { transparent: true, mouse: true, tune: { intensity: 60, distortion: 40, grain: 0 } }),
  p("pool-caustics", "Pool Caustics", "light", "caustics", ["#013a63", "#2a9df4", "#d0efff", "#ffffff"], "Dancing light on the bottom of a pool.", { tune: { intensity: 60, complexity: 4 } }),
  p("glass-reflect", "Glass Reflections", "light", "chrome", ["#1a1a2e", "#e0e1dd", "#778da9", "#ffffff"], "Sharp highlights sliding over a surface.", { mouse: true, tune: { complexity: 2, intensity: 30, reflectivity: 95, distortion: 15, scale: 1.6 } }),
  p("bokeh-lights", "Bokeh Lights", "light", "bokeh", ["#0d0a1a", "#ffb4a2", "#ffd166", "#8ecae6"], "Out-of-focus lights drifting at night.", { transparent: true, mouse: true, tune: { complexity: 5, intensity: 55, distortion: 40, grain: 10 } }),
  p("deep-space", "Deep Space", "light", "starfield", ["#04030c", "#2a0fa6", "#8b3dff", "#ff4fd8"], "Stars drifting slowly out from the center.", { transparent: true, mouse: true, tune: { complexity: 5, intensity: 50, distortion: 30, grain: 0 } }),
  p("shimmering-bars", "Shimmering Bars", "light", "bars", ["#102a48", "#2f6688", "#40709a", "#4f4f9c"], "Slanted bars of light glinting over deep blue.", { tune: { complexity: 5, intensity: 50, grain: 4 } }),
  p("neon-circles", "Neon Circles", "light", "neonrings", ["#4fb3ff", "#a6f03c", "#ff3fb4", "#b45cff"], "Glowing neon arcs circling around an open center.", { transparent: true, mouse: true, tune: { complexity: 5, intensity: 50, distortion: 0, grain: 0 } }),
  p("god-rays", "God Rays", "light", "rays", ["#120a02", "#ffb347", "#fff1c1", "#ff7b00"], "Beams of light breaking through haze.", { transparent: true, tune: { intensity: 60, distortion: 50 } }),
  // Retro
  p("crt-phosphor", "CRT Phosphor", "retro", "scanlines", ["#001b0b", "#00ff88", "#00994d", "#c6ffdd"], "Glowing green tube with curved scanlines.", { tune: { intensity: 55, distortion: 30, grain: 15 } }),
  p("scanline-sunset", "Scanline Sunset", "retro", "scanlines", ["#2b1055", "#d53369", "#ff9a44", "#ffe259"], "Synthwave gradient through scanlines.", { variant: 1, tune: { intensity: 40, distortion: 20, grain: 8 } }),
  p("vhs-tape", "VHS Tape", "retro", "vhs", ["#111111", "#ff004c", "#00e1ff", "#f2f2f2"], "Tracking wobble and chroma bleed.", { tune: { intensity: 55, distortion: 45, grain: 15 } }),
  p("retro-horizon", "Retro Horizon", "retro", "synthgrid", ["#0b0221", "#3d1a6e", "#ff2a6d", "#ffd319"], "A striped sun over a neon grid floor.", { tune: { complexity: 4, intensity: 45, distortion: 0, grain: 10 } }),
  p("analog-tv", "Analog TV", "retro", "vhs", ["#2e2e2e", "#ffd166", "#06d6a0", "#ef476f"], "Warm broadcast fuzz and color bars.", { variant: 1, tune: { intensity: 40, distortion: 30, grain: 20 } }),
];

export const presetById = (id: string) => PRESETS.find((x) => x.id === id) ?? PRESETS[0];
export const controlsFor = (preset: ShaderPreset): ControlId[] => preset.controls ?? CATEGORY_CONTROLS[preset.category];
export const categoryLabel = (id: CategoryId) => CATEGORIES.find((c) => c.id === id)?.label ?? id;
