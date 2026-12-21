import { useTouchFeedback } from "./touch-feedback";
import { createContext, useContext, useLayoutEffect, useState } from "react";
import { useAuth } from "./auth-provider";
import { defaults, options, paint, dark, type Prefs } from "./world-config";
function read(key: string) {
  const p = { ...defaults };
  try {
    const raw = JSON.parse(localStorage.getItem(key) || "{}");
    if (raw.theme === "dark") p.palette = "Monolith";
    for (const [k, list] of Object.entries(options))
      if ((list as readonly string[]).includes(raw[k]))
        Object.assign(p, { [k]: raw[k] });
    if (Number.isFinite(raw.intensity))
      p.intensity = Math.min(100, Math.max(0, raw.intensity));
    p.system = raw.system === true || raw.theme === "system";
    for (const k of ["light", "dark"] as const)
      if (options.palette.includes(raw[k]) && dark(raw[k]) === (k === "dark"))
        p[k] = raw[k];
  } catch {}
  return p;
}
const ctx = createContext<{
  prefs: Prefs;
  previous?: Prefs;
  save: (p: Prefs) => boolean;
} | null>(null);
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  useTouchFeedback();
  const { user } = useAuth();
  const id = "circl-appearance:" + (user?.id ?? "guest");
  return (
    <Appearance key={id} id={id}>
      {children}
    </Appearance>
  );
}
function Appearance({
  children,
  id,
}: {
  children: React.ReactNode;
  id: string;
}) {
  const [prefs, set] = useState(() => read(id));
  const priorKey = id + ":previous";
  const [previous, remember] = useState<Prefs | undefined>(() => {
    try {
      if (localStorage.getItem(priorKey)) return read(priorKey);
    } catch {}
    return undefined;
  });
  useLayoutEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => paint(prefs);
    const pause = () =>
      document.documentElement.toggleAttribute("data-paused", document.hidden);
    apply();
    pause();
    media.addEventListener("change", apply);
    document.addEventListener("visibilitychange", pause);
    return () => {
      media.removeEventListener("change", apply);
      document.removeEventListener("visibilitychange", pause);
    };
  }, [prefs]);
  function save(p: Prefs) {
    const changed = JSON.stringify(p) !== JSON.stringify(prefs);
    if (changed) remember(prefs);
    set(p);
    try {
      localStorage.setItem(id, JSON.stringify(p));
      if (changed) {
        try {
          localStorage.setItem(priorKey, JSON.stringify(prefs));
        } catch {}
      }
      return true;
    } catch {
      return false;
    }
  }
  return (
    <ctx.Provider value={{ prefs, previous, save }}>{children}</ctx.Provider>
  );
}
export function useTheme() {
  return useContext(ctx)!;
}
