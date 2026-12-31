import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Shell } from "../shop/shared";
import { PRODUCTS, type Slug } from "../shop/products";

const order: Slug[] = ["ai-workflows", "figma-to-claude", "kit"];

export function GetTheGoodsPage() {
  const book = PRODUCTS["ai-workflows"];
  return (
    <Shell>
      <section className="gs-shop-hero">
        <div>
          <p className="bpr-mono bpr-eyebrow">The MBD Studio shop</p>
          <h1 className="bpr-display gs-shop-title">
            <span className="bpr-violet">Get</span> the <span className="bpr-pink">Goods</span>
          </h1>
          <p className="gs-hero-copy">Digital products to help you design smarter and faster.</p>
        </div>
        <nav className="gs-shelf" aria-label="Products">
          <p className="bpr-mono">On the shelf</p>
          <ul>
            {order.map((s) => (
              <li key={s}>
                <Link to={PRODUCTS[s].path}><span>{PRODUCTS[s].name}</span><b>${PRODUCTS[s].price}</b></Link>
              </li>
            ))}
            <li><a href="/palette"><span>Art Palette</span><b>Free</b></a></li>
          </ul>
        </nav>
      </section>

      <section className="gs-feature">
        <Link to={book.path} className="gs-feature-img"><img src={book.wide} alt={book.wideAlt} /></Link>
        <div>
          <p className="bpr-mono gs-kicker">Second Edition · PDF ebook</p>
          <h2 className="bpr-display gs-h2">{book.name}</h2>
          <p className="gs-sub">{book.subtitle}</p>
          <p className="gs-lede">A handbook to help you get more creative control over your AI workflows.</p>
          <ul className="bpr-stats">
            <li><b>65</b><span>pages</span></li>
            <li><b>6</b><span>cheat sheets</span></li>
            <li><b>9</b><span>AI models compared</span></li>
          </ul>
          <div className="gs-price-line">
            <span className="bpr-display">${book.price}</span>
            <Link to={book.path} className="gs-pink-btn">See the handbook <ArrowRight /></Link>
          </div>
        </div>
      </section>

      <section className="gs-block gs-goods">
        <h2 className="bpr-display gs-h2">More goods</h2>
        <div className="gs-two">
          {(["figma-to-claude", "kit"] as const).map((s) => {
            const p = PRODUCTS[s];
            return (
              <Link to={p.path} className="gs-good" key={s}>
                <img src={p.wide} alt={p.wideAlt} loading="lazy" />
                <div>
                  <p className="bpr-mono gs-kicker">{s === "kit" ? "Two apps, one payment" : "PDF ebook"}</p>
                  <h3 className="bpr-display">{p.name}</h3>
                  <p className="gs-sub">{p.subtitle}</p>
                  <p className="gs-good-copy">{s === "kit" ? p.description.replace("Two apps, one payment. ", "") : p.description}</p>
                  <div className="gs-price-line">
                    <span className="bpr-display">${p.price}</span>
                    <span className="gs-ghost">{s === "kit" ? "See the apps" : "See the guide"} <ArrowUpRight /></span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
        <div className="bpr-free gs-free">
          <div>
            <p className="bpr-mono"><i aria-hidden="true" />Free</p>
            <h3 className="bpr-display">Art <span>Palette</span></h3>
          </div>
          <p className="gs-free-copy">The visual thesaurus for the words you can see but can't name. Art-directed prompt styles, completely free.</p>
          <a href="/palette" className="bpr-free-btn">Open Art Palette <ArrowRight /></a>
        </div>
      </section>
    </Shell>
  );
}
