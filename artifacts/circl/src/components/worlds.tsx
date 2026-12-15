import { useState, useRef, useEffect } from "react";
import { useTheme } from "./theme-provider";
import { Check, ArrowLeft, ArrowRight } from "lucide-react";
import { worlds, ids, levels, type World, type Quality } from "./world-config";
export function Scene({ id }: { id: World }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) =>
      node.toggleAttribute("data-offscreen", !entry.isIntersecting),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [id]);
  return (
    <div
      ref={ref}
      className="scene"
      data-scene={id}
      aria-hidden="true"
      key={id}
    >
      <img alt="" src={"/worlds/" + id + ".webp"} decoding="async" />
      <div className="weather">
        {Array.from({ length: 18 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 37) % 99) + "%",
              top: ((i * 29) % 97) + "%",
              animationDelay: -i * 0.73 + "s",
              animationDuration: (id === "district" ? 1.2 : 6) + (i % 4) + "s",
            }}
          />
        ))}
      </div>
    </div>
  );
}
export function Gallery() {
  const { world, quality, reduced, save } = useTheme();
  const [current, preview] = useState(world);
  const w = worlds[current];
  const step = (n: number) =>
    preview(ids[(ids.indexOf(current) + n + ids.length) % ids.length]);
  return (
    <section className="gallery" aria-label="Circl Worlds">
      <h2>Circl Worlds</h2>
      <div className="poster">
        <Scene id={current} />
        <div aria-live="polite">
          <strong>{w.name}</strong>
          <p>{w.description}</p>
        </div>
        <div className="flex gap-2">
          <button aria-label="Previous world" onClick={() => step(-1)}>
            <ArrowLeft size={18} />
          </button>
          <button aria-label="Next world" onClick={() => step(1)}>
            <ArrowRight size={18} />
          </button>
        </div>
      </div>
      <div className="choices">
        {ids.map((id) => (
          <button
            key={id}
            aria-label={"Preview " + worlds[id].name}
            aria-pressed={id === current}
            onClick={() => preview(id)}
          >
            <img alt="" src={"/worlds/" + id + ".webp"} />
          </button>
        ))}
      </div>
      <button
        className="action w-full"
        disabled={world === current}
        onClick={() => save({ world: current, palette: w.palette })}
      >
        {world === current ? (
          <>
            <Check size={17} />
            Current world
          </>
        ) : (
          "Apply " + w.name
        )}
      </button>
      <label>
        Visual quality
        <select
          value={quality}
          onChange={(e) => save({ quality: e.target.value as Quality })}
        >
          {levels.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
      </label>
      <label>
        Reduce motion
        <input
          type="checkbox"
          checked={reduced}
          onChange={(e) => save({ reduced: e.target.checked })}
        />
      </label>
    </section>
  );
}
