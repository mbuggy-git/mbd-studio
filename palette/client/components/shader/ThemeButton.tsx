import { useEffect, useRef } from "react";
import { Sparkles } from "lucide-react";
import { applyTheme, generateTheme } from "../../lib/shader/theme";

/**
 * A round button in the theme's dark tone: each press recolors the app with a
 * freshly generated theme. Nothing is remembered, so a refresh brings back the
 * original terracotta. Leaving Shader Palette drops the theme too.
 */
export function ThemeButton() {
  const hue = useRef<number | undefined>(undefined);
  useEffect(() => () => applyTheme(null), []);

  const next = () => {
    const theme = generateTheme(hue.current);
    hue.current = theme.hue;
    applyTheme(theme);
  };

  return (
    <button
      type="button"
      onClick={next}
      aria-label="Generate a new theme color"
      title="New theme color (refresh for the original)"
      className="group flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full bg-[var(--sp-dark)] text-[var(--sp-paper)] transition-[background-color,transform] duration-300 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
    >
      <Sparkles className="h-[18px] w-[18px] transition-transform duration-300 group-active:-rotate-12" strokeWidth={2} />
    </button>
  );
}
