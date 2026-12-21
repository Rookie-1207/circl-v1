import {
  createContext,
  useContext,
  useState,
  useLayoutEffect,
  type ReactNode,
} from "react";
import { useAuth } from "@/components/auth-provider";

// Lives inside authenticated routes only. No drafts, search terms or scroll
// history are written to disk or reused after signing out.
const Visit = createContext<Map<string, unknown> | null>(null);
export function VisitProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  return <Session key={user?.id}>{children}</Session>;
}
function Session({ children }: { children: ReactNode }) {
  const [values] = useState(() => new Map<string, unknown>());
  return <Visit.Provider value={values}>{children}</Visit.Provider>;
}
export function useVisit() {
  const values = useContext(Visit);
  if (!values) throw new Error("Missing visit");
  return values;
}
export function useRemember<T>(key: string, initial: T) {
  const values = useVisit();
  const state = useState<T>(() =>
    values.has(key) ? (values.get(key) as T) : initial,
  );
  const [value] = state;
  useLayoutEffect(() => {
    values.set(key, value);
  }, [key, value, values]);
  return state;
}
export function useScrollMemory(path: string) {
  const visit = useVisit();
  useLayoutEffect(() => {
    const key = "scroll:" + path;
    const remember =
      /^\/(dashboard|discover|happening-now|matches|conversations)$/.test(
        path,
      ) &&
      !location.search &&
      !location.hash;
    const top = remember ? Number(visit.get(key) ?? 0) : 0;
    const restore = () =>
      window.scrollTo({ top, left: 0, behavior: "instant" });
    restore();
    // A cached list may need one more layout after its data is restored.
    const frame = top > window.scrollY + 1 ? requestAnimationFrame(restore) : 0;
    return () => {
      cancelAnimationFrame(frame);
      if (remember) visit.set(key, window.scrollY);
    };
  }, [path, visit]);
}
