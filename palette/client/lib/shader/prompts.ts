import { hexToRgb, loopDuration } from "./engine/uniforms";
import { categoryLabel, presetById } from "./presets";
import { shownColors, type CategoryId, type MotionDirection, type Workspace } from "./types";

export type PromptTarget = "firefly" | "figma" | "claude" | "general";

export const PROMPT_TARGETS: { id: PromptTarget; label: string; hint: string }[] = [
  { id: "firefly", label: "Firefly", hint: "For Adobe Firefly image and video. Colors as names, plus the aspect setting to pick." },
  { id: "figma", label: "Figma", hint: "For Figma Make or Figma's AI: frame size, exact hex colors, type and layers." },
  { id: "claude", label: "Claude Code", hint: "An implementation brief for Claude Code or another coding assistant." },
  { id: "general", label: "Any AI", hint: "A plain description that works with most image and design tools." },
];

// ——— Color names ———

const NAMES: [string, string][] = [
  ["black", "#0B0B0D"], ["charcoal", "#2B2D33"], ["slate gray", "#5D6470"], ["silver", "#BFC3C9"], ["white", "#FAFAFA"], ["cream", "#F4EAD5"],
  ["ivory", "#FFF8E7"], ["sand", "#D8C3A0"], ["tan", "#C49A6C"], ["caramel", "#B8702E"], ["chocolate brown", "#5A3220"], ["espresso", "#3A2318"],
  ["terracotta", "#C2613F"], ["rust", "#A6431E"], ["burgundy", "#6E1A2C"], ["crimson", "#B3122E"], ["red", "#E0242F"], ["coral", "#FF7A65"],
  ["salmon", "#F79A80"], ["peach", "#FFC2A0"], ["blush pink", "#F2C4C8"], ["pink", "#FF8AB8"], ["hot pink", "#FF3D9A"], ["magenta", "#D2238A"],
  ["plum", "#6B2D5C"], ["mauve", "#B784A7"], ["lavender", "#B9A7E8"], ["lilac", "#D6C4F0"], ["violet", "#7B4DFF"], ["purple", "#5B2A86"],
  ["indigo", "#33268F"], ["navy", "#14213D"], ["midnight blue", "#0E1636"], ["cobalt blue", "#1F4FD1"], ["royal blue", "#3058E8"], ["sky blue", "#8CC8F2"],
  ["baby blue", "#BFE0F7"], ["cyan", "#18C6E0"], ["turquoise", "#2CC5B5"], ["teal", "#0F7C7A"], ["aqua", "#7FE5DC"], ["mint", "#A8E8C8"],
  ["sage green", "#9CAF88"], ["olive", "#6E7A2E"], ["forest green", "#1F5A36"], ["emerald", "#119C62"], ["lime", "#A6E22E"], ["chartreuse", "#D4F13C"],
  ["lemon yellow", "#FFE95A"], ["sunflower yellow", "#FFD166"], ["butter yellow", "#F8E7A1"], ["gold", "#E5A615"], ["mustard", "#C99A1E"], ["amber", "#FFB000"], ["tangerine", "#FF8F1F"],
  ["orange", "#F26B1D"], ["copper", "#B8733E"], ["bronze", "#8C6A3A"],
  ["clay", "#A66E58"], ["dusty rose", "#C4878A"], ["amethyst", "#9966CC"], ["orchid", "#D29BD0"], ["gray", "#8A8A8A"], ["light gray", "#D0D0D0"],
];

const lab = (hex: string) => {
  const [r, g, b] = hexToRgb(hex).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
const NAMED = NAMES.map(([n, h]) => ({ n, L: lab(h) }));

/** The nearest everyday color name, e.g. "#7B5CFF" → "violet". */
export function colorName(hex: string) {
  const [L, a, b] = lab(hex);
  let best = NAMED[0];
  let d = Infinity;
  for (const c of NAMED) {
    // Hue matters more than lightness to how people name colors.
    const dd = (c.L[0] - L) ** 2 + 2.5 * ((c.L[1] - a) ** 2 + (c.L[2] - b) ** 2);
    if (dd < d) {
      d = dd;
      best = c;
    }
  }
  const shade = L > 0.9 && !/white|ivory|cream|baby|butter|lilac|blush/.test(best.n) ? "pale " : L < 0.3 && !/black|navy|midnight|espresso|charcoal|chocolate|burgundy/.test(best.n) ? "deep " : "";
  return shade + best.n;
}

const uniqueNames = (colors: string[]) => [...new Set(colors.map(colorName))];
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

// ——— Shared description ———

const STYLE: Record<CategoryId, string> = {
  gradients: "soft blended gradients with smooth, painterly color transitions",
  metallic: "reflective liquid metal with crisp specular highlights",
  glass: "translucent glass with refraction and soft frosted diffusion",
  organic: "flowing organic forms like ink, smoke, marble and water",
  textures: "fine tactile texture: grain, paper fibers and film noise",
  print: "printed texture: halftone dots, risograph ink and dithering",
  geometric: "precise geometric pattern with clean repeating forms",
  distortion: "digital distortion: glitches, displaced pixels and warping",
  light: "glowing light: soft bloom, caustics and light rays",
  retro: "retro analog video: CRT scanlines, phosphor glow and VHS tracking",
};

const level = (n: number) => (n >= 70 ? "strong" : n >= 40 ? "moderate" : n > 10 ? "subtle" : "minimal");
const speed = (s: number) => (s <= 0.6 ? "slow, calm" : s >= 1.6 ? "fast, energetic" : "smooth, steady");
/** How the motion travels, in words: "drifting left", "zooming in from the center"... */
const moveWords = (d: MotionDirection, verb: string) =>
  d === "orbit" ? "in a gentle orbit" : d === "zoomIn" ? "zooming in from the center" : d === "zoomOut" ? "zooming out toward the center" : `${verb} ${d}`;

const FIREFLY_ASPECT: Record<string, string> = { "1:1": "Square (1:1)", "16:9": "Widescreen (16:9)", "9:16": "Vertical (9:16)", "4:5": "Portrait (3:4)", "3:2": "Landscape (4:3)" };

function sizeOf(ws: Workspace) {
  const v = ws.preview;
  if (v.aspect === "custom") return { w: v.customW, h: v.customH, label: `${v.customW}×${v.customH}` };
  const [a, b] = v.aspect.split(":").map(Number);
  const w = a >= b ? 1920 : Math.round((1920 * a) / b);
  const h = a >= b ? Math.round((1920 * b) / a) : 1920;
  return { w, h, label: v.aspect };
}

function subject(ws: Workspace, forImageModel: boolean) {
  const m = ws.modeSettings;
  if (ws.mode === "typography") {
    const t = m.type;
    const weight = t.weight >= 900 ? "black" : t.weight >= 700 ? "bold" : t.weight <= 300 ? "light" : "regular";
    return t.fill === "behind"
      ? `with the text "${m.text.replace(/\n/g, " ")}" set in ${weight} ${t.font} in solid ${forImageModel ? colorName(t.ink) : t.ink} on top`
      : `filling the letters of the text "${m.text.replace(/\n/g, " ")}" set in ${weight} ${t.font}, on a ${forImageModel ? colorName(t.background) : t.background} background`;
  }
  if (ws.mode === "shape") {
    const o = m.shapeOpts;
    const shape = m.shape === "polygon" ? `${o.sides}-sided polygon` : m.shape === "star" ? `${o.sides}-point star` : m.shape === "rounded" ? "rounded rectangle" : m.shape;
    return `filling a single ${shape} shape${o.softness > 8 ? " with soft, glowing edges" : ""}, centered on a ${forImageModel ? colorName(o.background) : o.background} background`;
  }
  if (ws.mode === "image") return "applied to the provided photo as a stylized treatment, keeping the subject recognizable";
  return "as a full-bleed abstract background";
}

// ——— Builders ———

export function buildPrompt(target: PromptTarget, ws: Workspace): string {
  const preset = presetById(ws.presetId);
  const p = ws.params;
  const a = ws.animation;
  const animated = ws.preview.animated && preset.animated;
  const size = sizeOf(ws);
  const look = `${preset.name.toLowerCase()} effect: ${preset.blurb.replace(/\.$/, "").toLowerCase()}`;

  if (target === "firefly") {
    const names = uniqueNames(shownColors(p));
    return [
      `${ws.mode === "background" ? "Abstract " : ""}${look}, ${subject(ws, true)}.`.replace(/^./, (c) => c.toUpperCase()),
      `Style: ${STYLE[preset.category]}. ${level(p.intensity)[0].toUpperCase() + level(p.intensity).slice(1)} effect, ${level(p.distortion)} distortion${p.grain > 10 ? `, ${level(p.grain)} film grain` : ""}.`,
      `Color palette: ${list(names)}, nothing else.`,
      animated ? `Motion: ${speed(a.speed)} movement ${moveWords(a.direction, "drifting")}, looping seamlessly.` : "",
      `High detail, clean and polished, no watermark, ${ws.mode === "typography" ? "no other text" : "no text"}.`,
      `\nSettings: Aspect ratio ${FIREFLY_ASPECT[ws.preview.aspect] ?? `closest to ${size.label}`} · Content type Art${ws.mode === "image" ? " · upload your photo as the Structure or Composition reference" : ""}${animated ? " · for video, use Firefly Video with this prompt" : ""}.`,
    ]
      .filter(Boolean)
      .join(" ")
      .replace(/ \n/g, "\n");
  }

  if (target === "figma") {
    const m = ws.modeSettings;
    const roles = ["base", "highlight", "accent", "depth", "fifth", "sixth"];
    const lines = [
      `Create a ${size.w}×${size.h} frame named "${preset.name}".`,
      `Fill it with a ${look} — ${STYLE[preset.category]}.`,
      `Use exactly these colors: ${shownColors(p).map((c, i) => `${c.toUpperCase()} (${roles[i]})`).join(", ")}.`,
    ];
    if (ws.mode === "typography") {
      const t = m.type;
      lines.push(
        `Add a text layer "${m.text.replace(/\n/g, " ")}"${m.text.includes("\n") ? ` on ${m.text.split("\n").length} lines` : ""} in ${t.font} ${t.weight}, about ${Math.round((t.size / 100) * size.h)}px, ${t.align} aligned, letter spacing ${(t.letterSpacing / 10).toFixed(1)}%, line height ${t.lineHeight}%, positioned ${t.x}% across and ${t.y}% down.`,
        t.fill === "behind" ? `Set the text in solid ${t.ink} above the effect.` : `Use the text as a mask so the effect shows only inside the letters; the frame background is ${t.background}.`,
      );
    } else if (ws.mode === "shape") {
      const o = m.shapeOpts;
      lines.push(`Add a ${m.shape} shape about ${o.size}% of the frame's short side, rotated ${o.rotation}°${m.shape === "polygon" || m.shape === "star" ? `, ${o.sides} ${m.shape === "star" ? "points" : "sides"}` : ""}${o.radius ? `, corner radius ${o.radius}%` : ""}${o.softness ? `, ${o.softness}% edge blur` : ""}, and use it as a mask for the effect. Frame background: ${o.background}.`);
    } else if (ws.mode === "image") {
      lines.push(`Place the image to fill the frame (${m.image.fit === "cover" ? "fill" : m.image.fit === "contain" ? "fit" : "stretch"}) and apply the effect over it at about ${m.image.amount}% strength${p.advanced.blendMode !== "normal" ? ` with the ${p.advanced.blendMode} blend mode` : ""}.`);
    }
    lines.push(
      `Effect details: scale ${p.scale.toFixed(2)}×, ${level(p.intensity)} intensity, ${level(p.distortion)} distortion, ${p.grain > 5 ? `${level(p.grain)} noise grain, ` : ""}rotated ${p.rotation}°.`,
      "If shader or noise fills are available, use them; otherwise build it from layered gradient fills, blurs and a noise texture. Name the layers clearly.",
      animated ? `For prototypes, it animates in a seamless ${+loopDuration(a).toFixed(1)}-second loop drifting ${a.direction}.` : "",
    );
    return lines.filter(Boolean).join("\n");
  }

  if (target === "claude") {
    return [
      `Build a reusable WebGL 2 shader component: "${preset.name}" — ${preset.blurb}`,
      "",
      "Look:",
      `- ${STYLE[preset.category][0].toUpperCase() + STYLE[preset.category].slice(1)}.`,
      `- Palette (blend between colors in OKLab, not RGB): ${shownColors(p).map((c) => c.toUpperCase()).join(", ")}.`,
      `- Scale ${p.scale.toFixed(2)}, intensity ${p.intensity}/100, distortion ${p.distortion}/100, detail ${p.complexity}/10, grain ${p.grain}/100, rotation ${p.rotation}°, brightness ${p.brightness}%, contrast ${p.contrast}%, seed ${p.seed}.`,
      `- Placement: ${subject(ws, false)}.`,
      "",
      "Motion:",
      animated
        ? `- ${a.seamless ? "Seamless" : "Continuous"} ${loopDuration(a).toFixed(1)}s loop: drive everything from phase = fract(time / ${loopDuration(a).toFixed(1)}) through sin/cos(2π·phase), so the last frame meets the first.\n- Direction ${a.direction}, motion amount ${a.intensity}/100${preset.mouse && a.followMouse ? ", reacts gently to the pointer" : ""}.`
        : "- Still image; no animation.",
      "",
      "Requirements:",
      "- One full-screen triangle and one fragment shader; settings are uniforms, so changing them never recompiles.",
      `- Aspect ${size.label}; keep the pattern aspect-correct (reframe, don't stretch) when resized.`,
      "- Cap devicePixelRatio at 2, pause when off screen or the tab is hidden, and start paused under prefers-reduced-motion.",
      "- Fall back to a CSS gradient of the palette when WebGL 2 is unavailable, and recover from context loss.",
      "",
      "Full settings from Shader Palette:",
      "```json",
      JSON.stringify({ preset: preset.id, mode: ws.mode, params: p, animation: a, preview: ws.preview, modeSettings: ws.modeSettings }, null, 2),
      "```",
      "",
      "Tip: Shader Palette's Copy code → React gives a working component with this exact shader, if you'd rather start from that.",
    ].join("\n");
  }

  return [
    `Create a ${look} (${categoryLabel(preset.category).toLowerCase()} style), ${subject(ws, false)}, at a ${size.label} aspect ratio${ws.preview.transparent ? " on a transparent background" : ""}.`,
    `Style: ${STYLE[preset.category]}.`,
    `Use this color palette: ${shownColors(p).map((c) => `${colorName(c)} (${c.toUpperCase()})`).join(", ")}.`,
    `Pattern scale around ${p.scale.toFixed(2)}×, ${level(p.intensity)} intensity, ${level(p.distortion)} distortion, detail level ${p.complexity} of 10, ${level(p.grain)} film grain, rotated ${p.rotation}°.`,
    animated ? `Animate it with ${speed(a.speed)} motion ${moveWords(a.direction, "flowing")}, as a ${a.seamless ? "seamless " : ""}${loopDuration(a).toFixed(1)}-second loop.` : "Keep it as a still image.",
    "Polished and high resolution, for web, app and brand use.",
  ].join(" ");
}
