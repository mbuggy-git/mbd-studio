import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@14.21.0?target=deno";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// Opens a checkout embedded in mbd.studio/checkout. mbd-create-checkout does the
// same on Stripe's own page, which /checkout falls back to if the form can't load.

// Only send buyers back to our own site (or a Vercel test link / local dev).
const ALLOWED_ORIGIN =
  /^(https:\/\/(www\.)?mbd\.studio|https:\/\/mbd-studio-[a-z0-9-]+\.vercel\.app|http:\/\/localhost:\d+)$/;

// Product slug → env var name that holds the Stripe price ID.
// Adding a product: add a slug here and set the matching env var in Supabase.
const PRICE_ENV_BY_SLUG: Record<string, string> = {
  "ai-workflows": "MBD_STRIPE_PRICE_ID",
  "figma-to-claude": "MBD_STRIPE_PRICE_ID_CLAUDE",
  "kit": "MBD_STRIPE_PRICE_ID_KIT",
};

// Used when the request names no product we sell.
const DEFAULT_SLUG = "ai-workflows";

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const stripeSecretKey = Deno.env.get("MBD_STRIPE_SECRET_KEY");
    if (!stripeSecretKey) {
      throw new Error("Missing required environment variables");
    }

    // Pick the product the caller asked for, falling back to ai-workflows
    // if the body is missing, malformed, or names an unknown slug.
    let slug = DEFAULT_SLUG;
    try {
      const body = await req.json();
      if (typeof body?.slug === "string" && PRICE_ENV_BY_SLUG[body.slug]) {
        slug = body.slug;
      }
    } catch {
      // No JSON body — that's fine, use the default.
    }

    const priceEnvName = PRICE_ENV_BY_SLUG[slug];
    const priceId = Deno.env.get(priceEnvName);
    if (!priceId) {
      throw new Error(
        `No Stripe price configured for product "${slug}" (expected env var ${priceEnvName})`
      );
    }

    const stripe = new Stripe(stripeSecretKey, {
      // ui_mode "embedded_page" needs 2026-03-25.dahlia or later.
      apiVersion: "2026-03-25.dahlia" as any,
      httpClient: Stripe.createFetchHttpClient(),
    });

    const requestOrigin = req.headers.get("origin") ?? "";
    const origin = ALLOWED_ORIGIN.test(requestOrigin) ? requestOrigin : "https://mbd.studio";

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      ui_mode: "embedded_page",
      // The account is registered as merchants.2go, so name the shop here. Managed
      // Payments ignores button_color and border_style: Link's green button stays.
      branding_settings: {
        display_name: "MBD Studio",
        // Black on purpose: shop.css screen-blends the form onto the page, which
        // makes black see-through so the page's glow continues behind it.
        background_color: "#000000",
        font_family: "inter",
      },
      // Stripe is the merchant of record: it adds, files and pays sales tax and
      // VAT. It also picks the payment methods, so payment_method_types and
      // automatic_tax aren't allowed here. Every product needs an eligible tax
      // category in the Stripe Dashboard.
      managed_payments: { enabled: true },
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      return_url: `${origin}/thank-you?session_id={CHECKOUT_SESSION_ID}&product=${slug}`,
      consent_collection: {
        promotions: "auto",
      },
      metadata: {
        product_slug: slug,
      },
    } as any);

    return new Response(
      JSON.stringify({ clientSecret: session.client_secret }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("Error creating checkout session:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});