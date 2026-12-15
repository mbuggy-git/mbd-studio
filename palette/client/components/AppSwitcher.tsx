import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import { checkAccess, getTrial } from "../lib/access";

export type AppView = "brand" | "remix" | "type" | "vocabulary" | "shader";

/** `dark` fills the pill of the app you are in: each app's own dark ink, which follows its theme. */
type App = { id: AppView; to: string; name: string; color: string; dark: string; tip: string; paid?: boolean };

/** Each pill is set in its destination's page color; hover or focus says what the tool is for. */
const APPS: App[] = [
  { id: "brand", to: "/brand", name: "Brand Palette", color: "#747E59", dark: "var(--bp-ink, #414B32)", tip: "An interactive brand identity playground", paid: true },
  { id: "type", to: "/type", name: "Type Palette", color: "#954b9d", dark: "var(--tp-ink, #3F1A44)", tip: "A typography playground for graphic designers" },
  { id: "vocabulary", to: "/", name: "Art Palette", color: "#4a7587", dark: "var(--ap-ink, #06405E)", tip: "A visual thesaurus for art directors" },
  { id: "remix", to: "/remix", name: "Creative Remix", color: "#614a8a", dark: "var(--rp-ink, #2A1D38)", tip: "The mixing lab", paid: true },
  { id: "shader", to: "/shader", name: "Shader Palette", color: "#A16C59", dark: "var(--sp-dark, #522E21)", tip: "A shader playground for visual designers" },
];

/**
 * The lock marks a paid app this browser can't open right now (no purchase, no
 * running trial). It stays hidden until the check returns so buyers never see it flash.
 * The link always opens the app, which handles the gate.
 */
function useLocked(paid?: boolean) {
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    if (!paid) return;
    let live = true;
    checkAccess().then((ok) => live && setLocked(!ok && getTrial().state !== "active"));
    return () => {
      live = false;
    };
  }, [paid]);
  return locked;
}

function AppPill({ app, current }: { app: App; current?: boolean }) {
  const locked = useLocked(app.paid);
  const tip = `nav-tip-${app.id}`;
  return (
    // Below xl the tooltip hangs from the whole nav, so a pill near the right edge can't push it off screen.
    <div className="group xl:relative">
      <Link
        to={app.to}
        aria-describedby={tip}
        aria-current={current ? "page" : undefined}
        style={current ? { color: "#fff", backgroundColor: app.dark, borderColor: app.dark } : { color: app.color, ["--pill" as string]: app.color }}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-white/60 bg-white px-4 py-2.5 font-label text-[14px] leading-none sm:px-6 sm:py-3 sm:text-[16px] lg:max-xl:px-5 transition-colors hover:border-[var(--pill)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        {app.name}
        {locked && <Lock aria-label="Paid app, free trial available" className="h-[0.85em] w-[0.85em] opacity-70" strokeWidth={2.25} />}
      </Link>
      <span
        id={tip}
        role="tooltip"
        style={{ color: app.color }}
        className="pointer-events-none invisible absolute left-0 top-full z-30 mt-ds-sm w-max max-w-[280px] rounded-md bg-white px-ds-sm py-ds-xs font-caption text-caption uppercase tracking-[0.16em] opacity-0 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.35)] transition-opacity duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"
      >
        {app.tip}
      </span>
    </div>
  );
}

/** Menu at the top left of every tool: a pill per tool, the one you're in filled with its dark color. */
export function AppSwitcher({ current, start }: { current: AppView; start?: ReactNode }) {
  return (
    <nav aria-label="Switch tool" className="relative flex flex-wrap items-center gap-ds-sm">
      {start}
      {APPS.map((a) => (
        <AppPill key={a.id} app={a} current={a.id === current} />
      ))}
    </nav>
  );
}
