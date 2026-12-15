/**
 * How far to slide a hover card sideways from its chip's left edge so all of
 * it stays on screen, 16px from either side.
 */
export function cardShift(chip: HTMLElement, cardWidth: number): number {
  const screen = document.documentElement.clientWidth;
  const left = chip.getBoundingClientRect().left;
  const width = Math.min(cardWidth, screen - 32);
  return Math.round(Math.max(16, Math.min(left, screen - 16 - width)) - left);
}
