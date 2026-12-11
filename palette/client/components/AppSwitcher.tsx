import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import { checkAccess, getTrial } from "../lib/access";

export type AppView = "brand" | "remix" | "type" | "vocabulary";

type Props = {
  current: AppView;
  className?: string;
  /** Smaller pills, for headers where all three have to fit on one line. */
  compact?: boolean;
};

const pillBase =
  "whitespace-nowrap rounded-full border border-border bg-[color-mix(in_srgb,var(--primary)_4%,var(--background))] font-body font-medium text-[color-mix(in_srgb,var(--primary)_28%,var(--foreground))] hover:border-foreground";

/**
 * A pill to a paid app. It always opens the app, which handles the gate: buyers
 * go in, first-timers start the free trial, and an ended trial shows the pitch.
 * The lock marks apps this browser can't open right now (no purchase, no
 * running trial); it stays hidden until the check returns so buyers never see it flash.
 */
function PaidLink({ to, className, children }: { to: string; className: string; children: string }) {
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    let live = true;
    checkAccess().then((paid) => live && setLocked(!paid && getTrial().state !== "active"));
    return () => {
      live = false;
    };
  }, []);
  return (
    <Link to={to} className={`${className} inline-flex items-center gap-1.5`}>
      {children}
      {locked && <Lock aria-label="Paid app, free trial available" className="h-[0.85em] w-[0.85em] opacity-70" strokeWidth={2.25} />}
    </Link>
  );
}

/** Top menu on every tool: pills to the other tools. The app you're already in isn't listed. */
export function AppSwitcher({ current, className = "mb-ds-xl flex flex-wrap items-center justify-end gap-ds-sm", compact = false }: Props) {
  const link = `${pillBase} ${compact ? "px-3.5 py-1.5 text-[14px]" : "px-5 py-2 text-[16px]"}`;
  // Brand Palette is monochromatic, so its pills drop the per-tool text colors.
  const tint = (color: string) => (current === "brand" ? "" : ` ${color}`);
  return (
    <nav aria-label="Switch tool" className={className}>
      {current !== "brand" && (
        <PaidLink to="/brand" className={link}>Brand Palette</PaidLink>
      )}
      {current !== "remix" && (
        // Text in the slate of "Remix" in the Creative Remix title (the accent token); ! beats the pill's default text colour.
        <PaidLink to="/remix" className={`${link}${tint("text-accent!")}`}>Creative Remix</PaidLink>
      )}
      {current !== "type" && (
        // Free, like Art Direction Palette. Text in the purple of the Type Palette page.
        <Link to="/type" className={`${link}${tint("text-[#954b9d]!")}`}>
          Type Palette
        </Link>
      )}
      {/* Text in the navy of the Art Direction Palette title (that page's primary, #06405e). */}
      {current !== "vocabulary" && (
        <Link to="/" className={`${link}${tint("text-[#06405e]!")}`}>
          Art Direction Palette
        </Link>
      )}
    </nav>
  );
}
