import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  captureTokenFromUrl,
  checkAccess,
  resendLink,
  startCheckout,
  startTrial,
  trialLeftLabel,
  TRIAL_DAYS,
} from "../lib/access";
import { loadLibrary } from "../lib/brand/storage";
import { APPS_PRODUCT, SITE_URL } from "../lib/config";
import shotBrand from "../assets/shot-brand.jpg";
import shotRemix from "../assets/shot-remix.jpg";

type State =
  | { kind: "checking" }
  | { kind: "paid" }
  | { kind: "trial"; endsAt: number }
  | { kind: "locked"; trialEnded: boolean };

/**
 * Wraps Brand Palette and Creative Remix. Buyers go straight in. Everyone else
 * gets a free trial that starts the first time they open either app; once it
 * runs out they see the pitch.
 */
export function RequireAccess({ children, tone }: { children: ReactNode; tone?: "olive" }) {
  const [state, setState] = useState<State>({ kind: "checking" });

  useEffect(() => {
    captureTokenFromUrl();
    let live = true;
    checkAccess().then((paid) => {
      if (!live) return;
      if (paid) return setState({ kind: "paid" });
      // Dev only: ?locked shows the plain pitch, without starting a trial.
      if (import.meta.env.DEV && new URLSearchParams(window.location.search).has("locked")) {
        return setState({ kind: "locked", trialEnded: false });
      }
      const trial = startTrial();
      setState(trial.state === "active" ? { kind: "trial", endsAt: trial.endsAt } : { kind: "locked", trialEnded: true });
    });
    return () => {
      live = false;
    };
  }, []);

  // Lock the app when the trial runs out while it's open.
  useEffect(() => {
    if (state.kind !== "trial") return;
    const ms = state.endsAt - Date.now();
    if (ms > 2 ** 31 - 1) return;
    const id = window.setTimeout(() => setState({ kind: "locked", trialEnded: true }), Math.max(0, ms));
    return () => window.clearTimeout(id);
  }, [state]);

  if (state.kind === "paid") return <>{children}</>;
  if (state.kind === "trial") {
    return (
      <>
        {children}
        <TrialPill endsAt={state.endsAt} tone={tone} />
      </>
    );
  }
  if (state.kind === "checking") {
    return (
      <main className={`min-h-screen ${tone === "olive" ? "bg-[#414B32]" : "bg-[#614a8a]"}`}>
        <p className={`p-ds-2xl font-caption text-caption ${tone === "olive" ? "text-[#D3DAC3]" : "text-[#cfcfe6]"}`}>Opening…</p>
      </main>
    );
  }
  return <Locked trialEnded={state.trialEnded} />;
}

/** Buy buttons: the hot pink of the sales page's "Get both apps", white text. */
const BUY_BUTTON =
  "inline-flex items-center justify-center rounded-full bg-[#f25ad0] font-semibold text-white transition hover:-translate-y-px hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f25ad0] disabled:cursor-not-allowed disabled:opacity-70";

function useCheckout() {
  const [busy, setBusy] = useState(false);
  async function buy() {
    if (busy) return;
    setBusy(true);
    const url = await startCheckout();
    if (url) window.location.href = url;
    else setBusy(false);
  }
  return { busy, buy };
}

/** Floating reminder during the trial: time left and a way to buy. */
function TrialPill({ endsAt, tone }: { endsAt: number; tone?: "olive" }) {
  const olive = tone === "olive";
  const { busy, buy } = useCheckout();
  const [, tick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), 60_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div
      role="status"
      className={`fixed bottom-ds-md left-1/2 z-50 flex max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-ds-md rounded-full border py-1.5 pl-ds-lg pr-1.5 ${olive ? "border-[#414B32]/15 bg-[#EFF1E8] shadow-[0_12px_32px_-12px_rgba(65,75,50,0.6)]" : "border-[#2a1d38]/15 bg-[#f3eefa] shadow-[0_12px_32px_-12px_rgba(42,29,56,0.45)]"}`}
    >
      <p className={`whitespace-nowrap font-label text-[14px] ${olive ? "text-[#414B32]" : "text-[#2a1d38]"}`}>
        <span className="font-semibold">Free trial</span>
        <span className={olive ? "" : "text-[#5f5f7a]"}> · {trialLeftLabel(endsAt)}</span>
      </p>
      <button
        type="button"
        onClick={buy}
        disabled={busy}
        className={`${BUY_BUTTON} h-[36px] whitespace-nowrap px-ds-md text-[14px]`}
      >
        {busy ? "Opening checkout…" : `Keep both apps — ${APPS_PRODUCT.price}`}
      </button>
    </div>
  );
}

function Locked({ trialEnded }: { trialEnded: boolean }) {
  const { busy, buy } = useCheckout();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const savedBrands = trialEnded ? loadLibrary().length : 0;

  async function resend(e: FormEvent) {
    e.preventDefault();
    await resendLink(email);
    setSent(true);
  }

  return (
    <main className="min-h-screen bg-[#614a8a]">
      <div className="mx-auto max-w-[920px] px-ds-xl py-ds-3xl">
        {trialEnded && (
          <div className="mb-ds-2xl rounded-xl bg-[#f3eefa] p-ds-xl text-[#2a1d38]">
            <h2 className="font-heading text-[22px] font-semibold">Your {TRIAL_DAYS}-day free trial has ended</h2>
            <p className="mt-ds-xs text-body text-[#3d3354]">
              {savedBrands > 0
                ? `Your ${savedBrands === 1 ? "saved brand is" : `${savedBrands} saved brands are`} still in this browser. Get the apps and ${savedBrands === 1 ? "it comes" : "they come"} with you, on any device.`
                : "Get the apps to keep building. One payment, yours to keep."}
            </p>
          </div>
        )}
        <p className="font-caption text-caption font-medium uppercase tracking-[0.24em] text-[#cfcfe6]">
          Brought to you by{" "}
          <a href={SITE_URL} className="underline underline-offset-4 hover:text-[#f3eefa]">MBD.studio</a>
        </p>
        <h1 className="mt-ds-md font-display text-[48px] font-semibold leading-[0.95] tracking-[-0.02em] text-[#f3eefa] xl:text-[80px]">
          Brand Palette <em className="not-italic text-[#d9cade]">&amp;</em> Creative Remix
        </h1>

        <div className="mt-ds-2xl grid gap-ds-xl lg:grid-cols-2">
          <section className="overflow-hidden rounded-xl border border-border bg-[#ccb7ed]">
            <img src={shotBrand} alt="Brand Palette — business, personality and a live brand board" className="block aspect-[16/10] w-full object-cover object-top" loading="lazy" />
            <div className="p-ds-xl">
            <h2 className="font-heading text-[24px] font-semibold text-[#2b2140]">Brand Palette</h2>
            <p className="mt-ds-sm text-body text-[#3d3354]">
              Build a brand from concept to prompt-ready briefs: personality, color, type, logo
              direction, imagery, with a live brand board you can export.
            </p>
            </div>
          </section>
          <section className="overflow-hidden rounded-xl border border-border bg-[#ccb7ed]">
            <img src={shotRemix} alt="Creative Remix — style, influence and mood combined into a concept and prompt" className="block aspect-[16/10] w-full object-cover object-top" loading="lazy" />
            <div className="p-ds-xl">
            <h2 className="font-heading text-[24px] font-semibold text-[#2b2140]">Creative Remix</h2>
            <p className="mt-ds-sm text-body text-[#3d3354]">
              Combine style, influence and mood into concepts you wouldn't have reached on your
              own, then turn the combination into a prompt.
            </p>
            </div>
          </section>
        </div>

        <p className="mt-ds-xl max-w-xl text-body text-[#cfcfe6]">
          Both run in the browser. No account, no AI credits used. One payment, a personal link
          by email, yours to keep. Your saved brands follow that link to any device.
        </p>

        <div className="mt-ds-lg flex flex-wrap items-center gap-ds-md">
          <button type="button" onClick={buy} disabled={busy} className={`${BUY_BUTTON} h-[52px] px-ds-xl text-[17px] shadow-[0_12px_32px_-12px_rgba(242,90,208,0.7)]`}>
            {busy ? "Opening checkout…" : `Get both apps — ${APPS_PRODUCT.price}`}
          </button>
          <Link to="/" className="font-label text-[16px] text-[#cfcfe6] underline underline-offset-4 hover:text-[#f3eefa]">
            Back to the free Art Direction Palette
          </Link>
        </div>

        <div className="mt-ds-3xl border-t border-border pt-ds-xl">
          <h2 className="font-heading text-[20px] font-semibold text-[#f3eefa]">Already bought the apps?</h2>
          {sent ? (
            <p className="mt-ds-sm text-body text-[#cfcfe6]">
              If that email bought the apps, your link is on its way. Check spam if it hasn't arrived in a few minutes.
            </p>
          ) : (
            <form onSubmit={resend} className="mt-ds-sm flex flex-wrap items-center gap-ds-sm">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email you used at checkout"
                className="ds-input h-[44px] w-full max-w-sm rounded-lg bg-[#f3eefa] px-ds-md text-[#2b2140]"
              />
              <button type="submit" className="h-[44px] rounded-lg border-2 border-[#f3eefa] px-ds-lg font-semibold text-white transition hover:bg-[#f3eefa] hover:text-[#2a1d38] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f3eefa]">Send my link</button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
