import { edgeValue, type ImageSettings, type ShaderParams, type Workspace } from "../types";
import { imageRect, type LoadedImage, type MaskSpec } from "./mask";
import { hexToRgb } from "./uniforms";

/** What the shader is applied to, beyond a plain background. */
export type Surface = {
  /** Text or shape to clip to (or to draw over the shader). */
  mask?: MaskSpec | null;
  /** inside: the shader fills the mask. behind: solid ink drawn over the shader. */
  maskMode?: "inside" | "behind";
  /** Canvas color around the mask when the output isn't transparent. */
  background?: string;
  ink?: string;
  image?: LoadedImage | null;
  imageSettings?: ImageSettings;
};

/** The surface for the workspace's creative mode. */
export function surfaceFor(ws: Pick<Workspace, "mode" | "modeSettings">, image: LoadedImage | null): Surface {
  const ms = ws.modeSettings;
  if (ws.mode === "typography") {
    const t = ms.type;
    return { mask: { kind: "type", text: ms.text || "Shader", type: t }, maskMode: t.fill, background: t.background, ink: t.ink };
  }
  if (ws.mode === "shape") return { mask: { kind: "shape", shape: ms.shape, opts: ms.shapeOpts }, maskMode: "inside", background: ms.shapeOpts.background };
  if (ws.mode === "image") return { image, imageSettings: ms.image };
  return {};
}

const BLEND = { normal: 0, screen: 1, multiply: 2, overlay: 3 } as const;

/** Uniforms for the mask and image, on top of the shader's own. */
export function surfaceUniforms(sf: Surface | undefined, params: ShaderParams, w: number, h: number) {
  const img = sf?.image ?? null;
  return {
    u_maskOn: sf?.mask ? (sf.maskMode === "behind" ? 2 : 1) : 0,
    u_bg: hexToRgb(sf?.background ?? "#000000"),
    u_ink: hexToRgb(sf?.ink ?? "#ffffff"),
    u_imgOn: img ? 1 : 0,
    u_imgRect: img && sf?.imageSettings ? imageRect(img, w, h, sf.imageSettings) : [0, 0, 1, 1],
    u_blend: BLEND[params.advanced.blendMode] ?? 0,
    u_edge: sf?.imageSettings ? edgeValue(sf.imageSettings) : 0,
    u_imgMix: (sf?.imageSettings?.amount ?? 70) / 100,
  };
}
