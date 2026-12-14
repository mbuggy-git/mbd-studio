/**
 * One accent per app, for its main action buttons (white text). Add it next to
 * ds-button-primary: it recolors the button without touching the page's other
 * --primary tints. Keep these as whole class names so Tailwind picks them up.
 */
export const ACCENT = {
  brand: "[--primary:#A0B646]",
  remix: "[--primary:#A868BF]",
  art: "[--primary:#36B4A3]",
  type: "[--primary:#D56B98]",
  shader: "[--primary:var(--sp-accent,#E5A615)]",
} as const;
