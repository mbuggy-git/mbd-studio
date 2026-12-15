import { findFont } from "../../brand/fonts";
import { VERTEX, fragmentSource } from "../engine/glsl";
import { buildUniforms, hexToRgb, loopDuration } from "../engine/uniforms";
import { presetById } from "../presets";
import { edgeValue, shownColors, type Workspace } from "../types";
import { RUNTIME } from "./runtime";

export type CodeFormat = "html" | "js" | "react" | "embed" | "glsl" | "json";

export const CODE_FORMATS: { id: CodeFormat; label: string; file: string; hint: string }[] = [
  { id: "html", label: "HTML", file: "html", hint: "A complete page. Open it in a browser or drop it on any host." },
  { id: "js", label: "JavaScript", file: "js", hint: "A module with mountShader(). Import it and point it at any element." },
  { id: "react", label: "React", file: "tsx", hint: "A drop-in component. Size it with className or style." },
  { id: "embed", label: "Embed", file: "html", hint: "Paste into an Embed or Custom code block in Webflow, Framer, Squarespace or WordPress." },
  { id: "glsl", label: "GLSL", file: "frag", hint: "The fragment shader alone, with every uniform's value, for your own pipeline." },
  { id: "json", label: "JSON", file: "json", hint: "Every setting. Import it back into Shader Palette or keep it with your project." },
];

const BYLINE = "Made with Shader Palette by MBD Studio · https://mbd.studio/palette/shader";

const round = (v: number) => Math.round(v * 10000) / 10000;
const tidy = (v: number | number[]) => (Array.isArray(v) ? v.map(round) : round(v));

/** Everything the runtime needs, with numbers rounded so the code stays readable. */
export function runtimeConfig(ws: Workspace, opts: { imageSrc?: string } = {}) {
  const preset = presetById(ws.presetId);
  const { params, animation, preview, mode, modeSettings: m } = ws;
  const transparent = preview.transparent && (preset.transparent || mode !== "background");
  const all = buildUniforms({ preset, params, animation, phase: 0, transparent, pointer: null, size: { w: 1, h: 1 } });
  delete all.u_phase;
  delete all.u_mouse;
  delete all.u_mouseOn;
  const uniforms: Record<string, number | number[]> = {};
  for (const [k, v] of Object.entries(all)) uniforms[k] = tidy(v as number | number[]);
  const BLEND = { normal: 0, screen: 1, multiply: 2, overlay: 3 } as const;
  Object.assign(uniforms, {
    u_maskOn: mode === "typography" ? (m.type.fill === "behind" ? 2 : 1) : mode === "shape" ? 1 : 0,
    u_bg: tidy(hexToRgb(mode === "shape" ? m.shapeOpts.background : m.type.background)),
    u_ink: tidy(hexToRgb(m.type.ink)),
    u_imgOn: 0,
    u_imgRect: [0, 0, 1, 1],
    u_blend: BLEND[params.advanced.blendMode] ?? 0,
    u_edge: edgeValue(m.image),
    u_imgMix: round(m.image.amount / 100),
  });
  const t = m.type;
  const o = m.shapeOpts;
  const mask =
    mode === "typography"
      ? { kind: "type", text: m.text || "Shader", font: t.font, stack: findFont(t.font)?.stack ?? `'${t.font}', sans-serif`, weight: t.weight, size: t.size, align: t.align, letterSpacing: t.letterSpacing, lineHeight: t.lineHeight, x: t.x, y: t.y }
      : mode === "shape"
        ? { kind: "shape", shape: m.shape, size: o.size, x: o.x, y: o.y, rotation: o.rotation, proportion: o.proportion, radius: o.radius, sides: o.sides, inner: o.inner, softness: o.softness }
        : null;
  const animated = preview.animated && preset.animated;
  return {
    label: `${preset.name} shader${mode === "typography" ? `: ${m.text.replace(/\s+/g, " ")}` : ""}`,
    animate: animated,
    loopSeconds: round(loopDuration(animation)),
    seamless: animation.seamless,
    mouse: preset.mouse && animation.followMouse,
    mask,
    image: mode === "image" ? { src: opts.imageSrc ?? "your-image.jpg", fit: m.image.fit, zoom: m.image.zoom, x: m.image.x, y: m.image.y } : null,
    fallback: `linear-gradient(135deg, ${shownColors(params).join(", ")})`,
    uniforms,
    vertex: VERTEX,
    fragment: fragmentSource(preset.look, params.advanced.precision),
  };
}

const aspectCss = (ws: Workspace) => {
  const v = ws.preview;
  if (v.aspect === "custom") return `${v.customW} / ${v.customH}`;
  const [a, b] = v.aspect.split(":");
  return `${a} / ${b}`;
};

/** The config as a JS literal, with the long shader strings kept readable. */
function configLiteral(cfg: ReturnType<typeof runtimeConfig>, indent = "") {
  const { vertex, fragment, ...rest } = cfg;
  const body = JSON.stringify(rest, null, 2)
    .replace(/\n/g, `\n${indent}`)
    // Keep number arrays on one line.
    .replace(/\[\s+([-\d.,\s]+?)\s+\]/g, (_, inner: string) => `[${inner.replace(/\s+/g, " ").trim()}]`);
  const str = (s: string) => "`" + s.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${") + "`";
  return `${body.replace(/\n\s*\}$/, ",\n")}${indent}  "vertex": ${str(vertex)},\n${indent}  "fragment": ${str(fragment)}\n${indent}}`;
}

const fontLink = (ws: Workspace) => {
  if (ws.mode !== "typography") return "";
  const f = ws.modeSettings.type.font.replace(/ /g, "+");
  return `<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${f}:wght@300;400;700;900&display=swap">\n`;
};

const imageNote = (ws: Workspace, embedded: boolean) =>
  ws.mode === "image" && !embedded ? "// Replace your-image.jpg with your image's address. It must be on the same site, or a host that allows cross-origin use.\n" : "";

export function buildCode(format: CodeFormat, ws: Workspace, opts: { name: string; imageSrc?: string }): string {
  const cfg = runtimeConfig(ws, { imageSrc: opts.imageSrc });
  const name = opts.name;
  if (format === "json") return JSON.stringify({ format: "shader-palette", version: 1, shaders: [{ name, ...ws }] }, null, 2);

  if (format === "glsl") {
    const lines = Object.entries(cfg.uniforms).map(([k, v]) => `//   ${k} = ${Array.isArray(v) ? `[${v.join(", ")}]` : v}`);
    return [
      `// ${name} · ${BYLINE}`,
      "// WebGL 2 / GLSL ES 3.00 fragment shader. Draw a full-screen triangle with the vertex shader below.",
      "// Set every frame: u_res (canvas pixels), u_phase (0–1 through the loop; seamless loops wrap),",
      "//   u_mouse (pointer in shader space) and u_mouseOn. u_mask and u_img are optional textures (units 0 and 1).",
      `// Loop length: ${cfg.loopSeconds}s${cfg.animate ? "" : " (still: use u_phase = 0.12)"}`,
      "// Uniform values:",
      ...lines,
      "",
      "// —— Vertex shader ——",
      ...VERTEX.split("\n").map((l) => `// ${l}`),
      "",
      cfg.fragment,
    ].join("\n");
  }

  const literal = configLiteral(cfg);
  const id = "shader-" + Math.random().toString(36).slice(2, 7);

  if (format === "js") {
    return `// ${name}\n// ${BYLINE}\n${imageNote(ws, !!opts.imageSrc)}//\n// Usage:\n//   import { mountShader, config } from "./${fileName(name, "js").replace(/\.js$/, "")}.js";\n//   const shader = mountShader(document.querySelector("#hero"), config);\n//   // shader.pause(), shader.play(), shader.destroy()\n// The element sets the size; the shader fills it.${ws.mode === "typography" ? `\n// Load the ${ws.modeSettings.type.font} font on your page (Google Fonts) so the text renders in it.` : ""}\n\nexport const config = ${literal};\n\nexport ${RUNTIME}\n`;
  }

  if (format === "react") {
    const comp = componentName(name);
    return `// ${name}\n// ${BYLINE}\n${imageNote(ws, !!opts.imageSrc)}// Usage: <${comp} className="h-[480px] w-full" />  — the element sets the size.${ws.mode === "typography" ? `\n// Load the ${ws.modeSettings.type.font} font on your page (Google Fonts) so the text renders in it.` : ""}\n// @ts-nocheck — plain browser JavaScript inside; safe in TypeScript projects.\nimport { useEffect, useRef, type CSSProperties } from "react";\n\nexport default function ${comp}({ className, style }: { className?: string; style?: CSSProperties }) {\n  const ref = useRef<HTMLDivElement>(null);\n  useEffect(() => {\n    if (!ref.current) return;\n    const shader = mountShader(ref.current, config);\n    return () => shader.destroy();\n  }, []);\n  return <div ref={ref} className={className} style={{ aspectRatio: "${aspectCss(ws)}", ...style }} />;\n}\n\nconst config = ${literal};\n\n${RUNTIME}\n`;
  }

  const holder = `<div id="${id}" style="width:100%;aspect-ratio:${aspectCss(ws)}"></div>`;
  const script = `<script>\n${RUNTIME}\n\nmountShader(document.getElementById("${id}"), ${literal});\n</script>`;

  if (format === "embed") {
    return `<!-- ${name} · ${BYLINE} -->\n${ws.mode === "image" && !opts.imageSrc ? "<!-- Replace your-image.jpg below with your image's address. -->\n" : ""}${fontLink(ws)}${holder}\n${script}\n`;
  }

  // html
  const bg = ws.preview.transparent ? "transparent" : "#111";
  return `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${escapeHtml(name)}</title>\n<!-- ${BYLINE} -->\n${fontLink(ws)}<style>\n  html, body { margin: 0; min-height: 100%; background: ${bg}; }\n  body { display: grid; place-items: center; min-height: 100vh; }\n  #${id} { width: min(100vw, calc(100vh * ${aspectCss(ws)})); }\n</style>\n</head>\n<body>\n${holder}\n${script}\n</body>\n</html>\n`;
}

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export const componentName = (name: string) => {
  const words = name.replace(/[^A-Za-z0-9 ]+/g, " ").trim().split(/\s+/).filter(Boolean);
  const pascal = words.map((w) => w[0].toUpperCase() + w.slice(1)).join("");
  return /^[A-Z]/.test(pascal) ? pascal.slice(0, 40) : `Shader${pascal}`.slice(0, 40);
};

export const fileName = (name: string, ext: string) => (ext === "tsx" ? `${componentName(name)}.tsx` : `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "shader"}.${ext}`);
