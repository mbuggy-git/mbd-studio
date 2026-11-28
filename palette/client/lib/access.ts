import { SUPABASE_ANON_KEY, SUPABASE_URL, APPS_PRODUCT } from "./config";

// Purchase access for Brand Palette + Creative Remix.
// The buyer's personal token arrives as ?t=<token> (from the /kit/<token>
// page or their email) and is kept in localStorage; it's validated against
// mbd-kit-access once per browser session.

const TOKEN_KEY = "mbd-apps-token";
const VALID_KEY = "mbd-apps-valid";
const API = `${SUPABASE_URL}/functions/v1`;

const headers = {
  "Content-Type": "application/json",
  Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
  apikey: SUPABASE_ANON_KEY,
};

function store(key: string, value: string | null, session = false) {
  try {
    const s = session ? sessionStorage : localStorage;
    if (value === null) s.removeItem(key);
    else s.setItem(key, value);
  } catch { /* private windows */ }
}

function read(key: string, session = false): string | null {
  try {
    return (session ? sessionStorage : localStorage).getItem(key);
  } catch {
    return null;
  }
}

/** The buyer's personal token, if this browser has one (none on the local dev server). */
export const getAccessToken = () => read(TOKEN_KEY);

/** Pull ?t= off the URL into storage, then strip it so it isn't shared by copy-paste. */
export function captureTokenFromUrl() {
  const url = new URL(window.location.href);
  const t = url.searchParams.get("t");
  if (!t) return;
  store(TOKEN_KEY, t);
  store(VALID_KEY, null, true);
  url.searchParams.delete("t");
  window.history.replaceState({}, "", url.pathname + (url.search || "") + url.hash);
}

export async function checkAccess(): Promise<boolean> {
  // Local dev server only (import.meta.env.DEV is false in the built site):
  // skip the purchase check so the apps open without a buyer token.
  // Add ?locked, ?trial or ?trialEnded to the address to see those states in dev.
  if (import.meta.env.DEV) {
    const q = new URLSearchParams(window.location.search);
    if (!q.has("locked") && !q.has("trial") && !q.has("trialEnded")) return true;
  }
  const token = read(TOKEN_KEY);
  if (!token) return false;
  if (read(VALID_KEY, true) === token) return true;
  try {
    const res = await fetch(`${API}/mbd-kit-access?token=${encodeURIComponent(token)}`, { headers });
    if (!res.ok) return false;
    const data = await res.json();
    if (data?.ok) {
      store(VALID_KEY, token, true);
      return true;
    }
    store(TOKEN_KEY, null);
    return false;
  } catch {
    // Network failure with a stored token: don't lock a buyer out offline.
    return read(VALID_KEY, true) === token;
  }
}

// Free trial: 3 days from the first time this browser opens a paid app.
// Kept in this browser only (no sign-up), so clearing site data resets it;
// that's accepted at this price. Dev server: ?trialEnded shows the ended
// state, ?trial shows an active trial (dev otherwise skips the gate).
const TRIAL_KEY = "mbd-apps-trial-start";
export const TRIAL_DAYS = 3;
const TRIAL_MS = TRIAL_DAYS * 24 * 60 * 60 * 1000;

export type Trial =
  | { state: "none" }
  | { state: "active"; endsAt: number }
  | { state: "ended" };

export function getTrial(): Trial {
  const q = new URLSearchParams(window.location.search);
  if (import.meta.env.DEV && q.has("trialEnded")) return { state: "ended" };
  if (import.meta.env.DEV && q.has("trial")) return { state: "active", endsAt: Date.now() + TRIAL_MS - 60_000 };
  const start = Number(read(TRIAL_KEY));
  if (!start) return { state: "none" };
  const endsAt = start + TRIAL_MS;
  return Date.now() < endsAt ? { state: "active", endsAt } : { state: "ended" };
}

/** Starts the clock if it hasn't started. Returns the trial afterwards. */
export function startTrial(): Trial {
  if (getTrial().state === "none") store(TRIAL_KEY, String(Date.now()));
  const t = getTrial();
  // Storage blocked (some private windows): let them in for this visit.
  return t.state === "none" ? { state: "active", endsAt: Date.now() + TRIAL_MS } : t;
}

/** "2 days left", "5 hours left", "less than an hour left". */
export function trialLeftLabel(endsAt: number): string {
  const ms = endsAt - Date.now();
  const hours = Math.floor(ms / 3_600_000);
  if (hours >= 24) {
    const days = Math.ceil(ms / 86_400_000);
    return `${days} day${days === 1 ? "" : "s"} left`;
  }
  if (hours >= 1) return `${hours} hour${hours === 1 ? "" : "s"} left`;
  return "less than an hour left";
}

export async function startCheckout(): Promise<string | null> {
  const res = await fetch(`${API}/mbd-create-checkout`, {
    method: "POST",
    headers,
    body: JSON.stringify({ slug: APPS_PRODUCT.slug }),
  });
  if (!res.ok) return null;
  const data = await res.json();
  return typeof data?.url === "string" ? data.url : null;
}

export async function resendLink(email: string): Promise<void> {
  await fetch(`${API}/mbd-kit-access`, {
    method: "POST",
    headers,
    body: JSON.stringify({ email }),
  }).catch(() => {});
}
