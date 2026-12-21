import { useEffect, useRef } from "react";
import Lenis from "lenis";
import { prefersReducedMotion } from "../utils/motion";

/**
 * Smooth scrolling of the public site (Lenis library), and return to the top on each new page.
 * Lenis moves the real scroll bar: links, keyboard and sticky elements keep working.
 */
export function useSmoothScroll(pathname: string): void {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.09,
      allowNestedScroll: true,
      // Modals lock the page with "overflow: hidden": Lenis must not move it behind them
      virtualScroll: () => document.body.style.overflow !== "hidden",
    });
    lenisRef.current = lenis;
    return () => {
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (lenisRef.current) lenisRef.current.scrollTo(0, { immediate: true, force: true });
    else window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
}
