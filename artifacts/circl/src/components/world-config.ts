export const worlds = {
  orbit: {
    name: "Interstellar",
    description: "Drifting stars · lunar violet",
    palette: "Violet",
    shape: 26,
    tempo: 320,
  },
  district: {
    name: "Neon District",
    description: "Midnight rain · electric blue",
    palette: "Ocean",
    shape: 10,
    tempo: 210,
  },
  zen: {
    name: "Moon Garden",
    description: "Falling leaves · jade mist",
    palette: "Forest",
    shape: 32,
    tempo: 390,
  },
  glow: {
    name: "Afterglow",
    description: "Coastal haze · sunlit amber",
    palette: "Sunset",
    shape: 22,
    tempo: 340,
  },
} as const;
export type World = keyof typeof worlds;
export const ids = Object.keys(worlds) as World[];
export const levels = ["Auto", "Immersive", "Balanced", "Lite"] as const;
export type Quality = (typeof levels)[number];
export function performanceLevel(q: Quality) {
  if (q !== "Auto") return q;
  const device = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  return device.connection?.saveData ||
    (device.deviceMemory ?? 8) <= 2 ||
    device.hardwareConcurrency <= 2
    ? "Lite"
    : "Balanced";
}
