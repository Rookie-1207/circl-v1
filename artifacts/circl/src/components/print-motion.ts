import { handleInterruptedReveal } from "./navigation-motion";
import { useEffect, type RefObject } from "react";

function quiet() {
  return (
    document.documentElement.hasAttribute("data-quiet") ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

// Shift each contour according to depth. No idle animation loop or React rerenders.
export function usePrintMotion(
  ref: RefObject<SVGSVGElement | null>,
  enabled: boolean,
  graphic: string,
  cue?: string,
) {
  useEffect(() => {
    const svg = ref.current;
    if (!enabled || !svg) return;
    const layers = Array.from(
      svg.querySelectorAll<SVGGraphicsElement>("ellipse, circle, path, rect"),
    );
    const weights = layers.map((_, i) =>
      Math.cos(
        (i * 2 * Math.PI) /
          (layers.length /
            (graphic === "Intersections" || graphic === "Topographical"
              ? 2
              : 1)),
      ),
    );
    let frame = 0,
      x = 0,
      y = 0,
      tx = 0,
      ty = 0,
      vx = 0,
      vy = 0;
    function reset() {
      cancelAnimationFrame(frame);
      frame = x = y = tx = ty = vx = vy = 0;
      layers.forEach((el) => el.style.removeProperty("translate"));
    }
    function draw() {
      frame = 0;
      if (document.hidden || svg!.hasAttribute("data-offscreen") || quiet())
        return reset();
      vx = (vx + (tx - x) * 0.14) * 0.72;
      vy = (vy + (ty - y) * 0.14) * 0.72;
      x += vx;
      y += vy;
      const moving =
        Math.abs(tx - x) + Math.abs(ty - y) + Math.abs(vx) + Math.abs(vy) >
        0.03;
      if (!moving && !tx && !ty) return reset();
      const strength =
        document.documentElement.dataset.motion === "Full" ? 1.45 : 1;
      layers.forEach((el, i) => {
        const d = (0.35 + 0.65 * weights[i]) * strength;
        el.style.translate =
          (x * d).toFixed(2) + "px " + (y * d).toFixed(2) + "px";
      });
      if (moving) frame = requestAnimationFrame(draw);
    }
    function wake() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function follow(e: PointerEvent) {
      if (quiet() || !e.isPrimary) return;
      const r = svg!.getBoundingClientRect();
      if (!r.width || !r.height) return;
      tx = ((e.clientX - r.left) / r.width - 0.5) * 30;
      ty = ((e.clientY - r.top) / r.height - 0.5) * 22;
      if (e.type === "pointerdown") {
        vx = 4;
        vy = -3;
      }
      wake();
    }
    function release() {
      tx = ty = 0;
      wake();
    }
    svg.addEventListener("pointerdown", follow);
    svg.addEventListener("pointermove", follow);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    reduce.addEventListener("change", reset);
    const end = ["pointerleave", "pointercancel", "pointerup"];
    end.forEach((name) => svg.addEventListener(name, release));
    if (cue && !quiet()) {
      vx = 5;
      vy = -2;
      wake();
    }
    return () => {
      reset();
      reduce.removeEventListener("change", reset);
      svg.removeEventListener("pointerdown", follow);
      svg.removeEventListener("pointermove", follow);
      end.forEach((name) => svg.removeEventListener(name, release));
    };
  }, [ref, enabled, graphic, cue]);
}

export function revealPalette(button: HTMLButtonElement, apply: () => void) {
  if (
    quiet() ||
    !document.startViewTransition ||
    button.getAttribute("aria-pressed") === "true"
  )
    return apply();
  const box = button.getBoundingClientRect();
  const x = box.left + box.width / 2,
    y = box.top + box.height / 2;
  const radius = Math.hypot(
    Math.max(x, innerWidth - x),
    Math.max(y, innerHeight - y),
  );
  const root = document.documentElement;
  root.style.setProperty("--wash-origin", x + "px " + y + "px");
  root.style.setProperty("--wash-radius", Math.ceil(radius) + "px");
  handleInterruptedReveal(document.startViewTransition(apply));
}
