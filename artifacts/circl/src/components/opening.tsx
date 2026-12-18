import { useLayoutEffect, useRef, useState } from "react";
import { useAuth } from "./auth-provider";
import { useTheme } from "./theme-provider";

const seen = "circl:intro-seen";
const turns = Array.from({ length: 21 }, (_, i) => i);
const radians = Math.PI / 180;

function firstVisit() {
  if (
    !["/", "/login", "/dashboard"].includes(location.pathname) ||
    location.hash ||
    location.search
  )
    return false;
  try {
    return !sessionStorage.getItem(seen);
  } catch {
    return true;
  }
}

export function Opening() {
  const { isLoading } = useAuth();
  const { prefs } = useTheme();
  const [open, setOpen] = useState(firstVisit);
  const ref = useRef<HTMLButtonElement>(null);
  const full = prefs.motion === "Full";
  useLayoutEffect(() => {
    const replay = () => setOpen(true);
    window.addEventListener("circl:replay", replay);
    return () => window.removeEventListener("circl:replay", replay);
  }, []);
  useLayoutEffect(() => {
    const el = ref.current;
    if (isLoading || !open) return;
    if (!el) {
      setOpen(false);
      return;
    }
    const close = () => setOpen(false);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const frame = requestAnimationFrame(() => {
      if (
        reduce.matches ||
        document.documentElement.hasAttribute("data-quiet") ||
        !prefs.intensity
      )
        close();
    });
    try {
      sessionStorage.setItem(seen, "1");
    } catch {}
    const timer = window.setTimeout(close, full ? 3100 : 2600);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Tab") close();
    };
    window.addEventListener("keydown", key);
    reduce.addEventListener("change", close);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", key);
      reduce.removeEventListener("change", close);
    };
  }, [open, isLoading, full, prefs.intensity]);
  if (
    !open ||
    isLoading ||
    prefs.motion === "Reduced" ||
    prefs.quality === "Lite" ||
    !prefs.intensity
  )
    return null;

  return (
    <button
      ref={ref}
      className="opening"
      aria-label="Skip Circl introduction"
      onClick={() => setOpen(false)}
      onAnimationEnd={(e) => {
        if (e.animationName === "open-aperture") setOpen(false);
      }}
    >
      <svg
        className="sky"
        viewBox="-250 -360 500 720"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        aria-hidden="true"
      >
        <g stroke="currentColor" strokeWidth=".65">
          {turns.map((i) => (
            <ellipse
              key={i}
              rx={254 + i * 6}
              ry={190 + i * 8}
              transform={`rotate(${-38 + i * 0.6})`}
              opacity={0.12 + i * 0.009}
            />
          ))}
        </g>
        <g className="sky-orbit">
          <circle
            r="310"
            stroke="currentColor"
            strokeOpacity=".5"
            strokeDasharray="1 7"
          />
          {[10, 54, 110, 221, 304].map((a) => (
            <circle
              key={a}
              fill="currentColor"
              cx={310 * Math.cos(a * radians)}
              cy={310 * Math.sin(a * radians)}
              r={a === 54 ? 5 : 2.6}
            />
          ))}
        </g>
      </svg>
      <span className="opening-lockup" aria-hidden="true">
        <svg
          className="opening-mark"
          viewBox="-120 -86 240 172"
          fill="none"
          stroke="currentColor"
        >
          {[-1, 1].map((side) => (
            <g
              key={side}
              className="opening-wheel"
              style={{ "--side": side } as React.CSSProperties}
            >
              {turns.map((i) => (
                <ellipse
                  key={i}
                  className="opening-line"
                  rx="37.5"
                  ry="57.5"
                  style={
                    {
                      "--twist": (i - 10) * side * 8 + "deg",
                      "--depth": (i - 10) * side * 3 + "px",
                    } as React.CSSProperties
                  }
                />
              ))}
              <ellipse
                className="opening-ring"
                rx="37.5"
                ry="57.5"
                strokeWidth="9"
                pathLength="1"
              />
            </g>
          ))}
        </svg>
        <span className="wordmark">
          {Array.from("Circl", (c, i) => (
            <span key={i} style={{ animationDelay: 0.68 + i * 0.065 + "s" }}>
              {c}
            </span>
          ))}
        </span>
        <span className="opening-linecopy">Find your people.</span>
      </span>
      <span className="opening-skip" aria-hidden="true">
        Tap to skip
      </span>
    </button>
  );
}
