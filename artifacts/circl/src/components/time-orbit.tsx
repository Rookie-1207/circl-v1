export function TimeOrbit({
  windowMinutes,
  free,
  travel,
}: {
  windowMinutes: number;
  free: number;
  travel: number;
}) {
  const total = Math.max(windowMinutes, 1),
    usable = Math.max(0, Math.min(total, free));
  const arc = (usable * 100) / total;
  return (
    <div
      className="time-orbit"
      role="img"
      aria-label={
        windowMinutes
          ? usable +
            " usable minutes, " +
            travel +
            " minutes reserved for travel"
          : "Choose your free time"
      }
    >
      <svg viewBox="0 0 100 100" aria-hidden>
        <g fill="none" strokeWidth="6" transform="rotate(-90 50 50)">
          <circle cx="50" cy="50" r="41" stroke="currentColor" opacity=".16" />
          <circle
            cx="50"
            cy="50"
            r="41"
            stroke="var(--ember)"
            pathLength={100}
            strokeDasharray={
              Math.min(100, ((usable + travel) * 100) / total) + " 100"
            }
          />
          <circle
            cx="50"
            cy="50"
            r="41"
            stroke="currentColor"
            pathLength={100}
            strokeDasharray={arc + " 100"}
          />
          <circle
            cx="50"
            cy="50"
            r="49"
            stroke="currentColor"
            strokeWidth="2"
            strokeDasharray="1 6.7"
          />
        </g>
        {!windowMinutes && (
          <g fill="none" stroke="currentColor" strokeWidth="3">
            <circle cx="50" cy="50" r="26" />
            <path d="M50 30V50L64 58" />
            <circle cx="50" cy="9" r="5" fill="currentColor" />
          </g>
        )}
      </svg>
      {!!windowMinutes && (
        <strong>
          {usable}
          <small>MIN</small>
        </strong>
      )}
    </div>
  );
}
