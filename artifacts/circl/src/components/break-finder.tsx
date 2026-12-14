import { useOutcome } from "./outcomes";
import { SoloBreak } from "./solo-break";
import { useState, useEffect, useRef } from "react";
import { Link } from "wouter";
import { addMinutes, format, isSameDay } from "date-fns";
import { ChevronRight, Plus, Timer, X } from "lucide-react";
import { useListActivities, type Activity } from "@workspace/api-client-react";
import { PlanIcon } from "./plan-icon";

export const ideas = [
  { category: "coffee", title: "Meet for a snack" },
  { category: "study", title: "Quiet study sprint" },
  { category: "build", title: "Project feedback swap" },
];
const windows = [30, 60, 90, 120];

export function BreakFinder({ now, next }: { now: Date; next?: Activity }) {
  const [slot, setSlot] = useState<{
    minutes: number;
    deadline: number;
  } | null>(null);
  const [walk, setWalk] = useState(false);
  const minutes = slot && slot.deadline > +now ? slot.minutes : null;
  const end = new Date(
    Math.min(
      slot?.deadline ?? +now,
      next ? Date.parse(next.scheduledAt) : Infinity,
    ),
  );
  const finishBy = +end - (walk ? 10 * 60000 : 0);
  const available = Math.floor((finishBy - +now) / 60000);
  const [intent, setIntent] = useState("");
  const finish = new Date(finishBy).toISOString();
  const search = useListActivities(
    { finishBy: finish, category: intent || undefined },
    {
      query: {
        queryKey: ["campus-feed", "fit", finish, intent],
        enabled: !!minutes && available > 0,
        refetchInterval: 30000,
      },
    },
  );
  const fits = (search.data ?? []).filter(
    (p) => Date.parse(p.scheduledAt) > +now && available > 0,
  );
  const [clock, setClock] = useState("");
  const { record } = useOutcome();
  const results = useRef<HTMLDivElement>(null);
  const first = fits[0]?.id;
  useEffect(() => {
    if (!first || !results.current || !minutes) return;
    record("displayed");
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        record("viewed");
        observer.disconnect();
      }
    });
    observer.observe(results.current);
    return () => observer.disconnect();
  }, [first, finish, intent, minutes]);
  const until = format(end, isSameDay(now, end) ? "h:mm a" : "EEE h:mm a");
  return (
    <section className="break-card">
      <div className="flex gap-3 items-center">
        <span className="break-clock">
          <Timer size={24} />
        </span>
        <div className="flex-1">
          <h2 className="font-display text-lg font-bold tracking-tight">
            Circl Now
          </h2>
          <p className="text-sm text-muted-foreground">
            {minutes ? "Free until " + until : "How long are you free?"}
          </p>
        </div>
        {minutes && (
          <button
            className="size-11 grid place-items-center"
            aria-label="Close break finder"
            onClick={() => {
              setClock("");
              setSlot(null);
            }}
          >
            <X size={18} />
          </button>
        )}
      </div>
      <div className="break-times" role="group" aria-label="Time free now">
        {windows.map((m) => (
          <button
            key={m}
            aria-pressed={minutes === m}
            onClick={(e) => {
              const deadline = Math.min(
                Date.now() + m * 60000,
                next ? Date.parse(next.scheduledAt) : Infinity,
              );
              setClock("");
              setSlot({ minutes: m, deadline });
              const card = e.currentTarget.closest("section");
              if (window.innerWidth < 640 && card)
                requestAnimationFrame(() =>
                  card.scrollIntoView({
                    block: "start",
                    behavior: matchMedia("(prefers-reduced-motion: reduce)")
                      .matches
                      ? "instant"
                      : "smooth",
                  }),
                );
            }}
          >
            {m === 30 ? "30 min" : m === 90 ? "90 min" : m / 60 + " hr"}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between gap-2 pt-3">
        <label className="text-sm font-medium">
          Back by{" "}
          <input
            type="time"
            className="rounded-xl bg-background border p-2 min-h-11"
            value={clock}
            onChange={(e) => {
              const value = e.target.value;
              setClock(value);
              if (!value) {
                setSlot(null);
                return;
              }
              const [h, m] = value.split(":").map(Number);
              const d = new Date();
              d.setHours(h, m, 0, 0);
              if (+d <= Date.now()) d.setDate(d.getDate() + 1);
              setSlot({ minutes: -1, deadline: +d });
            }}
          />
        </label>
        <select
          aria-label="Private intention"
          value={intent}
          onChange={(e) => setIntent(e.target.value)}
          className="rounded-xl bg-background border px-2 min-h-11 text-sm"
        >
          <option value="">Anything</option>
          <option value="study">Study</option>
          <option value="coffee">Coffee</option>
          <option value="build">Projects</option>
          <option value="sports">Sports</option>
        </select>
      </div>
      {minutes && (
        <div aria-live="polite" key={minutes} className="break-results">
          {next && slot?.deadline === Date.parse(next.scheduledAt) && (
            <p className="text-xs mb-3">
              Stops at your next plan, {next?.title}.
            </p>
          )}
          <label className="flex items-center gap-2 text-sm min-h-11 mb-2">
            <input
              type="checkbox"
              className="size-5 accent-primary"
              checked={walk}
              onChange={(e) => setWalk(e.target.checked)}
            />
            Keep 10 min to get to class
          </label>
          <strong className="text-sm">
            {search.isError ? (
              <button onClick={() => search.refetch()}>
                Couldn’t check plans · Retry
              </button>
            ) : search.isLoading ? (
              "Checking your break…"
            ) : fits.length ? (
              "Plans that fit"
            ) : (
              "No open plans fit this break yet."
            )}
          </strong>
          <div ref={results}>
            {fits.slice(0, 3).map((p) => (
              <Link
                key={p.id}
                onClick={() => record("selected")}
                href={"/happening-now?plan=" + p.id}
                className="flex items-center gap-3 py-3"
              >
                <PlanIcon category={p.category} />
                <div className="flex-1 min-w-0">
                  <b className="block truncate text-sm">{p.title}</b>
                  <span className="block text-xs text-muted-foreground truncate">
                    {format(new Date(p.scheduledAt), "h:mm")}–
                    {format(
                      addMinutes(new Date(p.scheduledAt), p.durationMinutes!),
                      "h:mm a",
                    )}{" "}
                    · {p.location}
                  </span>
                  <div
                    aria-hidden
                    className="mt-2 h-1.5 overflow-hidden rounded-full bg-primary/10"
                  >
                    <div
                      className="h-full bg-primary rounded-full"
                      style={{
                        marginLeft:
                          (100 * (Date.parse(p.scheduledAt) - +now)) /
                            (+end - +now) +
                          "%",
                        width:
                          (100 * p.durationMinutes! * 60000) / (+end - +now) +
                          "%",
                      }}
                    />
                  </div>
                  <span className="block mt-1 text-xs font-medium text-primary">
                    {p.durationMinutes} min ·{" "}
                    {Math.floor(
                      (finishBy - Date.parse(p.scheduledAt)) / 60000,
                    ) - p.durationMinutes!}{" "}
                    min left after
                  </span>
                </div>
                <ChevronRight size={18} />
              </Link>
            ))}
          </div>
          {available >= 15 ? (
            <div className="mt-3">
              <p className="text-xs font-semibold text-muted-foreground mb-2">
                Start your own in 5 minutes
              </p>
              {ideas.map((i) => (
                <Link
                  className="flex items-center gap-3 min-h-12 font-medium text-sm"
                  key={i.category}
                  href={
                    "/happening-now?create=1&idea=" +
                    i.category +
                    "&until=" +
                    finishBy
                  }
                >
                  <PlanIcon category={i.category} />
                  {i.title}
                  <Plus className="ml-auto text-primary" size={17} />
                </Link>
              ))}
            </div>
          ) : (
            <Link
              className="block py-3 text-primary text-sm"
              href="/happening-now"
            >
              Explore later plans →
            </Link>
          )}
        </div>
      )}
      <SoloBreak
        deadline={
          minutes ? finishBy : next ? Date.parse(next.scheduledAt) : undefined
        }
      />
    </section>
  );
}
