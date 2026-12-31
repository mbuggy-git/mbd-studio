import { useEffect, type ReactNode } from "react";
import { Link, useNavigate, useNavigationType } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import { Navigation } from "../components/Navigation";
import { PRODUCTS, type Slug } from "./products";
import "@fontsource-variable/dm-sans/opsz.css";
import "../../styles/brand-palette-remix.css";
import "../../styles/shop.css";

const FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,300..700&family=JetBrains+Mono:wght@400;700&family=Space+Grotesk:wght@500..700&display=swap";

export function usePageFonts() {
  useEffect(() => {
    if (document.querySelector(`link[href="${FONTS_HREF}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = FONTS_HREF;
    document.head.appendChild(link);
  }, []);
}

/** Open pages at the top, but let the browser's Back button keep its place. */
export function useStartAtTop() {
  const type = useNavigationType();
  useEffect(() => { if (type !== "POP") window.scrollTo(0, 0); }, []);
}

/** `flat` drops the background glow, for checkout: Stripe's form sits on one flat color. */
export function Shell({ children, flat = false }: { children: ReactNode; flat?: boolean }) {
  usePageFonts();
  useStartAtTop();
  return (
    <div className="bpr gs">
      {!flat && <div className="bpr-glow" />}
      <div className="bpr-nav">
        <Navigation variant="gradient" currentPage="get-the-goods" showLogo />
      </div>
      <div className="bpr-page">
        <main className="gs-main">{children}</main>
        <footer className="bpr-footer">
          <div className="bpr-footer-inner">
            <p>© 2026 MBD Studio. All rights reserved.</p>
            <ul>
              <li><a href="https://www.iammbd.com" target="_blank" rel="noopener noreferrer">Portfolio</a></li>
              <li><Link to="/vidpod">VidPod Studio</Link></li>
              <li><a href="https://youtube.com/@MakeDailyBread" target="_blank" rel="noopener noreferrer">YouTube</a></li>
            </ul>
          </div>
        </footer>
      </div>
    </div>
  );
}

/** Opens our checkout page, where Stripe's form is embedded. */
export function BuyButton({ slug, children, inline }: { slug: Slug; children: ReactNode; inline?: boolean }) {
  const navigate = useNavigate();
  return (
    <button type="button" className={`bpr-buy-btn ${inline ? "gs-btn-inline" : ""}`} onClick={() => navigate(`/checkout?product=${slug}`)}>
      {children} <ArrowRight />
    </button>
  );
}

export function BookHero({ slug, eyebrow, title, tagline, copy, cta, pages }: {
  slug: Slug; eyebrow: string; title: ReactNode; tagline: string; copy: string; cta: string;
  pages: { src: string; alt: string }[];
}) {
  return (
    <section className="gs-hero">
      <p className="bpr-mono bpr-eyebrow">{eyebrow}</p>
      <h1 className="bpr-display gs-hero-title">{title}</h1>
      <p className="bpr-display gs-tagline">{tagline}</p>
      <p className="gs-hero-copy">{copy}</p>
      <BuyButton slug={slug} inline>{cta} — ${PRODUCTS[slug].price}</BuyButton>
      <div className="gs-fan">
        {pages.map((p, i) => <img key={p.src} src={p.src} alt={p.alt} className={`gs-fan-${i + 1}`} />)}
      </div>
    </section>
  );
}

export function BuyBox({ slug, label, stats, checks, cta }: {
  slug: Slug; label: string; stats: [string, string][]; checks: string[]; cta: string;
}) {
  const p = PRODUCTS[slug];
  return (
    <aside className="gs-rail">
      <div className="bpr-buy">
        <img src={p.wide} alt={p.wideAlt} className="gs-buy-img" />
        <p className="bpr-mono gs-buy-label">{label}</p>
        <div className="bpr-price-row">
          <span className="bpr-display bpr-price">${p.price}</span>
          <span>USD</span>
        </div>
        <dl className="gs-stats">
          {stats.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
        <ul className="bpr-includes">
          {checks.map((c) => <li key={c}><Check /><span>{c}</span></li>)}
        </ul>
        <BuyButton slug={slug}>{cta}</BuyButton>
        <p className="bpr-owned">Your download link is sent by email.</p>
      </div>
    </aside>
  );
}

export function TwoCards({ cards }: { cards: { title: string; copy: string; steps: string[]; arrows?: boolean }[] }) {
  return (
    <div className="gs-two">
      {cards.map((c, i) => (
        <div key={c.title} className={`gs-way ${i ? "gs-way-bright" : ""}`}>
          <h3 className="bpr-display">{c.title}</h3>
          <p>{c.copy}</p>
          <ul>
            {c.steps.map((s, n) => <li key={n}>{s}{c.arrows && n < c.steps.length - 1 && <ArrowRight aria-hidden="true" />}</li>)}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function Chapters({ title, items, cols }: { title: string; items: { title: string; page: number; note: string }[]; cols: 3 | 4 }) {
  return (
    <section className="gs-block" id="inside">
      <h2 className="bpr-display gs-h2">{title}</h2>
      <ol className={`gs-chapters gs-cols-${cols}`}>
        {items.map((c, i) => (
          <li key={c.title}>
            <div><span className="bpr-display">{String(i + 1).padStart(2, "0")}</span><span>p. {c.page}</span></div>
            <h3 className="bpr-display">{c.title}</h3>
            <p>{c.note}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Quote({ children, source }: { children: ReactNode; source: string }) {
  return (
    <section className="gs-quote">
      <p className="bpr-display">{children}</p>
      <p className="bpr-mono">{source}</p>
    </section>
  );
}

export function PageStrip({ title, copy, pages, cols }: { title: string; copy: string; pages: { src: string; label: string }[]; cols: 4 | 6 }) {
  return (
    <section className="gs-block">
      <h2 className="bpr-display gs-h2">{title}</h2>
      <p className="gs-lede">{copy}</p>
      <div className={`gs-strip gs-strip-${cols}`}>
        {pages.map((p) => (
          <figure key={p.label}>
            <img src={p.src} alt={`${p.label} page`} loading="lazy" />
            <figcaption>{p.label}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

export function Closing({ slug, children, cta }: { slug: Slug; children: ReactNode; cta: string }) {
  return (
    <section className="gs-closing">
      <p className="bpr-display">{children}</p>
      <BuyButton slug={slug} inline>{cta} — ${PRODUCTS[slug].price}</BuyButton>
    </section>
  );
}
