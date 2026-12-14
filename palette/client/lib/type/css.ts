import { previewStyle, resolveFont } from "../brand/fonts";
import { BODY_PREVIEW_SIZE, darkColors, displaySpacingEm, leadingOf, OPTION_LABELS, paragraphOf, type TypeOption } from "./state";

const num = (n: number) => String(Math.round(n * 1000) / 1000);
// Google Fonts rejects a single weight a family lacks but accepts a list with one it has,
// so 400 always rides along.
const family = (name: string, weights: number[]) => `family=${name.replace(/ /g, "+")}:wght@${[...new Set([400, ...weights])].sort((x, y) => x - y).join(";")}`;

/**
 * One option as CSS a developer can paste: the Google Fonts import, the palette
 * as custom properties (light, plus dark for dark-mode visitors), and h1 and p
 * rules carrying the faces, sizes, leading, kerning and paragraph spacing.
 */
export function optionCss(o: TypeOption, index: number): string {
  const d = resolveFont(o.display, [], "display");
  const b = resolveFont(o.body, [], "body");
  const ds = previewStyle(o.display, d);
  const bs = previewStyle(o.body, b);
  const dw = Number(ds.fontWeight);
  const bw = Number(bs.fontWeight);
  const p = o.palette.map((s) => s.hex.toUpperCase());
  const dark = darkColors(o).map((h) => h.toUpperCase());
  const fonts = d.name === b.name ? [family(d.name, [dw, bw])] : [family(d.name, [dw]), family(b.name, [bw])];
  const kern = displaySpacingEm(o, ds.letterSpacing as string | undefined);
  const stretch = (s: typeof ds) => (s.fontStretch ? `\n  font-stretch: ${s.fontStretch};` : "");

  return `/* Type Palette · Option ${OPTION_LABELS[index]}: ${d.name} + ${b.name} */
@import url("https://fonts.googleapis.com/css2?${fonts.join("&")}&display=swap");

:root {
  --color-primary: ${p[0]};
  --color-secondary: ${p[1]};
  --color-accent: ${p[2]};
  --color-background: ${p[3]};
  --color-text: ${p[4]};
}

@media (prefers-color-scheme: dark) {
  :root {
    --color-primary: ${dark[0]};
    --color-secondary: ${dark[1]};
    --color-accent: ${dark[2]};
    --color-background: ${p[4]};
    --color-text: ${p[3]};
  }
}

body {
  background: var(--color-background);
}

h1 {
  font-family: ${d.stack};
  font-weight: ${dw};
  font-size: ${o.displaySize}px;
  line-height: ${num(leadingOf(o, "display"))};
  letter-spacing: ${num(kern)}em;${stretch(ds)}
  margin: 0 0 ${paragraphOf(o, "display")}px;
  color: var(--color-primary);
}

p {
  font-family: ${b.stack};
  font-weight: ${bw};
  font-size: ${BODY_PREVIEW_SIZE}px;
  line-height: ${num(leadingOf(o, "body"))};${bs.letterSpacing ? `\n  letter-spacing: ${bs.letterSpacing};` : ""}${stretch(bs)}
  margin: 0 0 ${paragraphOf(o, "body")}px;
  color: var(--color-text);
}
`;
}
