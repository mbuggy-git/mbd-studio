/**
 * One accent per app, for its main action buttons (white text). Add it next to
 * ds-button-primary: it recolors the button without touching the page's other
 * --primary tints. Keep these as whole class names so Tailwind picks them up.
 */
export const ACCENT = {
  brand: "[--primary:var(--bp-accent,#A0B646)]",
  remix: "[--primary:var(--rp-accent,#A868BF)]",
  art: "[--primary:var(--ap-accent,#36B4A3)]",
  type: "[--primary:var(--tp-accent,#D56B98)]",
  shader: "[--primary:var(--sp-accent,#E5A615)]",
} as const;
