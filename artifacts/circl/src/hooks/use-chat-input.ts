import { useLayoutEffect, useRef, type PointerEvent } from "react";

// Pin the composer to the visible region when the iOS keyboard covers the dock.
export function useChatInput(content: string, ready: boolean) {
  const input = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const field = input.current;
    if (!field) return;
    field.style.height = "44px";
    field.style.height =
      Math.min(118, Math.max(44, field.scrollHeight + 2)) + "px";
  }, [content, ready]);
  useLayoutEffect(() => {
    const viewport = window.visualViewport,
      shell = input.current?.closest<HTMLElement>(".chat-frame");
    if (!viewport || !shell) return;
    function update() {
      if (!viewport || !shell) return;
      const active =
        shell.contains(document.activeElement) &&
        viewport.scale === 1 &&
        innerHeight - viewport.height > 110;
      shell.toggleAttribute("data-keyboard", active);
      if (active) {
        shell.style.setProperty("--visible-height", viewport.height + "px");
        shell.style.setProperty("--visible-top", viewport.offsetTop + "px");
      }
    }
    const events = ["resize", "scroll"];
    events.forEach((event) => viewport.addEventListener(event, update));
    shell.addEventListener("focusin", update);
    shell.addEventListener("focusout", update);
    update();
    return () => {
      events.forEach((event) => viewport.removeEventListener(event, update));
      shell.removeEventListener("focusin", update);
      shell.removeEventListener("focusout", update);
    };
  }, [ready]);
  return input;
}

export function useReplySwipe() {
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  function reset(e: PointerEvent<HTMLDivElement>) {
    start.current = null;
    e.currentTarget.style.removeProperty("translate");
  }
  return (reply: () => void) => ({
    onPointerDown(e: PointerEvent<HTMLDivElement>) {
      if (!e.isPrimary || e.pointerType !== "touch" || e.clientX < 26) return;
      start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    },
    onPointerMove(e: PointerEvent<HTMLDivElement>) {
      const s = start.current;
      if (!s || s.id !== e.pointerId) return;
      const dx = e.clientX - s.x;
      if (Math.abs(e.clientY - s.y) > 22 || dx < -8) return reset(e);
      if (
        !document.documentElement.hasAttribute("data-quiet") &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        e.currentTarget.style.translate =
          Math.min(26, Math.max(0, dx / 2)) + "px";
    },
    onPointerCancel: reset,
    onPointerUp(e: PointerEvent<HTMLDivElement>) {
      const s = start.current;
      reset(e);
      if (
        s &&
        s.id === e.pointerId &&
        e.clientX - s.x > 50 &&
        Math.abs(e.clientY - s.y) < 23
      )
        reply();
    },
  });
}
