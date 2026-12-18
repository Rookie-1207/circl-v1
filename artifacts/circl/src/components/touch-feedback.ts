import { useEffect } from "react";

const control =
  "button,a[href],summary,[role=button],[role=tab],[role=menuitem],[role=option],[role=switch]";
const inactive =
  ".opening,:disabled,[aria-disabled=true],[aria-busy=true],[inert]";

function hit(target: EventTarget | null) {
  if (!(target instanceof Element)) return;
  const el = target.closest<HTMLElement>(control);
  if (!el || el.closest(inactive) || !(el instanceof HTMLElement)) return;
  return el;
}

// Animate paint only. The hit box must never move out from under a finger.
export function useTouchFeedback() {
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const root = document.documentElement;
    const quiet = () => reduced.matches || root.hasAttribute("data-quiet");
    const controller = new AbortController();
    const options = { capture: true, passive: true, signal: controller.signal };
    let current:
      | {
          el: HTMLElement;
          x: number;
          y: number;
          pointer?: number;
          key?: string;
          wave?: Animation;
        }
      | undefined;
    let finishRelease: (() => void) | undefined;
    function clear() {
      current?.el.removeAttribute("data-contact");
      current?.wave?.cancel();
      current = undefined;
      finishRelease?.();
    }
    function begin(el: HTMLElement, point?: PointerEvent, key?: string) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const x = point ? point.clientX - r.left : r.width / 2;
      const y = point ? point.clientY - r.top : r.height / 2;
      const radius = Math.min(
        240,
        Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y)),
      );
      const full = root.dataset.motion === "Full";
      const kind = el.matches(".action,.bg-primary,button[type=submit]")
        ? "action"
        : el.matches(".way,.tool,[role=switch]")
          ? "icon"
          : el.matches("[aria-pressed],[role=tab],[role=option]")
            ? "choice"
            : "plain";
      el.setAttribute("data-contact", kind);
      current = {
        el,
        x: point?.clientX ?? 0,
        y: point?.clientY ?? 0,
        pointer: point?.pointerId,
        key,
      };
      if (quiet() || !el.animate || !CSS.registerProperty) return;
      const duration = kind === "icon" ? 155 : kind === "action" ? 310 : 220;
      const origin = { "--touch-x": x + "px", "--touch-y": y + "px" };
      current.wave = el.animate(
        [
          { ...origin, "--touch-radius": "6px", "--touch-weight": "0.22" },
          {
            ...origin,
            "--touch-radius": radius + "px",
            "--touch-weight": "0.09",
          },
        ],
        {
          duration: duration * (full ? 1.25 : 1),
          easing: "cubic-bezier(.18,.68,.25,1)",
          fill: "both",
        },
      );
    }
    function end() {
      if (!current) return;
      const { el, wave } = current;
      current = undefined;
      if (!wave || quiet() || !el.isConnected) {
        el.removeAttribute("data-contact");
        wave?.cancel();
        return;
      }
      // Let very quick taps travel before fading the contact mark.
      const finish = el.animate(
        [{ "--touch-weight": "0.13" }, { "--touch-weight": "0" }],
        {
          duration: 180,
          delay: Math.max(0, 95 - Number(wave.currentTime)),
          fill: "forwards",
          easing: "ease-out",
        },
      );
      finishRelease = () => {
        finish.onfinish = finish.oncancel = null;
        finish.cancel();
        wave.cancel();
        el.removeAttribute("data-contact");
        finishRelease = undefined;
      };
      finish.onfinish = finish.oncancel = finishRelease;
    }
    document.addEventListener(
      "pointerdown",
      (e) => {
        clear();
        const el = hit(e.target);
        if (el && e.isPrimary && e.button === 0) begin(el, e);
      },
      options,
    );
    document.addEventListener(
      "pointermove",
      (e) => {
        if (
          current &&
          current.pointer === e.pointerId &&
          Math.hypot(e.clientX - current.x, e.clientY - current.y) > 10
        )
          clear();
      },
      options,
    );
    document.addEventListener(
      "pointerup",
      (e) => {
        if (current?.pointer === e.pointerId) end();
      },
      options,
    );
    document.addEventListener("pointercancel", clear, options);
    document.addEventListener("scroll", clear, options);
    document.addEventListener("visibilitychange", clear, options);
    // Focus moving between controls must not cancel a new press.
    window.addEventListener("blur", clear, { signal: controller.signal });
    reduced.addEventListener("change", clear, options);
    document.addEventListener(
      "keydown",
      (e) => {
        if (
          e.repeat ||
          e.altKey ||
          e.ctrlKey ||
          e.metaKey ||
          !["Enter", " "].includes(e.key)
        )
          return;
        const el = hit(e.target);
        if (el && !(e.key === " " && el.matches("a[href]"))) {
          clear();
          begin(el, undefined, e.key);
        }
      },
      options,
    );
    document.addEventListener(
      "keyup",
      (e) => {
        if (current?.key === e.key) end();
      },
      options,
    );
    document.addEventListener(
      "focusout",
      (e) => {
        if (current?.key && current.el === e.target) clear();
      },
      options,
    );
    return () => {
      controller.abort();
      clear();
    };
  }, []);
}
