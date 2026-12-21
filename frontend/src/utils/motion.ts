/** True if the visitor asked their system for less animation: we then show a still page. */
export function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** 0 before `start`, 1 after `end`, and a soft curve in between (used to time the scroll scenes). */
export function smoothRange(value: number, start: number, end: number): number {
  const t = Math.min(1, Math.max(0, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}
