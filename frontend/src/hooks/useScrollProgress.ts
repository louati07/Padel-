import { useEffect, type RefObject } from "react";

/**
 * Follows the scroll inside a section taller than the screen (its content is "sticky").
 * progress = 0 when the section reaches the top of the screen, 1 when its end reaches the bottom.
 *
 * The value is given to CSS as the variable --p on the section, and to `onProgress` if needed.
 * It does not use React state: re-rendering the page on every scroll event would be slow.
 */
export function useScrollProgress(ref: RefObject<HTMLElement | null>, onProgress?: (progress: number) => void): void {
  useEffect(() => {
    const section = ref.current;
    if (!section) return;
    let frame = 0;

    function update() {
      frame = 0;
      if (!section) return;
      const { top, height } = section.getBoundingClientRect();
      const distance = Math.max(1, height - window.innerHeight);
      const progress = Math.min(1, Math.max(0, -top / distance));
      section.style.setProperty("--p", progress.toFixed(4));
      onProgress?.(progress);
    }
    // At most one update per displayed frame
    const request = () => {
      if (frame === 0) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
    };
  }, [ref, onProgress]);
}
