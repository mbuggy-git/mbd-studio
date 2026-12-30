import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type RefObject } from "react";

/** How far the pointer moves before a press becomes a drag, so clicks still open the card. */
const THRESHOLD = 6;
/** Near the top or bottom of the window, the page scrolls by itself. */
const EDGE = 90;
const SETTLE = { duration: 200, easing: "cubic-bezier(0.2, 0, 0, 1)" };

const calm = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Move `id` to where `target` is now; the cards between shift along. */
export function moveTo(ids: string[], id: string, target: string) {
  const to = ids.indexOf(target);
  const next = ids.filter((x) => x !== id);
  next.splice(to, 0, id);
  return next;
}

/**
 * Drag cards around a wrapping grid. Cards keep their place in the page while
 * dragging (CSS `order` moves them), so nothing reloads until the drop.
 * Each card needs data-card={id} and `style={{ order: orderOf(id) }}`.
 */
export function useCardDrag(gridRef: RefObject<HTMLElement | null>, ids: string[], onDrop: (id: string, ids: string[]) => void) {
  const [drag, setDrag] = useState<{ id: string; ids: string[] } | null>(null);
  const latest = useRef({ ids, onDrop });
  latest.current = { ids, onDrop };
  const before = useRef<Map<string, DOMRect> | null>(null);
  const moving = useRef(new Map<string, Animation>());
  const stop = useRef<(() => void) | null>(null);

  const cards = () => [...(gridRef.current?.querySelectorAll<HTMLElement>("[data-card]") ?? [])];
  /** Remember where every card is, so the next layout can glide from there. */
  const remember = () => {
    before.current = new Map(cards().map((c) => [c.dataset.card!, c.getBoundingClientRect()]));
  };

  useLayoutEffect(() => {
    const was = before.current;
    before.current = null;
    if (!was || calm()) return;
    for (const card of cards()) {
      const id = card.dataset.card!;
      if (id === drag?.id) continue;
      const from = was.get(id);
      moving.current.get(id)?.cancel();
      const to = card.getBoundingClientRect();
      if (!from || (Math.abs(from.left - to.left) < 1 && Math.abs(from.top - to.top) < 1)) continue;
      moving.current.set(id, card.animate([{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }, { transform: "none" }], SETTLE));
    }
  });

  useEffect(() => () => stop.current?.(), []);

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>, id: string) => {
    const target = e.target as HTMLElement;
    // Touch scrolls the page, so a finger drags by the handle only.
    if (e.button !== 0 || !e.isPrimary || target.closest("input") || (e.pointerType === "touch" && !target.closest("[data-drag-handle]"))) return;
    const card = e.currentTarget;
    const grid = gridRef.current;
    if (!grid || stop.current) return;
    const start = { x: e.clientX, y: e.clientY };
    const rect = card.getBoundingClientRect();
    const grab = { x: start.x - rect.left, y: start.y - rect.top };
    const pointerId = e.pointerId;
    let at = start;
    let order: string[] | null = null;
    let raf = 0;

    const frame = () => {
      raf = requestAnimationFrame(frame);
      const up = EDGE - at.y;
      const down = at.y - (window.innerHeight - EDGE);
      if (up > 0) window.scrollBy({ top: -Math.min(18, up / 4), behavior: "instant" });
      else if (down > 0) window.scrollBy({ top: Math.min(18, down / 4), behavior: "instant" });
      const g = grid.getBoundingClientRect();
      const x = at.x - g.left;
      const y = at.y - g.top;
      // offsetLeft/Top ignore transforms, so cards still gliding don't confuse the drop spot.
      card.style.transform = `translate(${x - grab.x - card.offsetLeft}px, ${y - grab.y - card.offsetTop}px) scale(1.02)`;
      const over = cards().find((c) => c !== card && x >= c.offsetLeft && x < c.offsetLeft + c.offsetWidth && y >= c.offsetTop && y < c.offsetTop + c.offsetHeight);
      if (over && order) {
        order = moveTo(order, id, over.dataset.card!);
        remember();
        setDrag({ id, ids: order });
      }
    };

    const finish = (drop: boolean) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key, true);
      cancelAnimationFrame(raf);
      stop.current = null;
      if (!order) return;
      // The release would otherwise count as a click and open the shader.
      const eat = (ev: MouseEvent) => {
        ev.preventDefault();
        ev.stopPropagation();
      };
      window.addEventListener("click", eat, true);
      setTimeout(() => window.removeEventListener("click", eat, true), 0);
      remember();
      card.style.transform = "";
      const changed = drop && order.some((x, i) => x !== latest.current.ids[i]);
      if (changed) latest.current.onDrop(id, order);
      setDrag(null);
    };
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      at = { x: ev.clientX, y: ev.clientY };
      if (order || Math.hypot(at.x - start.x, at.y - start.y) < THRESHOLD) return;
      order = latest.current.ids;
      window.getSelection()?.removeAllRanges();
      setDrag({ id, ids: order });
      raf = requestAnimationFrame(frame);
    };
    const up = (ev: PointerEvent) => ev.pointerId === pointerId && finish(true);
    const cancel = (ev: PointerEvent) => ev.pointerId === pointerId && finish(false);
    const key = (ev: globalThis.KeyboardEvent) => {
      if (ev.key !== "Escape" || !order) return;
      ev.preventDefault();
      finish(false);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key, true);
    stop.current = () => finish(false);
  };

  /** Arrow keys on the handle move the card one place. */
  const onHandleKey = (e: KeyboardEvent<HTMLElement>, id: string) => {
    const step = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : 0;
    if (!step) return;
    e.preventDefault();
    const other = ids[ids.indexOf(id) + step];
    if (!other) return;
    remember();
    onDrop(id, moveTo(ids, id, other));
    // Moving the card in the page can drop its focus.
    const handle = e.currentTarget;
    requestAnimationFrame(() => {
      handle.focus();
      handle.scrollIntoView({ block: "nearest" });
    });
  };

  return {
    draggingId: drag?.id ?? null,
    orderOf: (id: string) => (drag ? drag.ids.indexOf(id) : undefined),
    onPointerDown,
    onHandleKey,
  };
}
