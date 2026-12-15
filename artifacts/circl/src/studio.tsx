import { useState } from "react";
import "./studio.css";
const concepts = ["orbit", "district", "zen"];
const plans = [
  ["Coffee on the steps", 12],
  ["Sketch exchange", 24],
  ["Build a prototype", 45],
] as const;
export default function Studio() {
  const id = location.pathname.split("/").pop() || "orbit";
  const view = concepts.includes(id) ? id : "orbit";
  const [free, set] = useState(30),
    [browse, open] = useState(false),
    [detail, show] = useState("");
  return (
    <main className={"concept " + view}>
      <header>Synthetic preview · {view}</header>
      <div
        className="demoScene"
        style={{ backgroundImage: "url(/worlds/" + view + ".webp)" }}
      />
      <article key={String(browse)}>
        <h1>
          {browse
            ? "Fits your break"
            : view === "district"
              ? "Campus signal"
              : view === "zen"
                ? "Your quiet hour"
                : "Your next orbit"}
        </h1>
        {view === "district" ? (
          <progress max={60} value={free} />
        ) : view === "zen" ? (
          <input
            aria-label="Free minutes"
            type="range"
            min={10}
            max={60}
            value={free}
            onChange={(e) => set(Number(e.target.value))}
          />
        ) : (
          <div
            className="dial"
            style={{
              background: "conic-gradient(#c9baff " + free * 6 + "deg,#fff3 0)",
            }}
          >
            <span>{free}m</span>
          </div>
        )}
        <p>TimeFit · {free} minutes</p>
        <div>
          {[15, 30, 60].map((m) => (
            <button
              key={m}
              aria-pressed={free === m}
              onClick={() => {
                set(m);
                show("");
              }}
            >
              {m} min
            </button>
          ))}
        </div>
        {browse ? (
          plans
            .filter(([, t]) => t <= free)
            .map(([name, t]) => (
              <button
                className="sample"
                key={name}
                onClick={() => show(name === detail ? "" : name)}
              >
                {name} · {t}m{" "}
                {detail === name ? (
                  <p>Library steps · {free - t} min left afterwards</p>
                ) : (
                  "+"
                )}
              </button>
            ))
        ) : (
          <button className="sample" onClick={() => open(true)}>
            Explore activities →
          </button>
        )}
      </article>
      <footer>
        {concepts.map((c) => (
          <a href={"/studio/" + c} key={c}>
            {c}
          </a>
        ))}
      </footer>
      <nav>
        <button aria-pressed={!browse} onClick={() => open(false)}>
          Home
        </button>
        <button aria-pressed={browse} onClick={() => open(true)}>
          Activities
        </button>
      </nav>
    </main>
  );
}
