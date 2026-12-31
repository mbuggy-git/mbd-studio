import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Shell } from "../shop/shared";
import { PRODUCTS, slugFrom, type Slug } from "../shop/products";
import { projectId, publicAnonKey } from "../utils/supabase/info";

const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || `https://${projectId}.supabase.co`;
const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY || publicAnonKey;

// Stripe's publishable key is public: it ships in every page that shows a Stripe form.
const STRIPE_PUBLISHABLE_KEY =
  "pk_live_qJO1p9rVD5Fi8sm0CuVufn8E";
const STRIPE_JS = "https://js.stripe.com/endive/stripe.js";

type EmbeddedCheckout = { mount: (el: HTMLElement) => void; destroy: () => void };
type StripeJs = {
  createEmbeddedCheckoutPage: (o: { fetchClientSecret: () => Promise<string> }) => Promise<EmbeddedCheckout>;
};
declare global {
  interface Window { Stripe?: (key: string) => StripeJs }
}

let stripeJs: Promise<StripeJs> | null = null;
function loadStripe() {
  stripeJs ??= new Promise<StripeJs>((resolve, reject) => {
    const ready = () => window.Stripe ? resolve(window.Stripe(STRIPE_PUBLISHABLE_KEY)) : reject(new Error("Stripe.js missing"));
    if (window.Stripe) return ready();
    const script = document.createElement("script");
    script.src = STRIPE_JS;
    script.onload = ready;
    script.onerror = () => { script.remove(); reject(new Error("Stripe.js didn't load")); };
    document.head.appendChild(script);
  }).catch((err) => { stripeJs = null; throw err; });
  return stripeJs;
}

async function callFunction(name: string, slug: Slug) {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      apikey: SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({ slug }),
  });
  if (!res.ok) throw new Error(`${name} failed (${res.status})`);
  return res.json();
}

function StripeForm({ slug }: { slug: Slug }) {
  const frame = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    let gone = false;
    let checkout: EmbeddedCheckout | undefined;
    (async () => {
      try {
        const [stripe, { clientSecret }] = await Promise.all([
          loadStripe(),
          callFunction("mbd-checkout-session", slug),
        ]);
        if (!clientSecret) throw new Error("No client secret returned");
        if (gone) return;
        const made = await stripe.createEmbeddedCheckoutPage({ fetchClientSecret: async () => clientSecret });
        if (gone || !frame.current) return made.destroy();
        checkout = made;
        made.mount(frame.current);
        setState("ready");
      } catch (err) {
        console.error("Checkout error:", err);
        if (!gone) setState("failed");
      }
    })();
    return () => { gone = true; checkout?.destroy(); };
  }, [slug]);

  // If the form can't load here (an ad blocker, say), Stripe's own page still works.
  async function openHostedPage() {
    setRedirecting(true);
    try {
      const { url } = await callFunction("mbd-create-checkout", slug);
      if (!url) throw new Error("No checkout URL returned");
      window.location.href = url;
    } catch (err) {
      console.error("Checkout error:", err);
      setRedirecting(false);
    }
  }

  return (
    <>
      {state === "loading" && <p className="gs-checkout-note" role="status">Opening secure checkout…</p>}
      {state === "failed" && (
        <div className="gs-checkout-note" role="alert">
          <p>The payment form didn't load here. You can still pay on Stripe's secure page.</p>
          <button type="button" className="gs-pink-btn" onClick={openHostedPage} disabled={redirecting}>
            {redirecting ? "Opening…" : "Continue to Stripe"}
          </button>
        </div>
      )}
      <div ref={frame} className="gs-checkout-frame" />
    </>
  );
}

export function CheckoutPage() {
  const [params] = useSearchParams();
  const slug = slugFrom(params.get("product"));
  if (!slug) return <Navigate to="/get-the-goods" replace />;
  const product = PRODUCTS[slug];
  return (
    <Shell flat>
      <div className="gs-checkout">
        <h1 className="sr-only">Checkout: {product.name}</h1>
        <Link to={product.path} className="gs-back"><ArrowLeft /> <span>Back to {product.name}</span></Link>
        <StripeForm key={slug} slug={slug} />
      </div>
    </Shell>
  );
}
