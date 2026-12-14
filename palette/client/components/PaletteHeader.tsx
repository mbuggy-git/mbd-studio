import { useLayoutEffect, useRef, type ReactNode } from "react";
import { AppSwitcher, type AppView } from "./AppSwitcher";
import { ThemeButton } from "./ThemeButton";

type Props = {
  current: AppView;
  /** Line above the title; "Brought to you by MBD.studio" follows on its own line. */
  eyebrow: ReactNode;
  /** The two-word title; wrap the second word in <em> (it moves to its own line when that fits better). */
  title: ReactNode;
  tagline: string;
  intro: ReactNode;
  /** The page's own action buttons, in rows. */
  children: ReactNode;
  /** Page colors: the header rule, then the eyebrow, title, tagline and intro text. */
  colors: { rule: string; eyebrow: string; title: string; tagline: string; intro: string };
  /** Optional control shown just before the app menu pills. */
};

/**
 * In the two-column layout (lg and up), sizes the title to fill its column and
 * end level with the right column (tagline, intro and buttons), never wider than
 * its column. It stays on one line, centered against the right column, and
 * stacks its second word underneath only when that lets it be larger. On phones and tablets it keeps its fixed size
 * and wraps naturally.
 */
function useFitTitle() {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const h1 = titleRef.current;
    const col = h1?.parentElement;
    const right = rightRef.current;
    if (!h1 || !col || !right) return;
    const second = h1.querySelector("em");
    const wide = window.matchMedia("(min-width: 1024px)");
    const stack = (on: boolean) => {
      if (second) second.style.display = on ? "block" : "";
    };
    // The largest size for one arrangement: fits the column's width, and the
    // left column ends no lower than the right one.
    const sizeFor = (stacked: boolean, colW: number, room: number) => {
      stack(stacked);
      h1.style.whiteSpace = "nowrap";
      h1.style.width = "max-content";
      h1.style.fontSize = "100px";
      const box = h1.getBoundingClientRect();
      // 2px spare so subpixel rounding never adds a line.
      return Math.min(((colW - 2) / box.width) * 100, (room / box.height) * 100);
    };
    const fit = () => {
      const outer = col.parentElement;
      if (!wide.matches) {
        stack(false);
        h1.style.fontSize = "";
        if (outer) outer.style.justifyContent = "";
        return;
      }
      const colBox = col.getBoundingClientRect();
      const kids = Array.from(right.children);
      const rightH = kids.length ? kids[kids.length - 1].getBoundingClientRect().bottom - kids[0].getBoundingClientRect().top : 0;
      h1.style.fontSize = "100px";
      const above = h1.getBoundingClientRect().top - colBox.top;
      const room = rightH - above;
      const oneLine = sizeFor(false, colBox.width, room);
      const stacked = sizeFor(true, colBox.width, room);
      h1.style.whiteSpace = "";
      h1.style.width = "";
      const useStack = stacked > oneLine;
      stack(useStack);
      h1.style.fontSize = `${Math.floor(Math.max(64, useStack ? stacked : oneLine))}px`;
      // A one-line title is shorter than the right column: center it beside it.
      if (outer) outer.style.justifyContent = useStack ? "" : "center";
    };
    fit();
    // Re-fit when either column resizes, when the title's own box changes (a font
    // swapped in), and whenever a web font finishes loading.
    const ro = new ResizeObserver(() => fit());
    ro.observe(col);
    ro.observe(right);
    ro.observe(h1);
    wide.addEventListener("change", fit);
    document.fonts?.ready.then(fit);
    document.fonts?.addEventListener("loadingdone", fit);
    return () => {
      ro.disconnect();
      wide.removeEventListener("change", fit);
      document.fonts?.removeEventListener("loadingdone", fit);
    };
  }, []);
  return { titleRef, rightRef };
}

/**
 * The header every palette app shares: the app menu on its own row across the
 * top, then the eyebrow and title on the left, and tagline, intro and actions on
 * the right, both starting at the top so the title sits level with the tagline.
 */
export function PaletteHeader({ current, eyebrow, title, tagline, intro, children, colors }: Props) {
  const { titleRef, rightRef } = useFitTitle();
  return (
    <header className={`grid grid-cols-1 gap-ds-xl border-b pb-ds-2xl lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-x-ds-3xl ${colors.rule}`}>
      {/* The menu spans the full width, so it stays on one row on desktop. */}
      <div className="lg:col-span-2">
        <AppSwitcher current={current} start={<ThemeButton app={current} />} />
      </div>
      <div className="flex flex-col justify-start">
        <div className="flex min-w-0 flex-col gap-ds-lg">
          <p className={`font-caption text-caption font-medium uppercase tracking-[0.24em] ${colors.eyebrow}`}>
            {eyebrow}
            <span className="block whitespace-nowrap">
              Brought to you by{" "}
              <a href="https://mbd.studio" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-white">
                MBD.studio
              </a>
            </span>
          </p>
          <h1 ref={titleRef} className={`font-display text-[64px] font-semibold leading-[0.9] tracking-[-0.02em] [text-box:trim-both_cap_alphabetic] not-supports-[text-box:trim-both_cap_alphabetic]:-my-[0.096em] xl:text-[112px] [&_em]:not-italic ${colors.title}`}>
            {title}
          </h1>
        </div>
      </div>
      <div ref={rightRef} className="flex flex-col justify-start gap-ds-lg self-start">
        <p className={`font-display text-[28px] font-semibold leading-[1.1] tracking-[-0.015em] text-balance ${colors.tagline}`}>{tagline}</p>
        <p className={`max-w-[60ch] text-body ${colors.intro}`}>{intro}</p>
        {children}
      </div>
    </header>
  );
}
