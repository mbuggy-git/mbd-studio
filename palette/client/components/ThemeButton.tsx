import { useEffect, useRef } from "react";
import { Sparkles } from "lucide-react";
import { applyTheme, generateTheme, THEMES } from "../lib/theme";
import type { AppView } from "./AppSwitcher";

/**
 * A round button in the app's dark tone: each press recolors the app with a
 * freshly generated theme. Nothing is remembered, so a refresh brings back the
 * original colors, and leaving the app drops the theme too.
 */
export function ThemeButton({ app }: { app: AppView }) {
  const spec = THEMES[app];
  const hue = useRef<number | undefined>(undefined);
  useEffect(() => () => applyTheme(spec, null), [spec]);

  const next = () => {
    const theme = generateTheme(spec, hue.current);
    hue.current = theme.hue;
    applyTheme(spec, theme);
  };

  return (
    <button
      type="button"
      onClick={next}
      aria-label="Generate a new theme color"
      title="New theme color (refresh for the original)"
      style={{ backgroundColor: spec.button.fill, color: spec.button.icon }}
      className="group flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full transition-[background-color,transform] duration-300 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
    >
      <Sparkles className="h-[18px] w-[18px] transition-transform duration-300 group-active:-rotate-12" strokeWidth={2} />
    </button>
  );
}
