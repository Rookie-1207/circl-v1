const symbols: Record<string, string> = {
  out: "M3 21h18M5 21V8l7-5 7 5v13M9 21v-9h6v9M12 8h.01",
  hang: "M3 4h14v10H9l-5 4v-4H3zM20 8h2v10h-3v3l-5-3h-3",
  shopping: "M4 8h16l1 13H3L4 8ZM8 10V6a4 4 0 0 1 8 0v4",
  events: "M3 5h18v16H3zM7 3v4m10-4v4M3 10h18M8 15l3 3 5-5",
  custom: "M4 20l1-5L17 3l4 4L9 19zM14 6l4 4",
  all: "M12 2 15 9 22 12 15 15 12 22 9 15 2 12 9 9Z",
  study: "M12 7Q8 3 2 5V18Q8 16 12 20Q16 16 22 18V5Q16 3 12 7V20",
  coffee:
    "M3 9H17V15A5 5 0 0 1 12 20H8A5 5 0 0 1 3 15ZM17 10H19A3 3 0 1 1 17 15M7 6Q5 5 7 3M12 6Q10 5 12 3",
  build: "M7 6 1 12 7 18M17 6 23 12 17 18M14 3 10 21",
  music:
    "M9 17V6L20 3V14M9 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 14a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  gym: "M2 10V14M5 6V18M19 6V18M22 10V14M5 12H19",
  sports:
    "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12H22M12 2V22M5 5Q14 12 5 19M19 5Q10 12 19 19",
  badminton:
    "M2 22 11 13M12 5C20-3 26 9 18 14S5 12 12 5ZM10 8 16 14M14 4 20 10",
  travel: "M2 12 22 2 12 22 10 14ZM10 14 22 2",
  running: "M2 13H7L10 4 14 20 17 11H22",
  movies: "M3 5H21V19H3ZM10 9 15 12 10 15Z",
  gaming:
    "M8 6H16Q21 6 22 18Q21 22 16 16H8Q3 22 2 18Q3 6 8 6ZM6 11H10M8 9V13M16 12H16.5M18 10H18.5",
};
export function Glyph({ category }: { category: string }) {
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
      strokeLinecap="round"
      fill="none"
      aria-hidden
    >
      <path
        d={Object.hasOwn(symbols, category) ? symbols[category] : symbols.all}
      />
    </svg>
  );
}
export function PlanIcon({ category }: { category: string }) {
  return (
    <span className="plan-icon" data-kind={category}>
      <Glyph category={category} />
    </span>
  );
}
