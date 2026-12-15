export const palettes = {
  Forma: "F1EEE4 FAF8F0 282921 B34530 57564C CFCABD E4DFD2",
  Monolith: "151613 252720 F1EFE6 DADDCA BBBCB0 474A40 34362D",
  Cobalt: "232D83 303D96 F1F0E8 D7E8A9 DEDEF8 6771BB 3846A1",
  Mineral: "D8DFD1 EAF0E5 253B2E 355945 415546 A3B49F C7D1C2",
};
type Material = keyof typeof palettes;
export const options = {
  palette: Object.keys(palettes) as Material[],
  graphic: ["Intersections", "Orbit", "Flow", "Topology", "Topographical"],
  surface: ["Hybrid", "Editorial", "Sculptural"],
  finish: ["Original", "Cobalt", "Moss", "Amber"],
  motion: ["Subtle", "Full", "Reduced"],
  density: ["Comfortable", "Compact"],
  quality: ["Auto", "Immersive", "Balanced", "Lite"],
} as const;
export type Prefs = {
  [K in keyof typeof options]: (typeof options)[K][number];
} & { intensity: number; system: boolean; light: Material; dark: Material };
export const defaults: Prefs = {
  palette: "Forma",
  graphic: "Intersections",
  surface: "Hybrid",
  finish: "Original",
  motion: "Subtle",
  density: "Comfortable",
  quality: "Auto",
  intensity: 65,
  system: false,
  light: "Forma",
  dark: "Monolith",
};
export const dark = (m: Material) => m === "Monolith" || m === "Cobalt";
function hsl(hex: string) {
  const [r, g, b] = [0, 2, 4].map(
      (i) => parseInt(hex.slice(i, i + 2), 16) / 255,
    ),
    max = Math.max(r, g, b),
    d = max - Math.min(r, g, b),
    l = max - d / 2;
  const h = d
    ? max === r
      ? (g - b) / d
      : max === g
        ? (b - r) / d + 2
        : (r - g) / d + 4
    : 0;
  return [
    (360 + h * 60) % 360,
    (d ? d / (1 - Math.abs(2 * l - 1)) : 0) * 100 + "%",
    l * 100 + "%",
  ].join(" ");
}
export function paint(p: Prefs) {
  const m = p.system
    ? matchMedia("(prefers-color-scheme: dark)").matches
      ? p.dark
      : p.light
    : p.palette;
  const [background, card, foreground, a, mutedText, border, muted] =
      palettes[m].split(" "),
    night = dark(m);
  const primary = {
    Original: a,
    Cobalt: night ? "bddeff" : "232D83",
    Moss: night ? "c5ecab" : "285432",
    Amber: night ? "ffda91" : "804100",
  }[p.finish];
  const root = document.documentElement;
  const colors = {
    background,
    card,
    popover: card,
    foreground,
    "card-foreground": foreground,
    "popover-foreground": foreground,
    primary,
    ring: primary,
    "primary-foreground": night ? "151613" : "ffffff",
    muted,
    secondary: muted,
    accent: muted,
    "secondary-foreground": foreground,
    "accent-foreground": foreground,
    "muted-foreground": mutedText,
    border,
    input: border,
    destructive: night ? "ffb5ae" : "982a20",
    "destructive-foreground": night ? "151613" : "fffefa",
  };
  for (const [key, value] of Object.entries(colors))
    root.style.setProperty("--" + key, hsl(value));
  root.style.setProperty("--tone", hsl(background).split(" ")[0]);
  root.style.setProperty("--intensity", String(p.intensity / 100));
  root.style.setProperty("--tempo", p.motion === "Full" ? "330ms" : "170ms");
  root.classList.toggle("dark", night);
  root.classList.toggle("light", !night);
  root.style.colorScheme = night ? "dark" : "light";
  const low =
    navigator.hardwareConcurrency <= 2 ||
    (navigator as Navigator & { connection?: { saveData?: boolean } })
      .connection?.saveData;
  const quality =
    p.quality === "Auto" ? (low ? "Lite" : "Balanced") : p.quality;
  Object.assign(root.dataset, {
    material: m,
    graphic: p.graphic,
    surface: p.surface,
    density: p.density,
    motion: p.motion,
    quality,
  });
  root.toggleAttribute(
    "data-quiet",
    quality === "Lite" || p.motion === "Reduced",
  );
}
