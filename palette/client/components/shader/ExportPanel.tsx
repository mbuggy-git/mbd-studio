import { useMemo, useState } from "react";
import { BookmarkPlus, Check, Copy, Download } from "lucide-react";
import { buildCode, CODE_FORMATS, fileName, type CodeFormat } from "../../lib/shader/code/build";
import { buildPrompt, PROMPT_TARGETS, type PromptTarget } from "../../lib/shader/prompts";
import { copyText } from "../../lib/shader/export";
import { downloadText } from "../../lib/shader/library";
import type { LoadedImage } from "../../lib/shader/engine/mask";
import type { Workspace } from "../../lib/shader/types";
import { MediaExport } from "./MediaExport";
import { Collapsible, useBoxOrder } from "./ui";

type Props = {
  workspace: Workspace;
  /** Name used in code comments, component and file names. */
  name: string;
  image: LoadedImage | null;
  onSave: (name: string) => void;
};

const CARD = "flex flex-col gap-ds-sm rounded-lg border border-[var(--sp-line)] bg-white p-ds-md";
const CHIP = "rounded-full border border-[var(--sp-line)] bg-white px-ds-sm py-[3px] font-label text-[13px] text-[var(--sp-dark)] hover:border-[var(--sp-dark)] aria-checked:border-[var(--sp-dark)] aria-checked:bg-[var(--sp-dark)] aria-checked:text-[var(--sp-paper)]";
const PRIMARY = "ds-button h-[36px] min-h-0 rounded-lg bg-[var(--sp-dark)] px-ds-md text-[14px] text-[var(--sp-paper)] hover:bg-[var(--sp-ink)]";
const SECONDARY = "ds-button h-[36px] min-h-0 rounded-lg border border-[var(--sp-line)] bg-white px-ds-md text-[14px] text-[var(--sp-dark)] hover:border-[var(--sp-dark)]";

export function ExportPanel({ workspace, name, image, onSave }: Props) {
  const [format, setFormat] = useState<CodeFormat>("html");
  const [target, setTarget] = useState<PromptTarget>("firefly");
  const [copied, setCopied] = useState<string | null>(null);
  const [saveName, setSaveName] = useState("");
  const [saved, setSaved] = useState(false);

  const code = useMemo(() => buildCode(format, workspace, { name }), [format, workspace, name]);
  const prompt = useMemo(() => buildPrompt(target, workspace), [target, workspace]);
  const fmt = CODE_FORMATS.find((f) => f.id === format)!;
  const usesImage = workspace.mode === "image" && format !== "json" && format !== "glsl";

  const flash = (id: string) => {
    setCopied(id);
    window.setTimeout(() => setCopied((c) => (c === id ? null : c)), 1800);
  };
  const copy = async (id: string, text: string) => {
    if (await copyText(text)) flash(id);
  };
  const download = () => {
    // Downloads carry the uploaded image inside, so the file works on its own.
    const imageSrc = usesImage && image ? image.canvas.toDataURL("image/webp", 0.9) : undefined;
    const text = imageSrc ? buildCode(format, workspace, { name, imageSrc }) : code;
    const mime = format === "json" ? "application/json" : format === "html" || format === "embed" ? "text/html" : "text/plain";
    downloadText(fileName(name, fmt.file), text, mime);
    flash("download");
  };
  const save = () => {
    onSave(saveName);
    setSaveName("");
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };

  const boxes = useBoxOrder("export", ["export-code", "export-prompt", "export-media", "export-save"]);

  return (
    <section aria-labelledby="sp-export-title" className="flex flex-col gap-ds-md rounded-xl border border-[var(--sp-line)] bg-[var(--sp-paper)] p-ds-lg">
      <div className="flex flex-col gap-ds-xs">
        <p className="font-caption text-caption uppercase tracking-[0.2em] text-[var(--sp-mid)]">Export &amp; integrate</p>
        <h2 id="sp-export-title" className="font-display text-[28px] font-semibold leading-none tracking-[-0.015em] text-[var(--sp-dark)]">
          Take it with you
        </h2>
      </div>

      <Collapsible id="export-code" order={boxes} title="Copy code" defaultOpen={false} className={CARD} bodyClassName="flex flex-col gap-ds-sm">
        <div role="radiogroup" aria-label="Code format" className="flex flex-wrap gap-[6px]">
          {CODE_FORMATS.map((f) => (
            <button key={f.id} type="button" role="radio" aria-checked={format === f.id} onClick={() => setFormat(f.id)} className={CHIP}>
              {f.label}
            </button>
          ))}
        </div>
        <p className="font-caption text-caption text-[var(--sp-mid)]">{fmt.hint}</p>
        <pre tabIndex={0} aria-label={`${fmt.label} code preview`} className="max-h-[220px] overflow-auto rounded-md bg-[var(--sp-night)] p-ds-sm font-mono text-[11px] leading-[1.5] text-[var(--sp-paper)]">
          <code>{code.length > 6000 ? `${code.slice(0, 6000)}\n\n… ${Math.round(code.length / 1000)} KB in all. Copy or download for the full code.` : code}</code>
        </pre>
        <div className="flex flex-wrap items-center gap-ds-xs">
          <button type="button" onClick={() => copy("code", code)} className={PRIMARY}>
            {copied === "code" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied === "code" ? "Copied" : "Copy code"}
          </button>
          <button type="button" onClick={download} className={SECONDARY}>
            {copied === "download" ? <Check className="h-4 w-4" /> : <Download className="h-4 w-4" />}
            {fileName(name, fmt.file)}
          </button>
        </div>
        {usesImage && (
          <p className="font-caption text-caption text-[var(--sp-mid)]">{image ? "The download includes your image. Copied code points to your-image.jpg; swap in your image's address." : "Upload an image first, or point the code at your image's address."}</p>
        )}
        {workspace.mode !== "background" && (format === "glsl") && <p className="font-caption text-caption text-[var(--sp-mid)]">The text, shape or image arrives as a texture; the other formats draw it for you.</p>}
      </Collapsible>

      <Collapsible id="export-prompt" order={boxes} title="Copy AI prompt" defaultOpen={false} className={CARD} bodyClassName="flex flex-col gap-ds-sm">
        <div role="radiogroup" aria-label="Prompt for" className="flex flex-wrap gap-[6px]">
          {PROMPT_TARGETS.map((t) => (
            <button key={t.id} type="button" role="radio" aria-checked={target === t.id} onClick={() => setTarget(t.id)} className={CHIP}>
              {t.label}
            </button>
          ))}
        </div>
        <p className="font-caption text-caption text-[var(--sp-mid)]">{PROMPT_TARGETS.find((t) => t.id === target)!.hint}</p>
        <p tabIndex={0} aria-label="Prompt preview" className="max-h-[180px] overflow-y-auto whitespace-pre-wrap rounded-md border border-[var(--sp-line)] bg-[var(--sp-cream)] p-ds-sm text-[13px] leading-relaxed text-[var(--sp-dark)]">
          {prompt}
        </p>
        <button type="button" onClick={() => copy("prompt", prompt)} className={`${PRIMARY} self-start`}>
          {copied === "prompt" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied === "prompt" ? "Copied" : "Copy prompt"}
        </button>
      </Collapsible>

      <Collapsible id="export-media" order={boxes} title="Images & video" className={CARD} bodyClassName="flex flex-col gap-ds-sm">
        <MediaExport workspace={workspace} name={name} image={image} />
      </Collapsible>

      <Collapsible id="export-save" order={boxes} title="Save to Library" desktopTitle={false} className="flex flex-col gap-ds-xs rounded-lg border border-[var(--sp-soft)] bg-[var(--sp-line)] p-ds-md" bodyClassName="flex flex-col gap-ds-xs">
        <label htmlFor="sp-save-name" className="font-label text-label text-[var(--sp-dark)] max-xl:sr-only">
          Save to Library
        </label>
        <div className="flex gap-ds-sm">
          <input id="sp-save-name" value={saveName} onChange={(e) => setSaveName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} placeholder="Name this shader" className="ds-input min-w-0 flex-1 rounded-lg border-[var(--sp-paper)] bg-white text-[var(--sp-dark)]" />
          <button type="button" onClick={save} className={PRIMARY + " h-auto"}>
            {saved ? <Check className="h-4 w-4" /> : <BookmarkPlus className="h-4 w-4" />}
            {saved ? "Saved" : "Save"}
          </button>
        </div>
        <p className="font-caption text-caption text-[var(--sp-dark)]">Keeps colors, controls, motion, aspect ratio and any uploaded image, in this browser.</p>
      </Collapsible>
    </section>
  );
}
