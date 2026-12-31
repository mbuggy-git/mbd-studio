// One place for every product fact the pages show.
import handbookCover from "../../assets/shop/handbook-cover.jpg";
import claudeCover from "../../assets/shop/claude-cover-page.jpg";
import handbookSpread from "../../assets/shop/new-ai-workflows-spread.webp";
import claudeSpread from "../../assets/shop/claude-and-me-spread.jpg";
import appsBrand from "../../assets/apps-brand.jpg";

export type Slug = "ai-workflows" | "figma-to-claude" | "kit";

export const PRODUCTS = {
  "ai-workflows": {
    name: "New AI Workflows",
    subtitle: "A Creative Handbook for Designers",
    price: 15,
    path: "/get-the-goods/ai-workflows",
    cover: handbookCover,
    wide: handbookSpread,
    wideAlt: "New AI Workflows cover beside an open AI Tool Guide spread",
    description:
      "A handbook to help you get more creative control over your AI workflows. 65 pages, 6 cheat sheets, plus example prompts.",
  },
  "figma-to-claude": {
    name: "Claude & Me",
    subtitle: "How to Switch From Figma Make to Claude Code",
    price: 15,
    path: "/get-the-goods/figma-to-claude",
    cover: claudeCover,
    wide: claudeSpread,
    wideAlt: "Claude & Me open to the glossary and dev server cheat sheets",
    description:
      "Learn how to switch from Figma Make to Claude Code and never look back. See how Claude.ai and Claude Code can become your strategist and builder while you stay focused on what you do best: design.",
  },
  kit: {
    name: "Brand Palette + Creative Remix",
    subtitle: "Visual Prompt Builders for Designers",
    price: 10,
    path: "/get-the-goods/brand-palette-remix",
    cover: appsBrand,
    wide: appsBrand,
    wideAlt: "Brand Palette app showing a brand board",
    description:
      "Two apps, one payment. Turn a business idea into prompt-ready brand briefs, then combine style, influence and mood into a fresh creative direction.",
  },
} as const;

export function slugFrom(value: string | null): Slug | null {
  return value && Object.hasOwn(PRODUCTS, value) ? (value as Slug) : null;
}
