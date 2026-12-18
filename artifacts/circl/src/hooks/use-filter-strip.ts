import { useLayoutEffect, useRef } from "react";

// Keep a partially visible selection reachable without moving the page vertically.
export function useFilterStrip(value: string) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const strip = ref.current;
    const item = strip?.querySelector('[aria-pressed="true"]');
    if (!strip || !item) return;
    const outer = strip.getBoundingClientRect();
    const inner = item.getBoundingClientRect();
    if (inner.left < outer.left || inner.right > outer.right) {
      strip.scrollBy({
        left: inner.left - outer.left + (inner.width - outer.width) / 2,
        behavior:
          document.documentElement.hasAttribute("data-quiet") ||
          matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "instant"
            : "smooth",
      });
    }
  }, [value]);
  return ref;
}
