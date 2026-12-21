import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "../utils/motion";

interface Props {
  target: number;
  suffix?: string;
}

/** Number that counts from 0 to `target` the first time it becomes visible (home page stats). */
export default function CountUp({ target, suffix = "" }: Props) {
  const [value, setValue] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (prefersReducedMotion()) {
      setValue(target);
      return;
    }
    let timer: number | undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        const step = Math.max(1, Math.floor(target / 60)); // about 60 steps
        let count = 0;
        timer = window.setInterval(() => {
          count = Math.min(count + step, target);
          setValue(count);
          if (count === target) window.clearInterval(timer);
        }, 25);
      },
      { threshold: 0.5 },
    );
    observer.observe(element);

    return () => {
      observer.disconnect();
      window.clearInterval(timer);
    };
  }, [target]);

  return (
    <div className="stat-number" ref={ref}>
      {value}
      {suffix}
    </div>
  );
}
