import type { RouterProps } from "wouter";
import { flushSync } from "react-dom";

// Superseding a reveal rejects ready, even though its navigation still commits.
export function handleInterruptedReveal(transition: ViewTransition) {
  void transition.ready.catch((error) => {
    if (error?.name !== "AbortError") throw error;
  });
}

let running: ViewTransition | undefined;
let generation = 0;
export const navigateWithMotion: NonNullable<RouterProps["aroundNav"]> = (
  navigate,
  to,
  options,
) => {
  const next = ++generation;
  running?.skipTransition();
  const go = () => navigate(to, options);
  const path = to.split(/[?#]/)[0];
  const root = document.documentElement;
  if (
    // Keep the dock live during tab changes. Each destination animates
    // its own content without a full-screen snapshot or deferred navigation.
    /^\/(dashboard|discover|happening-now|matches|conversations)$/.test(path) ||
    !document.startViewTransition ||
    document.hidden ||
    root.hasAttribute("data-quiet") ||
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    options?.replace ||
    path === location.pathname ||
    !document.querySelector(".stage") ||
    !/^\/(dashboard|discover|happening-now|matches|conversations|profile|notifications|settings)(\/\d+)?$/.test(
      path,
    )
  )
    return go();

  const link = Array.from(
    document.querySelectorAll<HTMLAnchorElement>(".dock a, .rail a, .mast a"),
  ).find((a) => a.pathname === path && a.getClientRects().length > 0);
  const box = link?.getBoundingClientRect();
  const x = box ? box.left + box.width / 2 : innerWidth;
  const y = box ? box.top + box.height / 2 : innerHeight * 0.45;
  root.style.setProperty("--departure", x + "px " + y + "px");
  root.style.setProperty(
    "--reach",
    Math.ceil(
      Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)),
    ) + "px",
  );
  root.setAttribute("data-crossing", "");
  const initial = location.href;
  const transition = document.startViewTransition(() => {
    if (next !== generation || location.href !== initial) return;
    flushSync(go);
  });
  handleInterruptedReveal(transition);
  running = transition;
  // History traversal belongs to the browser, even during a page reveal.
  const interrupt = () => transition.skipTransition();
  window.addEventListener("popstate", interrupt);
  const clean = () => {
    window.removeEventListener("popstate", interrupt);
    if (running !== transition) return;
    root.removeAttribute("data-crossing");
    root.style.removeProperty("--departure");
    root.style.removeProperty("--reach");
    running = undefined;
  };
  transition.finished.then(clean, clean);
};
