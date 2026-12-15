import { createContext, useContext, useLayoutEffect, useState } from "react";

import {
  worlds,
  levels,
  performanceLevel,
  type World,
  type Quality,
} from "./world-config";
import { useAuth } from "./auth-provider";

export const palettes = [
  "Violet",
  "Ocean",
  "Forest",
  "Sunset",
  "Rose",
  "Slate",
] as const;
type Palette = (typeof palettes)[number];
type Mode = "light" | "dark" | "system";
type Preferences = {
  theme: Mode;
  palette: Palette;
  world: World;
  quality: Quality;
  reduced: boolean;
};
const Context = createContext<
  | (Preferences & {
      save: (update: Partial<Preferences>) => void;
      setTheme: (v: Mode) => void;
      setPalette: (v: Palette) => void;
    })
  | null
>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const storageKey = "circl-appearance:" + (user?.id ?? "guest");
  return (
    <Appearance key={storageKey} storageKey={storageKey}>
      {children}
    </Appearance>
  );
}

function Appearance({
  children,
  storageKey,
}: {
  children: React.ReactNode;
  storageKey: string;
}) {
  const [prefs, setPrefs] = useState<Preferences>(() => {
    let saved: Partial<Preferences> = {};
    try {
      saved = JSON.parse(localStorage.getItem(storageKey) ?? "null") ?? {};
      if (!saved.theme)
        saved.theme = localStorage.getItem("vite-ui-theme") as Mode;
    } catch {}
    const mode = saved.theme;
    return {
      theme: mode === "light" || mode === "system" ? mode : "dark",
      world:
        saved.world && Object.hasOwn(worlds, saved.world)
          ? saved.world
          : "orbit",
      quality:
        saved.quality && levels.includes(saved.quality)
          ? saved.quality
          : "Auto",
      reduced: saved.reduced === true,
      palette:
        saved.palette && palettes.includes(saved.palette)
          ? saved.palette
          : "Violet",
    };
  });
  const level = performanceLevel(prefs.quality);
  const quiet = prefs.reduced || level === "Lite";
  useLayoutEffect(() => {
    const visibility = () =>
      document.documentElement.toggleAttribute("data-paused", document.hidden);
    visibility();
    document.addEventListener("visibilitychange", visibility);
    return () => document.removeEventListener("visibilitychange", visibility);
  }, []);
  useLayoutEffect(() => {
    const root = document.documentElement;
    const media = matchMedia("(prefers-color-scheme: dark)");
    function apply() {
      const dark =
        prefs.theme === "system" ? media.matches : prefs.theme === "dark";
      root.classList.toggle("dark", dark);
      root.classList.toggle("light", !dark);
      root.style.colorScheme = dark ? "dark" : "light";
      root.dataset.palette = prefs.palette;
      root.dataset.world = prefs.world;
      root.dataset.quality = level;
      root.toggleAttribute("data-quiet", quiet);
      root.style.setProperty("--art", "url(/worlds/" + prefs.world + ".webp)");
      root.style.setProperty("--curve", worlds[prefs.world].shape + "px");
      root.style.setProperty("--tempo", worlds[prefs.world].tempo + "ms");
    }
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [prefs, level, quiet]);
  function save(update: Partial<Preferences>) {
    const next = { ...prefs, ...update };
    setPrefs(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      /* Session-only when storage is unavailable. */
    }
  }
  return (
    <Context.Provider
      value={{
        ...prefs,
        save,
        setTheme: (theme) => save({ theme }),
        setPalette: (palette) => save({ palette }),
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function useTheme() {
  const value = useContext(Context);
  if (!value) throw Error("Missing ThemeProvider");
  return value;
}
