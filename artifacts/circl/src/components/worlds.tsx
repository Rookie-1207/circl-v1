import { Check, Play } from "lucide-react";
import { usePrintMotion, revealPalette } from "./print-motion";
import { flushSync } from "react-dom";
import { memo, useState, useEffect, useLayoutEffect, useRef } from "react";
import { useTheme } from "./theme-provider";
import { dark, options, defaults, paint, type Prefs } from "./world-config";
export const Print = memo(function Print({
  interactive = false,
  cue,
  seed = 7,
  pose,
  style,
}: {
  interactive?: boolean;
  cue?: string;
  seed?: number;
  pose?: [number, number, number];
  style?: Prefs;
}) {
  const { prefs } = useTheme(),
    p = style ?? prefs;
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !window.IntersectionObserver) return;
    const io = new IntersectionObserver(([entry]) =>
      el.toggleAttribute("data-offscreen", !entry.isIntersecting),
    );
    io.observe(el);
    return () => io.disconnect();
  }, [p.intensity === 0]);
  usePrintMotion(
    ref,
    interactive &&
      !!p.intensity &&
      p.motion !== "Reduced" &&
      p.quality !== "Lite",
    p.graphic,
    cue,
  );
  if (!p.intensity) return null;
  const n = p.quality === "Lite" ? 10 : 22;
  const lines = Array.from({ length: n }, (_, i) => i);
  const [angle, spread, lift] = pose ?? [38, 35, 0];
  return (
    <svg
      ref={ref}
      className="print-art"
      data-responsive={interactive || undefined}
      viewBox="0 0 300 180"
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
    >
      <g key={p.graphic}>
        <g
          className={pose && "print-variation"}
          style={
            pose && p.graphic !== "Intersections"
              ? {
                  transformOrigin: "150px 90px",
                  transform: `rotate(${(angle - 38) * 0.12}deg) scale(${0.89 + spread / 400},${0.93 + lift / 250})`,
                }
              : undefined
          }
        >
          {p.graphic === "Intersections" &&
            [0, 1].map((k) => (
              <g
                key={k}
                className={pose && "print-pair"}
                style={{
                  transform: `translate(${150 + (k ? spread : -spread)}px,${90 + (k ? lift : -lift)}px) rotate(${k ? angle : -angle}deg)`,
                }}
                stroke={k ? "currentColor" : "var(--ink)"}
              >
                {lines.map((i) => (
                  <ellipse
                    key={i}
                    rx={45 + (i * 28) / n}
                    ry={16 + (70 * i) / n}
                  />
                ))}
              </g>
            ))}
          {p.graphic === "Orbit" &&
            lines.map((i) => (
              <g key={i} transform={"rotate(" + (i * 180) / n + " 150 90)"}>
                <ellipse cx="150" cy="90" rx="82" ry="40" />
                {i % 4 === 0 && (
                  <circle cx="232" cy="90" r="5" fill="currentColor" />
                )}
              </g>
            ))}
          {p.graphic === "Flow" &&
            lines.map((i) => (
              <path
                key={i}
                d={
                  "M0 " +
                  (30 + i * 5) +
                  " C100 " +
                  (260 - i * 9) +
                  " 180 " +
                  (-140 + i * 12) +
                  " 300 " +
                  (80 + i * 3)
                }
              />
            ))}
          {p.graphic === "Topology" &&
            lines.map((i) => (
              <rect
                key={i}
                x={86 + (47 * i) / n}
                y={26 + (47 * i) / n}
                width={128 - (94 * i) / n}
                height={128 - (94 * i) / n}
                transform={"rotate(" + (i * 90) / n + " 150 90)"}
              />
            ))}
          {p.graphic === "Topographical" &&
            [0, 1].map((k) =>
              lines.map((i) => {
                const r = 5 + (i * (k ? 50 : 69)) / n;
                const points = Array.from({ length: 96 }, (_, j) => {
                  const t = (j * Math.PI) / 48,
                    a =
                      r *
                      (1 +
                        0.14 * Math.sin(3 * t + seed + k + r * 0.012) +
                        0.09 * Math.cos(5 * t + k) +
                        0.035 * Math.sin(9 * t + seed));
                  return (
                    (96 + 133 * k + a * Math.cos(t)).toFixed(1) +
                    "," +
                    (88 + 14 * k + a * Math.sin(t)).toFixed(1)
                  );
                });
                return (
                  <path
                    key={i}
                    strokeWidth={i % 5 === 0 ? 2 : 0.8}
                    stroke={i % 5 ? "var(--ink)" : "currentColor"}
                    d={"M" + points.join("L") + "Z"}
                  />
                );
              }),
            )}
        </g>
      </g>
    </svg>
  );
});
export function Gallery() {
  const { prefs, previous, save } = useTheme(),
    [draft, set] = useState(prefs),
    [message, tell] = useState("");
  useLayoutEffect(() => {
    paint(draft);
    return () => paint(prefs);
  }, [draft, prefs]);
  function update(v: Partial<Prefs>) {
    tell("");
    set({ ...draft, ...v });
  }
  return (
    <section className="gallery">
      <div className="proof">
        <Print interactive style={draft} />
        <b>{draft.graphic}</b>
      </div>
      <fieldset>
        <legend>Material palette</legend>
        <div className="materials">
          {options.palette.map((m) => (
            <button
              key={m}
              aria-pressed={draft.palette === m && !draft.system}
              onClick={(event) =>
                revealPalette(event.currentTarget, () =>
                  flushSync(() =>
                    update({
                      palette: m,
                      system: false,
                      [dark(m) ? "dark" : "light"]: m,
                    }),
                  ),
                )
              }
            >
              {m}
            </button>
          ))}
        </div>
      </fieldset>
      <label>
        Follow system
        <input
          type="checkbox"
          checked={draft.system}
          onChange={(e) => update({ system: e.target.checked })}
        />
      </label>
      {Object.entries(options)
        .slice(1)
        .map(([key, list]) => (
          <label key={key}>
            {
              (
                {
                  graphic: "Graphic language",
                  surface: "Surface",
                  finish: "Accent finish",
                  motion: "Motion",
                  density: "Density",
                  quality: "Visual quality",
                } as Record<string, string>
              )[key]
            }
            <select
              value={draft[key as keyof typeof options]}
              onChange={(e) => update({ [key]: e.target.value })}
            >
              {list.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
      <label>
        Intensity {draft.intensity}%
        <input
          type="range"
          className="intensity-control"
          aria-label="Artwork intensity"
          aria-valuetext={draft.intensity + "%"}
          style={{ "--level": draft.intensity + "%" } as React.CSSProperties}
          min="0"
          max="100"
          value={draft.intensity}
          onChange={(e) => update({ intensity: Number(e.target.value) })}
        />
      </label>
      <div className="flex flex-wrap gap-3">
        <button
          className="action"
          onClick={() =>
            tell(
              save(draft)
                ? "Appearance saved"
                : "Applied for this session only",
            )
          }
        >
          Apply and save
        </button>
        <button onClick={() => update(prefs)}>Cancel</button>
        {previous && (
          <button
            onClick={() => {
              update(previous);
              tell("Previous look previewed. Apply to keep it.");
            }}
          >
            Previous look
          </button>
        )}
        <button onClick={() => update(defaults)}>Restore defaults</button>
      </div>
      {prefs.motion !== "Reduced" &&
        prefs.quality !== "Lite" &&
        !!prefs.intensity &&
        !!draft.intensity && (
          <button
            className="replay-opening"
            onClick={() => window.dispatchEvent(new Event("circl:replay"))}
          >
            <Play size={14} aria-hidden /> Replay opening
          </button>
        )}
      <p className="appearance-status" role="status">
        {message === "Appearance saved" && (
          <Check aria-hidden className="confirmation-mark size-4" />
        )}
        {message}
      </p>
    </section>
  );
}
