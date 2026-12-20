import { useEffect } from "react";

/**
 * Fades in elements with the class "reveal", "reveal-left" or "reveal-right"
 * when they scroll into view (the CSS for these classes is in site.css).
 *
 * Call it in a page; pass the data the page renders (e.g. [courts]) so that
 * elements added after a fetch are animated too.
 */
export function useScrollReveal(dependencies: unknown[] = []): void {
  useEffect(() => {
    const elements = document.querySelectorAll(".reveal:not(.visible), .reveal-left:not(.visible), .reveal-right:not(.visible)");
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            observer.unobserve(entry.target); // animate only once
          }
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -40px 0px" },
    );
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencies);
}
