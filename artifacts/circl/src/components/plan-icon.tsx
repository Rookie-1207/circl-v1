import {
  BookOpen,
  Coffee,
  Music,
  Code2,
  Dumbbell,
  Orbit,
  Gamepad2,
  Ticket,
  Sun,
} from "lucide-react";
export function PlanIcon({ category }: { category: string }) {
  const options: Record<string, [typeof Sun, string, string]> = {
    study: [BookOpen, "#eae4ff", "#6443bc"],
    coffee: [Coffee, "#ffead8", "#b55724"],
    music: [Music, "#ffe0ee", "#b43668"],
    build: [Code2, "#dcedff", "#3265a3"],
    gym: [Dumbbell, "#fff1c4", "#9b6813"],
    movies: [Ticket, "#ffdfe1", "#af3542"],
    gaming: [Gamepad2, "#e2ecff", "#415bad"],
    badminton: [Orbit, "#d6f5e9", "#137f65"],
  };
  const [Icon, bg, color] = (Object.hasOwn(options, category)
    ? options[category]
    : undefined) ?? [Sun, "#fff0ce", "#995d11"];
  return (
    <span className="plan-icon" style={{ background: bg, color }}>
      <Icon size={23} />
    </span>
  );
}
