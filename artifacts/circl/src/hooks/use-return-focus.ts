import { useRef } from "react";

// Controlled overlays can open from shortcuts or multiple buttons without a Radix Trigger.
export function useReturnFocus() {
  const previous = useRef<HTMLElement | null>(null);
  return {
    onOpenAutoFocus() {
      const node = document.activeElement;
      previous.current =
        node instanceof HTMLElement && node !== document.body ? node : null;
    },
    onCloseAutoFocus(event: Event) {
      const node = previous.current;
      previous.current = null;
      if (
        node?.isConnected &&
        !node.matches(":disabled") &&
        !document.querySelector('[role="dialog"][data-state="open"]')
      ) {
        event.preventDefault();
        node.focus({ preventScroll: true });
      }
    },
  };
}
