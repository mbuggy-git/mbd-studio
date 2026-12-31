import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@14.21.0?target=deno";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { purchaseEmail } from "./email.ts";

// Product slug → delivery details.
// Adding a product: drop a new entry here, add its email copy in email.ts, and
// upload the matching PDF to the mbd-products Storage bucket.
const PRODUCTS: Record<string, {
  pdfPath?: string;
  emailSubject: string;
  // Kit-style products: the buyer also gets a personal, non-expiring access
  // link (https://mbd.studio/kit/<token>) that opens the apps.
  accessLink?: boolean;
}> = {
  "ai-workflows": {
    pdfPath: "MBD-studio-AI-Workflow-Handbook.pdf",
    emailSubject: "Your New AI Workflows handbook is ready",
  },
  "figma-to-claude": {
    pdfPath: "MBD-studio-Claude-and-Me.pdf",
    emailSubject: "Your Claude & Me guide is ready",
  },
  // Brand Palette + Creative Remix (hosted at mbd.studio/palette). No file:
  // the buyer gets a personal, non-expiring access link instead.
  "kit": {
    emailSubject: "Your Brand Palette & Creative Remix link",
    accessLink: true,
  },
};

const SITE_URL = "https://www.mbd.studio";

// 32 random bytes, base64url — unguessable, fits in a URL.
function makeAccessToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const DEFAULT_SLUG = "ai-workflows";

// Product slug → env var holding its Stripe price ID (same map as
// mbd-create-checkout). Used to work out which products are in an order:
// Stripe's checkout page can add a second product to a session (cross-sell),
// so one session can hold more than the product named in its metadata.
const PRICE_ENV_BY_SLUG: Record<string, string> = {
  "ai-workflows": "MBD_STRIPE_PRICE_ID",
  "figma-to-claude": "MBD_STRIPE_PRICE_ID_CLAUDE",
  "kit": "MBD_STRIPE_PRICE_ID_KIT",
};

// Earlier ebook prices ($9.95, until the move to $15). A checkout opened before
// a price change can still be paid at the old price, so keep matching these.
const RETIRED_PRICE_SLUGS: Record<string, string> = {
  "price_1TiVCFCFowx8NW0UnHT0Qcwi": "ai-workflows",
  "price_1TkzHKCFowx8NW0Ue3aaKx65": "figma-to-claude",
};

serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    const stripeSecretKey = Deno.env.get("MBD_STRIPE_SECRET_KEY");
    const webhookSecret = Deno.env.get("MBD_STRIPE_WEBHOOK_SECRET");
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "https://agzfmgsgcfngpzbcfsbh.supabase.co";
    const supabaseServiceKey = Deno.env.get("MBD_SUPABASE_SERVICE_ROLE_KEY");
    const resendApiKey = Deno.env.get("MBD_RESEND_API_KEY");

    if (!stripeSecretKey || !webhookSecret || !supabaseServiceKey || !resendApiKey) {
      throw new Error("Missing required environment variables");
    }

    const stripe = new Stripe(stripeSecretKey, {
      apiVersion: "2024-11-20.acacia",
      httpClient: Stripe.createFetchHttpClient(),
    });

    // Verify the webhook signature
    const signature = req.headers.get("stripe-signature");
    if (!signature) {
      return new Response("Missing stripe-signature header", { status: 400 });
    }

    const body = await req.text();
    let event: Stripe.Event;

    try {
      event = await stripe.webhooks.constructEventAsync(
        body,
        signature,
        webhookSecret
      );
    } catch (err) {
      console.error("Webhook signature verification failed:", err.message);
      return new Response(`Webhook Error: ${err.message}`, { status: 400 });
    }

    // We only care about completed checkout sessions
    if (event.type !== "checkout.session.completed") {
      return new Response(JSON.stringify({ received: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    const session = event.data.object as Stripe.Checkout.Session;

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const customerEmail = session.customer_details?.email || session.customer_email;
    const metadataSlug = session.metadata?.product_slug || DEFAULT_SLUG;
    const currency = session.currency || "usd";
    // Marketing consent collected via consent_collection.promotions on the
    // checkout session. Stripe reports "opt_in" / "opt_out" (or null if the
    // checkout didn't collect it).
    const marketingOptIn = session.consent?.promotions === "opt_in";

    if (!customerEmail) {
      throw new Error("No customer email on session");
    }

    // Work out every product in the order from its line items. Falls back to
    // the metadata slug alone if the line items can't be read or none match.
    const slugByPriceId: Record<string, string> = { ...RETIRED_PRICE_SLUGS };
    for (const [slug, envName] of Object.entries(PRICE_ENV_BY_SLUG)) {
      const priceId = Deno.env.get(envName);
      if (priceId) slugByPriceId[priceId] = slug;
    }

    let items: { slug: string; amountPaid: number }[] = [];
    try {
      const lineItems = await stripe.checkout.sessions.listLineItems(session.id, { limit: 100 });
      for (const li of lineItems.data) {
        const slug = li.price?.id ? slugByPriceId[li.price.id] : undefined;
        if (!slug) {
          console.error("Line item with no known product:", li.price?.id, li.description);
          continue;
        }
        if (items.some((i) => i.slug === slug)) continue;
        items.push({ slug, amountPaid: li.amount_total || 0 });
      }
    } catch (err) {
      console.error("Failed to list line items:", err.message);
    }
    if (items.length === 0) {
      items = [{ slug: metadataSlug, amountPaid: session.amount_total || 0 }];
    }

    // One mbd_purchases row per product. stripe_session_id is unique, so the
    // main product keeps the bare session id (as before) and any extra product
    // gets "<session id>:<slug>".
    const primarySlug = items.some((i) => i.slug === metadataSlug) ? metadataSlug : items[0].slug;
    const rowIdFor = (slug: string) => slug === primarySlug ? session.id : `${session.id}:${slug}`;

    // Idempotency check, per product: a Stripe retry only delivers the
    // products that weren't already processed.
    const { data: existingRows } = await supabase
      .from("mbd_purchases")
      .select("stripe_session_id")
      .in("stripe_session_id", items.map((i) => rowIdFor(i.slug)));
    const alreadyDone = new Set((existingRows || []).map((r) => r.stripe_session_id));

    for (const { slug: productSlug, amountPaid } of items) {
      const rowId = rowIdFor(productSlug);
      if (alreadyDone.has(rowId)) {
        console.log("Already processed:", rowId);
        continue;
      }

      // Resolve product details, falling back to the default if the slug is
      // unknown (defensive — should never happen).
      const product = PRODUCTS[productSlug] || PRODUCTS[DEFAULT_SLUG];

      // Signed download URL valid for 7 days (file products only)
      let downloadUrl: string | null = null;
      if (product.pdfPath) {
        const { data: signedUrlData, error: signedUrlError } = await supabase
          .storage
          .from("mbd-products")
          .createSignedUrl(product.pdfPath, 60 * 60 * 24 * 7); // 7 days in seconds

        if (signedUrlError || !signedUrlData?.signedUrl) {
          throw new Error(`Failed to create signed URL: ${signedUrlError?.message}`);
        }
        downloadUrl = signedUrlData.signedUrl;
      }
      const accessToken = product.accessLink ? makeAccessToken() : null;
      const accessUrl = accessToken ? `${SITE_URL}/kit/${accessToken}` : null;

      // Log the purchase
      const { error: insertError } = await supabase
        .from("mbd_purchases")
        .insert({
          stripe_session_id: rowId,
          customer_email: customerEmail,
          product_slug: productSlug,
          amount_paid: amountPaid,
          currency: currency,
          marketing_opt_in: marketingOptIn,
          access_token: accessToken,
        });

      if (insertError) {
        console.error("Failed to insert purchase:", insertError);
        // Continue anyway — we still want to send the email
      }

      // Send the email via Resend
      const emailHtml = purchaseEmail({
        slug: PRODUCTS[productSlug] ? productSlug : DEFAULT_SLUG,
        url: (accessUrl ?? downloadUrl)!,
        site: SITE_URL,
      });

      const emailResponse = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "MBD Studio <hello@mbd.studio>",
          // hello@ has no inbox (replies bounce) — send replies to Michelle.
          reply_to: "michelle@mbd.studio",
          to: customerEmail,
          subject: product.emailSubject,
          html: emailHtml,
        }),
      });

      if (!emailResponse.ok) {
        const errorText = await emailResponse.text();
        console.error("Failed to send email:", errorText);
        // Don't throw — purchase is logged, buyer can still access via thank-you page
      }

    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Webhook handler error:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
});