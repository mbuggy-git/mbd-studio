import { PRESETS, presetById } from "./presets";
import type { AnimationSettings, ModeSettings, PreviewSettings, ShaderParams, ShaderPreset, Workspace } from "./types";

export const defaultParams = (preset: ShaderPreset): ShaderParams => ({
  colors: [...preset.colors],
  scale: 1,
  intensity: 70,
  distortion: 35,
  complexity: 5,
  grain: preset.category === "textures" ? 60 : 12,
  opacity: 100,
  direction: 135,
  rotation: 0,
  brightness: 100,
  contrast: 100,
  reflectivity: 60,
  refraction: 40,
  seed: 1024,
  ...preset.tune,
  advanced: { octaves: 4, uvWarp: 0.35, fresnelPower: 2.5, blendMode: "normal", precision: "mediump" },
});

export const defaultAnimation = (): AnimationSettings => ({
  speed: 1,
  direction: "right",
  intensity: 60,
  loopSeconds: 8,
  seamless: true,
  followMouse: false,
});

export const defaultPreview = (): PreviewSettings => ({
  aspect: "16:9",
  customW: 1200,
  customH: 900,
  animated: true,
  playing: true,
  transparent: false,
});

export const defaultModeSettings = (): ModeSettings => ({
  text: "Shader",
  shape: "rounded",
  type: { font: "Space Grotesk", weight: 700, size: 34, align: "center", letterSpacing: -20, lineHeight: 95, x: 50, y: 50, fill: "inside", ink: "#F6EBE5", background: "#1C1411" },
  shapeOpts: { size: 64, x: 50, y: 50, rotation: 0, proportion: 100, radius: 18, sides: 6, inner: 45, softness: 0, background: "#1C1411" },
  image: { fit: "cover", zoom: 1, x: 0, y: 0, amount: 70, edges: "mirror" },
});

export const createWorkspace = (presetId = PRESETS[0].id): Workspace => {
  const preset = presetById(presetId);
  return {
    presetId: preset.id,
    mode: "background",
    params: defaultParams(preset),
    animation: defaultAnimation(),
    preview: { ...defaultPreview(), animated: preset.animated },
    modeSettings: defaultModeSettings(),
  };
};

export const aspectRatio = (p: PreviewSettings) => {
  switch (p.aspect) {
    case "1:1": return 1;
    case "16:9": return 16 / 9;
    case "9:16": return 9 / 16;
    case "4:5": return 4 / 5;
    case "3:2": return 3 / 2;
    default: return Math.max(0.2, p.customW / Math.max(1, p.customH));
  }
};
