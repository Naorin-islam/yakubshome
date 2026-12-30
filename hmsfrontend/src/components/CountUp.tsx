"use client";

import { useEffect, useRef, useState } from "react";
import { formatCurrency } from "@/lib/format";

const DURATION_MS = 1100;

/** Counts from 0 to `value` the first time it is seen, then moves to new values. */
export default function CountUp({ value, currency = false }: { value: number; currency?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const from = useRef(0);
  // The final number is the starting state, so it is right even without animation.
  const [shown, setShown] = useState(value);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let finish: ReturnType<typeof setTimeout>;

    const run = () => {
      const start = performance.now();
      const first = from.current;
      const tick = (now: number) => {
        const t = still ? 1 : Math.min(1, Math.max(0, (now - start) / DURATION_MS));
        const next = t === 1 ? value : Math.round(first + (value - first) * (1 - (1 - t) ** 3));
        from.current = next;
        setShown(next);
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
      // Slow or paused frames must not leave a half-counted number on screen.
      finish = setTimeout(() => {
        cancelAnimationFrame(frame);
        from.current = value;
        setShown(value);
      }, DURATION_MS + 100);
    };

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      run();
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(finish);
    };
  }, [value]);

  return (
    <span ref={ref} className="tabular-nums">
      {currency ? formatCurrency(shown) : shown}
    </span>
  );
}
