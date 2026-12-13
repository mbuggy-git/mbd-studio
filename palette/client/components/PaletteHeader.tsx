import type { ReactNode } from "react";
import { AppSwitcher, type AppView } from "./AppSwitcher";

type Props = {
  current: AppView;
  /** Line above the title, ending in "Brought to you by MBD.studio". */
  eyebrow: ReactNode;
  /** The two-word title; wrap the second word in <em>. */
  title: ReactNode;
  tagline: string;
  intro: ReactNode;
  /** The page's own action buttons, in rows. */
  children: ReactNode;
  /** Page colors: the header rule, then the eyebrow, title, tagline and intro text. */
  colors: { rule: string; eyebrow: string; title: string; tagline: string; intro: string };
};

/**
 * The header every palette app shares: the app menu, eyebrow and title on the
 * left, and tagline, intro and actions on the right, starting at the top. The title's
 * box is trimmed to its capitals and baseline, so the right column's bottom
 * row of buttons lines up with the bottom of the title.
 */
export function PaletteHeader({ current, eyebrow, title, tagline, intro, children, colors }: Props) {
  return (
    <header className={`grid grid-cols-1 gap-ds-xl border-b pb-ds-2xl lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] ${colors.rule}`}>
      {/* The menu sits at the top of the left column, so the right column can start at the top of the page. */}
      <div className="flex flex-col justify-between gap-ds-xl">
        <AppSwitcher current={current} />
        <div className="flex flex-col gap-ds-lg">
          <p className={`font-caption text-caption font-medium uppercase tracking-[0.24em] ${colors.eyebrow}`}>
            {eyebrow} · Brought to you by{" "}
            <a href="https://mbd.studio" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-white">
              MBD.studio
            </a>
          </p>
          <h1 className={`font-display text-[64px] font-semibold leading-[0.9] tracking-[-0.02em] [text-box:trim-both_cap_alphabetic] not-supports-[text-box:trim-both_cap_alphabetic]:-my-[0.096em] xl:text-[112px] [&_em]:not-italic ${colors.title}`}>
            {title}
          </h1>
        </div>
      </div>
      <div className="flex flex-col justify-end gap-ds-lg">
        <p className={`font-display text-[28px] font-semibold leading-[1.1] tracking-[-0.015em] text-balance ${colors.tagline}`}>{tagline}</p>
        <p className={`max-w-[60ch] text-body ${colors.intro}`}>{intro}</p>
        {children}
      </div>
    </header>
  );
}
