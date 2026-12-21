import { useTheme } from "./theme-provider";

// Small two-ink illustrations for the moments before a campus has activity.
export function CampusPrint({
  scene,
}: {
  scene: "discover" | "plans" | "circle" | "inbox";
}) {
  const { prefs } = useTheme();
  if (!prefs.intensity) return null;
  const paper = "hsl(var(--background))";
  return (
    <svg
      className="campus-print"
      aria-hidden="true"
      viewBox="0 0 216 120"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g className="print-sun" stroke="var(--accent-ink)" strokeWidth="1.1">
        {Array.from({ length: 17 }, (_, i) => {
          const y = i * 4 - 32,
            x = Math.sqrt(34 ** 2 - y ** 2);
          return <path key={i} d={`M${131 - x} ${50 + y}h${2 * x}`} />;
        })}
      </g>
      <path d="M14 97h188M37 102h39m47 0h58M88 107h49" opacity=".45" />
      <path
        className="print-trail"
        strokeDasharray="2 5"
        d="M18 80C52 77 66 18 34 30S78 97 107 60S173 16 198 57"
      />
      <g className="print-subject" fill={paper}>
        {scene === "plans" && (
          <>
            <path d="M55 48l35-10 34 10 35-10v50l-35 9-34-9-35 9z" />
            <path
              d="M90 38v50m34-40v49M55 71l35-11 34 15 35-9M73 43v22l17 12 17-9v24M140 71v21"
              opacity=".5"
              fill="none"
            />
            <g className="map-marker">
              <path
                fill="var(--accent-ink)"
                stroke="var(--accent-ink)"
                d="M114 66c-5-7-16-18-16-29a16 16 0 1 1 32 0c0 11-11 22-16 29Z"
              />
              <circle cx="114" cy="37" r="6" stroke="none" />
            </g>
          </>
        )}
        {scene === "circle" &&
          [0, 1].map((i) => (
            <g
              key={i}
              transform={i ? "translate(214 0) scale(-1 1)" : undefined}
            >
              <path d="M56 68H45c-14 0-9 17 14 17M53 61h49c0 22-8 32-25 32S53 83 53 61Z" />
              <path d="M45 93h65l-8 4H53zM56 70h43M58 74h40" />
              <path
                className="cup-steam"
                d="M74 54c-14-15 15-18 0-34m10 34c-8-9 8-14 5-23"
                stroke="var(--accent-ink)"
                fill="none"
              />
            </g>
          ))}
        {scene === "inbox" && (
          <>
            <path d="M62 57l46-35 46 35v40H62z" />
            <path
              className="note-paper"
              d="M77 76V38h62v38M88 48h40M88 55h32M88 62h20"
            />
            <path d="M62 57l46 25 46-25v40H62zM62 97l37-20m55 20-37-20" />
            <circle
              cx="108"
              cy="81"
              r="7"
              fill="var(--accent-ink)"
              stroke="none"
            />
          </>
        )}
        {scene === "discover" && (
          <>
            <path d="M99 68L74 97m25-29 21 29M99 68v29" />
            <g className="scope">
              <g transform="rotate(-24 99 61)">
                <path d="M52 57h26v9H52zM74 52l80-7v33l-80-7z" />
                <path d="M83 52v19m4-20v21m50-25v29M48 54h5v15h-5z" />
                <rect
                  x="148"
                  y="42"
                  width="9"
                  height="39"
                  rx="2"
                  fill="var(--accent-ink)"
                />
              </g>
            </g>
            <circle cx="99" cy="68" r="6" />
          </>
        )}
      </g>
    </svg>
  );
}
