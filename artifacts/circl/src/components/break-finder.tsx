import { useRemember } from "@/hooks/visit";
import { TimeOrbit } from "./time-orbit";
import { useTimetable } from "./timetable";
import { useOutcome } from "./outcomes";
import { SoloBreak } from "./solo-break";
import { useState, useEffect, useRef } from "react";
import { Link, useSearch } from "wouter";
import { addMinutes, format, isSameDay } from "date-fns";
import { ChevronRight, Plus, X } from "lucide-react";
import { useListActivities, type Activity } from "@workspace/api-client-react";
import { PlanIcon } from "./plan-icon";

export const ideas = [
  { category: "coffee", title: "Meet for a snack" },
  { category: "study", title: "Quiet study sprint" },
  { category: "build", title: "Project feedback swap" },
];
const windows = [15, 30, 60, 90];

export function BreakFinder({ now, next }: { now: Date; next?: Activity }) {
  useEffect(() => {
    if (location.hash === "#timefit")
      document.getElementById("timefit")?.scrollIntoView();
  }, []);
  const instantLink = new URLSearchParams(useSearch()).get("instant") === "1";
  const [instant, setInstant] = useState(instantLink);
  const [slot, setSlot] = useRemember<{
    minutes: number;
    deadline: number;
  } | null>(
    instantLink ? "instant.slot" : "break.slot",
    instantLink ? { minutes: 30, deadline: Date.now() + 1800000 } : null,
  );
  const calendar = useTimetable(now);
  const [reserve, setReserve] = useRemember("walk.minutes", 10);
  const [walk, setWalk] = useRemember("walk.enabled", false);
  const minutes =
    !calendar.busy && slot && slot.deadline > +now ? slot.minutes : null;
  const end = new Date(
    Math.min(
      slot?.deadline ?? +now,
      calendar.next?.start ?? Infinity,
      next ? Date.parse(next.scheduledAt) : Infinity,
    ),
  );
  const finishBy = +end - (walk ? reserve * 60000 : 0);
  const available = Math.floor((finishBy - +now) / 60000);
  const [intent, setIntent] = useRemember("break.intent", "");
  const finish = new Date(finishBy).toISOString();
  const search = useListActivities(
    {
      instantOnly: instant || undefined,
      finishBy: finish,
      category: intent || undefined,
    },
    {
      query: {
        queryKey: ["campus-feed", "fit", finish, intent, instant],
        enabled: !!minutes && available > 0,
        refetchInterval: 30000,
        retry: (failures, error) =>
          failures === 0 && error instanceof TypeError,
        retryDelay: () => 250 + Math.random() * 750,
      },
    },
  );
  const fits = (search.data ?? []).filter(
    (p) => Date.parse(p.scheduledAt) > +now && available > 0,
  );
  const [clock, setClock] = useRemember("break.clock", "");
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
    <section id="timefit" className="break-card">
      <div className="flex gap-3 items-center">
        <TimeOrbit
          free={available}
          travel={walk && minutes ? reserve : 0}
          windowMinutes={
            minutes === -1
              ? Math.max(1, Math.floor((+end - +now) / 60000))
              : (minutes ?? 0)
          }
        />
        <div className="flex-1">
          <h2 className="font-display text-lg font-bold tracking-tight">
            Circl Now
          </h2>
          <p className="text-sm text-muted-foreground">
            {minutes
              ? "Free until " + until
              : calendar.busy
                ? "Class in progress"
                : "How long are you free?"}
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
      {calendar.busy ? (
        <p role="status" className="mt-4 rounded-xl bg-primary/10 p-3 text-sm">
          Busy until {format(calendar.until, "EEE h:mm a")}. Check your
          timetable if a class was cancelled.
        </p>
      ) : (
        calendar.next && (
          <p className="mt-3 text-sm text-primary font-medium break-words">
            {calendar.next.name} · {format(calendar.next.start, "EEE h:mm a")} ·{" "}
            {calendar.next.start - +now <= 7200000
              ? Math.max(
                  0,
                  Math.floor((calendar.next.start - +now) / 60000) -
                    (walk ? reserve : 0),
                ) +
                " min before " +
                (walk ? "leaving" : "class")
              : "up next"}
          </p>
        )
      )}
      {!calendar.busy && (
        <>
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
                        behavior:
                          document.documentElement.hasAttribute("data-quiet") ||
                          matchMedia("(prefers-reduced-motion: reduce)").matches
                            ? "instant"
                            : "smooth",
                      }),
                    );
                }}
              >
                {m === 60 ? "1 hr" : m + " min"}
              </button>
            ))}
          </div>
          <div className="constraints flex flex-wrap items-center justify-between gap-2 pt-3">
            <label className="text-sm font-medium">
              Back by{" "}
              <input
                type="time"
                className="rounded-xl bg-background border p-2 min-h-11"
                value={minutes === -1 ? clock : ""}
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
              {next && +end === Date.parse(next.scheduledAt) && (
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
                Keep {reserve} min to get to class
              </label>
              {walk && (
                <select
                  aria-label="Travel reserve"
                  className="rounded-lg bg-background border min-h-11 px-2 mb-2 block"
                  value={reserve}
                  onChange={(e) => setReserve(Number(e.target.value))}
                >
                  {[5, 10, 15, 20, 30].map((n) => (
                    <option key={n} value={n}>
                      {n} min walk
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                aria-pressed={instant}
                className="min-h-11 text-sm font-semibold rounded-xl px-3 block mb-2 border aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                onClick={() => setInstant(!instant)}
              >
                {instant ? "✓ Instant join only" : "Instant join only"}
              </button>
              <strong className="text-sm">
                {search.isError ? (
                  <button onClick={() => search.refetch()}>
                    Couldn’t check plans · Retry
                  </button>
                ) : search.isLoading ? (
                  "Checking your break…"
                ) : fits.length ? (
                  "Plans that fit"
                ) : instant ? (
                  "No instant places fit. Turn off the filter to include requests."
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
                          addMinutes(
                            new Date(p.scheduledAt),
                            p.durationMinutes!,
                          ),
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
                              (100 * p.durationMinutes! * 60000) /
                                (+end - +now) +
                              "%",
                          }}
                        />
                      </div>
                      <span className="block mt-1 text-xs font-medium text-primary">
                        {p.durationMinutes} min ·{" "}
                        {Math.floor(
                          (finishBy - Date.parse(p.scheduledAt)) / 60000,
                        ) - p.durationMinutes!}{" "}
                        min spare ·{" "}
                        {p.instant ? "Instant join" : "Host approval"}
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
              minutes
                ? finishBy
                : Math.min(
                    calendar.next?.start ?? Infinity,
                    next ? Date.parse(next.scheduledAt) : Infinity,
                  )
            }
          />
        </>
      )}
      {calendar.editor}
    </section>
  );
}
