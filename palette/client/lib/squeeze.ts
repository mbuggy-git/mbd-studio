/**
 * Button rows that fold to icons. Mark a row with data-squeeze: when a label in
 * one of its icon buttons wraps onto a second line, the whole row shows icons
 * only (see squeeze.css) and each icon gets a tooltip like the app menu's. The
 * labels come back once the row is wider than where they wrapped.
 *
 * data-squeeze="row" is for one-word labels, which can't wrap: the row (not
 * flex-wrap) folds when its buttons no longer fit on one line.
 *
 * data-tip="text" gives any element the same tooltip.
 */

const ROW = "[data-squeeze]";

/** The row's icon buttons: direct children, or the first button of a wrapper (such as Clear all's popover). */
function targets(row: HTMLElement): HTMLButtonElement[] {
  return [...row.children].flatMap((c) => {
    const b = c instanceof HTMLButtonElement ? c : c.querySelector(":scope > button");
    return b instanceof HTMLButtonElement && b.querySelector("svg") && b.textContent?.trim() ? [b] : [];
  });
}

/** True when the button's label runs onto more than one line. */
function wraps(b: HTMLButtonElement): boolean {
  const tops = new Set<number>();
  const walk = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!n.textContent?.trim() || n.parentElement?.closest("svg")) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) if (r.width > 0) tops.add(Math.round(r.top));
  }
  return tops.size > 1;
}

/** True when the row can't show its labels on one line. */
const tight = (row: HTMLElement) => targets(row).some(wraps) || (row.dataset.squeeze === "row" && row.scrollWidth > row.clientWidth + 1);

/** The room a row has: its parent's width, since some rows shrink to fit their buttons. */
const room = (row: HTMLElement) => (row.parentElement ?? row).getBoundingClientRect().width;

const broke = new WeakMap<HTMLElement, number>();

/** A button's height with its label on one line. */
function oneLine(b: HTMLButtonElement) {
  const ws = b.style.whiteSpace;
  b.style.whiteSpace = "nowrap";
  const h = b.getBoundingClientRect().height;
  b.style.whiteSpace = ws;
  return h;
}

function compact(row: HTMLElement) {
  const list = targets(row);
  // Square every icon at the row's tallest one-line height, so they match.
  const h = Math.max(...list.map(oneLine));
  for (const b of list) {
    b.style.width = b.style.height = `${h}px`;
    b.dataset.squeezed = "";
    if (b.title) {
      b.dataset.squeezeTitle = b.title;
      b.removeAttribute("title");
    }
  }
  broke.set(row, room(row));
  row.dataset.compact = "";
}

function expand(row: HTMLElement) {
  delete row.dataset.compact;
  for (const b of targets(row)) {
    b.style.width = b.style.height = "";
    delete b.dataset.squeezed;
    if (b.dataset.squeezeTitle) {
      b.title = b.dataset.squeezeTitle;
      delete b.dataset.squeezeTitle;
    }
  }
}

function check(row: HTMLElement) {
  if (row.dataset.compact !== undefined) {
    if (room(row) > (broke.get(row) ?? Infinity) + 1) {
      expand(row);
      if (tight(row)) compact(row);
    }
  } else if (tight(row)) compact(row);
}

// One tooltip for every folded row, styled like the menu's.
let tip: HTMLSpanElement | null = null;
function showTip(b: HTMLElement) {
  tip ??= Object.assign(document.createElement("span"), {
    role: "tooltip",
    className:
      "pointer-events-none fixed z-50 w-max max-w-[280px] wrap-anywhere rounded-md bg-white px-ds-sm py-ds-xs font-caption text-caption uppercase tracking-[0.16em] shadow-[0_8px_24px_-8px_rgba(0,0,0,0.35)] transition-opacity duration-150",
  });
  if (!tip.isConnected) document.body.appendChild(tip);
  const ink = document.querySelector<HTMLElement>('nav[aria-label="Switch tool"] [aria-current="page"]');
  tip.style.color = ink ? getComputedStyle(ink).backgroundColor : "#18181b";
  tip.textContent = b.dataset.tip ?? b.textContent?.trim() ?? "";
  const r = b.getBoundingClientRect();
  tip.style.opacity = "1";
  const w = tip.getBoundingClientRect().width;
  tip.style.left = `${Math.max(8, Math.min(r.left, innerWidth - w - 8))}px`;
  tip.style.top = `${r.bottom + 8}px`;
}
const hideTip = () => tip && (tip.style.opacity = "0");

function iconOf(e: Event): HTMLElement | null {
  const tipped = (e.target as Element | null)?.closest?.<HTMLElement>("[data-tip]");
  if (tipped) return tipped;
  const b = (e.target as Element | null)?.closest?.("button");
  const row = b?.closest<HTMLElement>(ROW);
  return b instanceof HTMLButtonElement && row?.dataset.compact !== undefined && targets(row).includes(b) ? b : null;
}

/** Watch every data-squeeze row on the page, now and as they appear. Returns a cleanup. */
export function installSqueeze(): () => void {
  const watched = new Set<HTMLElement>();
  const ro = new ResizeObserver((entries) => {
    const rows = new Set<HTMLElement>();
    for (const e of entries) {
      const el = e.target as HTMLElement;
      const row = el.matches(ROW) ? el : el.closest<HTMLElement>(ROW) ?? el.querySelector<HTMLElement>(`:scope > ${ROW}`);
      if (row) rows.add(row);
    }
    rows.forEach(check);
  });
  const scan = () => {
    for (const row of document.querySelectorAll<HTMLElement>(ROW)) {
      if (watched.has(row)) continue;
      watched.add(row);
      ro.observe(row);
      if (row.parentElement) ro.observe(row.parentElement);
      targets(row).forEach((b) => ro.observe(b));
    }
  };
  const mo = new MutationObserver(scan);
  mo.observe(document.body, { childList: true, subtree: true });
  scan();
  const over = (e: Event) => {
    const b = iconOf(e);
    if (b) showTip(b);
    else hideTip();
  };
  const out = (e: Event) => iconOf(e) && hideTip();
  document.addEventListener("pointerover", over);
  document.addEventListener("focusin", over);
  document.addEventListener("pointerout", out);
  document.addEventListener("focusout", out);
  addEventListener("scroll", hideTip, true);
  return () => {
    ro.disconnect();
    mo.disconnect();
    document.removeEventListener("pointerover", over);
    document.removeEventListener("focusin", over);
    document.removeEventListener("pointerout", out);
    document.removeEventListener("focusout", out);
    removeEventListener("scroll", hideTip, true);
    tip?.remove();
  };
}
