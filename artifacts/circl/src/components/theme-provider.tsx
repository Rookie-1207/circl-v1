import { createContext, useContext, useLayoutEffect, useState } from "react";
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
type Preferences = { theme: Mode; palette: Palette };
const Context = createContext<
  | (Preferences & {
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
    } catch {}
    const mode = saved.theme ?? localStorage.getItem("vite-ui-theme");
    return {
      theme: mode === "light" || mode === "dark" ? mode : "system",
      palette:
        saved.palette && palettes.includes(saved.palette)
          ? saved.palette
          : "Violet",
    };
  });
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
    }
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [prefs]);
  function save(update: Partial<Preferences>) {
    const next = { ...prefs, ...update };
    setPrefs(next);
    localStorage.setItem(storageKey, JSON.stringify(next));
  }
  return (
    <Context.Provider
      value={{
        ...prefs,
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
