/**
 * Shader Palette — shared types.
 * These describe *what* a designer chose. A future WebGL/WebGPU engine reads the
 * same objects, so nothing here is tied to the current concept-preview renderer.
 */

export type CategoryId =
  | "gradients"
  | "metallic"
  | "glass"
  | "organic"
  | "textures"
  | "print"
  | "geometric"
  | "distortion"
  | "light"
  | "retro";

/** Visual family used by the concept preview to sketch a preset. */
export type Look =
  | "mesh"
  | "aurora"
  | "sweep"
  | "chrome"
  | "iridescent"
  | "brushed"
  | "frosted"
  | "ripple"
  | "marble"
  | "smoke"
  | "noise"
  | "halftone"
  | "riso"
  | "dither"
  | "grid"
  | "moire"
  | "kaleido"
  | "glitch"
  | "pixel"
  | "glow"
  | "rays"
  | "caustics"
  | "scanlines"
  | "vhs"
  | "conic"
  | "foil"
  | "cells"
  | "contour"
  | "weave"
  | "engrave"
  | "truchet"
  | "twirl"
  | "bokeh"
  | "synthgrid"
  | "ribbons"
  | "folds"
  | "bubbles"
  | "shift"
  | "trimesh"
  | "starfield"
  | "bars"
  | "glitter"
  | "neonrings"
  | "cornerglow";

export type ControlId =
  | "palette"
  | "scale"
  | "intensity"
  | "distortion"
  | "complexity"
  | "grain"
  | "opacity"
  | "direction"
  | "rotation"
  | "brightness"
  | "contrast"
  | "reflectivity"
  | "refraction"
  | "seed";

export type ShaderPreset = {
  id: string;
  name: string;
  category: CategoryId;
  /** Plain-language description for designers. */
  blurb: string;
  look: Look;
  colors: [string, string, string, string];
  animated: boolean;
  transparent: boolean;
  mouse: boolean;
  /** Optional override of the category's default controls. */
  controls?: ControlId[];
  /** Which version of its look's shader to run (looks can hold a few related effects). */
  variant?: number;
  /** Starting settings that set this preset apart from others with the same look. */
  tune?: Partial<Omit<ShaderParams, "colors" | "advanced">>;
  /** Creative modes the shader works in. */
  modes: CreativeMode[];
  /** Motion that returns exactly to its first frame. */
  seamless: boolean;
  /** Where the shader code comes from, for exports. */
  license: string;
};

export type AdvancedParams = {
  octaves: number;
  uvWarp: number;
  fresnelPower: number;
  blendMode: "normal" | "screen" | "multiply" | "overlay";
  precision: "lowp" | "mediump" | "highp";
};

export type ShaderParams = {
  colors: string[];
  scale: number;
  intensity: number;
  distortion: number;
  complexity: number;
  grain: number;
  opacity: number;
  direction: number;
  rotation: number;
  brightness: number;
  contrast: number;
  reflectivity: number;
  refraction: number;
  seed: number;
  advanced: AdvancedParams;
  /** Colors and settings that Surprise Me leaves alone. */
  locks?: ParamLocks;
  /** One flag per color: hidden colors stay in the list but the shader skips them. */
  hiddenColors?: boolean[];
};

/** The colors the shader actually uses: the palette minus hidden ones, never fewer than two. */
export function shownColors(p: Pick<ShaderParams, "colors" | "hiddenColors">): string[] {
  const shown = p.colors.filter((_, i) => !p.hiddenColors?.[i]);
  return shown.length >= 2 ? shown : p.colors;
}

export type ParamLocks = {
  /** One flag per color, in palette order. */
  colors: boolean[];
  /** Slider ids, such as "scale" or "distortion". */
  params: string[];
};

export type MotionDirection = "left" | "right" | "up" | "down" | "orbit" | "zoomIn" | "zoomOut";

export type AnimationSettings = {
  speed: number;
  direction: MotionDirection;
  intensity: number;
  loopSeconds: number;
  seamless: boolean;
  followMouse: boolean;
};

export type AspectId = "1:1" | "16:9" | "9:16" | "4:5" | "3:2" | "custom";

export type PreviewSettings = {
  aspect: AspectId;
  customW: number;
  customH: number;
  animated: boolean;
  playing: boolean;
  transparent: boolean;
};

export type CreativeMode = "background" | "image" | "typography" | "shape";
export type ShapeKind = "rectangle" | "rounded" | "circle" | "ellipse" | "triangle" | "polygon" | "star" | "blob" | "ring";

/** Typography mode. Sizes and positions are relative to the canvas, so exports match the preview. */
export type TypeSettings = {
  font: string;
  weight: number;
  /** Cap size as a percentage of the canvas height. */
  size: number;
  align: "left" | "center" | "right";
  /** Letter spacing in thousandths of an em. */
  letterSpacing: number;
  /** Line spacing as a percentage of the font size. */
  lineHeight: number;
  /** Text anchor, 0–100% across and down. */
  x: number;
  y: number;
  /** Inside: the shader fills the letters. Behind: the shader fills the canvas and the text sits on top. */
  fill: "inside" | "behind";
  /** Solid text color when the shader is behind. */
  ink: string;
  /** Canvas color around the letters when the output isn't transparent. */
  background: string;
};

export type ShapeSettings = {
  /** Size as a percentage of the canvas's short side. */
  size: number;
  x: number;
  y: number;
  rotation: number;
  /** Width to height, as a percentage: 100 is even, 200 twice as wide, 50 twice as tall. */
  proportion: number;
  /** Corner rounding as a percentage of the shape's size. */
  radius: number;
  /** Polygon sides or star points. */
  sides: number;
  /** Star and ring inner size, as a percentage. */
  inner: number;
  /** Edge blur, as a percentage of the shape's size. */
  softness: number;
  background: string;
};

export type ImageSettings = {
  fit: "cover" | "contain" | "fill";
  zoom: number;
  /** Offset, -50 to 50% of the canvas. */
  x: number;
  y: number;
  /** How strongly the shader shows on the image, 0–100. */
  amount: number;
  /** Past the photo's edges: leave it empty, reflect the photo, or smear its edge colors. */
  edges: ImageEdges;
};

export type ImageEdges = "open" | "mirror" | "stretch";
export const EDGE_MODES: ImageEdges[] = ["open", "mirror", "stretch"];
/** The shader's u_edge value. "Fit inside" keeps its margins, so it's always open. */
export const edgeValue = (s: Pick<ImageSettings, "fit" | "edges">) => (s.fit === "contain" ? 0 : Math.max(0, EDGE_MODES.indexOf(s.edges)));

export type ModeSettings = {
  text: string;
  shape: ShapeKind;
  type: TypeSettings;
  shapeOpts: ShapeSettings;
  image: ImageSettings;
};

export type Workspace = {
  presetId: string;
  mode: CreativeMode;
  params: ShaderParams;
  animation: AnimationSettings;
  preview: PreviewSettings;
  modeSettings: ModeSettings;
};

export type SavedShader = Workspace & {
  id: string;
  name: string;
  category: CategoryId;
  favorite: boolean;
  createdAt: number;
  updatedAt: number;
  /** Place in "My order", set by dragging. Without one, the newest come first. */
  order?: number;
  /** Small JPEG of the preview when it was saved. */
  thumb?: string;
  /** The uploaded image, stored separately in IndexedDB. */
  image?: { id: string; name: string };
};
