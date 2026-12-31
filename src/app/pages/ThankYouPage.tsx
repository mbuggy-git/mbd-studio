import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, Mail } from "lucide-react";
import handbookCover from "../../assets/shop/handbook-cover.jpg";
import claudeCover from "../../assets/shop/claude-cover-page.jpg";
import appsDuo from "../../assets/shop/apps-duo.webp";
import { BuyButton, Shell } from "../shop/shared";
import { PRODUCTS, slugFrom } from "../shop/products";

export function ThankYouPage() {
  const [params] = useSearchParams();
  const slug = slugFrom(params.get("product")) ?? "ai-workflows";
  const apps = slug === "kit";
  return (
    <Shell>
      <section className="gs-thanks">
        <div>
          <p className="bpr-mono bpr-eyebrow">Order confirmed</p>
          <h1 className="bpr-display gs-hero-title">Thank you. <span className="bpr-pink">Go make something.</span></h1>
          <p className="gs-hero-copy">
            {apps
              ? "Your personal link to the apps is on its way to the address you used at checkout. It doesn't expire, and opening an app once on a device remembers you there."
              : "Your order is on its way to the address you used at checkout. Download links are valid for 7 days, so save your copy."}
          </p>
          <div className="gs-help">
            <Mail />
            <p>
              Didn't get the email? Check your spam folder, or{" "}
              {apps ? <Link to="/kit">have it re-sent</Link> : <><a href="mailto:michelle@mbd.studio">contact us</a> and we'll resend it</>}.
            </p>
          </div>
          <Link to="/get-the-goods" className="gs-ghost">Browse more goods <ArrowRight /></Link>
        </div>
        {apps ? (
          <img className="gs-thanks-apps" src={appsDuo} alt="Brand Palette and Creative Remix" />
        ) : (
          <img className="gs-thanks-cover" src={slug === "figma-to-claude" ? claudeCover : handbookCover} alt={`${PRODUCTS[slug].name} cover`} />
        )}
      </section>

      {/* The one place the apps are pitched to book buyers: right after their purchase. */}
      {!apps && (
        <section className="bpr-buy gs-apps">
          <img className="gs-apps-img" src={appsDuo} alt="Brand Palette and Creative Remix" />
          <div>
            <p className="bpr-mono">Also from MBD Studio</p>
            <h2 className="bpr-display">Brand Palette + Creative Remix</h2>
            <p>
              Two prompting apps for designers. Build a brand from concept to prompt-ready briefs, then combine
              style, influence and mood into concepts you wouldn't have reached on your own. No account, no AI credits.
            </p>
            <div className="gs-price-line">
              <span className="bpr-display">$10</span>
              <BuyButton slug="kit" inline>Get both apps</BuyButton>
              <Link to="/get-the-goods/brand-palette-remix" className="gs-text-link">See them first</Link>
            </div>
          </div>
        </section>
      )}
    </Shell>
  );
}
