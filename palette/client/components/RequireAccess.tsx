import { useEffect, useState, type ReactNode } from "react";
import {
  captureTokenFromUrl,
  checkAccess,
  startCheckout,
  startTrial,
  trialLeftLabel,
} from "../lib/access";
import { APPS_PRODUCT, SALES_PAGE } from "../lib/config";

type State =
  | { kind: "checking" }
  | { kind: "paid" }
  | { kind: "trial"; endsAt: number }
  | { kind: "locked"; trialEnded: boolean };

/**
 * Wraps Brand Palette and Creative Remix. Buyers go straight in. Everyone else
 * gets a free trial that starts the first time they open either app; once it
 * runs out they go to the sales page.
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
  if (state.kind === "checking") return <Opening tone={tone} />;
  return <Locked trialEnded={state.trialEnded} tone={tone} />;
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

/** No access: hand over to the sales page, which shows the "trial has ended" box. */
function Locked({ trialEnded, tone }: { trialEnded: boolean; tone?: "olive" }) {
  useEffect(() => {
    window.location.replace(`${SALES_PAGE}${trialEnded ? "?trial=ended" : ""}`);
  }, [trialEnded]);
  return <Opening tone={tone} />;
}

function Opening({ tone }: { tone?: "olive" }) {
  return (
    <main className={`min-h-screen ${tone === "olive" ? "bg-[#747E59]" : "bg-[#614a8a]"}`}>
      <p className={`p-ds-2xl font-caption text-caption ${tone === "olive" ? "text-white" : "text-[#cfcfe6]"}`}>Opening…</p>
    </main>
  );
}
