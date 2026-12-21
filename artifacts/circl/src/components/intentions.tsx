import { useRemember } from "@/hooks/visit";
import { useState, useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { customFetch, type Activity } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Print } from "./worlds";
import { Glyph } from "./plan-icon";
import { format, addDays, startOfDay } from "date-fns";
const kinds = {
  coffee: "Food & coffee",
  movies: "Movies",
  sports: "Sports",
  travel: "Travel",
  study: "Study",
  build: "Projects & hackathons",
  out: "Going out",
  gym: "Fitness",
  hang: "Hang out",
  shopping: "Shopping",
  events: "Campus events",
  custom: "Something else",
};
type Kind = keyof typeof kinds;
// Each activity bends the same pair of contours differently.
// Angle, separation from centre, opposing vertical offset.
const poses: Record<Kind, [number, number, number]> = {
  coffee: [38, 35, 0],
  movies: [90, 53, 0],
  sports: [0, 28, 0],
  travel: [58, 48, -18],
  study: [-22, 51, 2],
  build: [45, 49, 13],
  out: [72, 30, -15],
  gym: [-60, 60, 0],
  hang: [18, 26, 4],
  shopping: [-10, 54, -4],
  events: [-44, 39, -10],
  custom: [-72, 29, 12],
};
const examples: Record<Kind, string> = {
  coffee: "Tea between classes?",
  movies: "Catch a late show?",
  sports: "A quick game?",
  travel: "Share a ride?",
  study: "Review notes together?",
  build: "Hackathon team?",
  out: "Explore a new café?",
  gym: "Running partner?",
  hang: "Walk around campus?",
  shopping: "Split a grocery run?",
  events: "Open mic night?",
  custom: "Your idea?",
};
type Signal = {
  id: number;
  owner: number;
  name: string;
  category: Kind;
  party: string;
  starts: string;
  ends: string;
  note: string;
  audience: string;
  status: string | null;
};
function period(when: string, date: string) {
  const now = new Date(),
    day = startOfDay(now);
  const sat = addDays(day, now.getDay() === 0 ? -1 : 6 - now.getDay());
  let starts = +now,
    ends = +now + 7 * 86400000;
  if (when === "Right now") ends = starts + 7200000;
  if (when === "Today") ends = +addDays(day, 1);
  if (when === "This weekend") {
    starts = Math.max(starts, +sat);
    ends = +addDays(sat, 2);
  }
  if (when === "Pick a time") {
    starts = Date.parse(date);
    ends = starts + 7200000;
  }
  return { starts, ends };
}
export function Intentions({ plans }: { plans: Activity[] }) {
  const [category, choose] = useRemember<Kind>("home.kind", "coffee"),
    [party, size] = useRemember("home.party", "Either"),
    [when, time] = useRemember("home.when", "Today"),
    [date, pick] = useRemember("home.time", ""),
    [note, describe] = useRemember("home.note", ""),
    [audience, share] = useRemember("home.audience", "Campus"),
    [more, expand] = useRemember("home.more", false);
  const [results, show] = useState<Signal[] | null>(null),
    [pending, wait] = useState(""),
    [message, tell] = useState(""),
    [clock, tick] = useState(Date.now);
  const busy = Boolean(pending);
  const client = useQueryClient();
  const own = useQuery({
    queryKey: ["own-signal"],
    queryFn: () => customFetch<{ mine: Signal | null }>("/api/signals/me"),
  });
  const mine = own.data?.mine;
  useEffect(() => {
    const t = setInterval(
      () => tick(Date.now()),
      results?.length ? 1000 : 30000,
    );
    return () => clearInterval(t);
  }, [results]);
  useEffect(() => {
    if (!results) return;
    const t = setTimeout(() => {
      show(null);
      tell("Search again for current availability.");
    }, 30000);
    return () => clearTimeout(t);
  }, [results]);
  const window = period(when, date);
  const valid =
    window.starts < window.ends &&
    window.ends > clock &&
    (when !== "Pick a time" || window.starts > clock);
  const common = { category, party, ...window };
  const matches = plans.filter(
    (a) =>
      (a.category === category ||
        (category === "sports" && a.category === "badminton")) &&
      Date.parse(a.scheduledAt) >= window.starts &&
      Date.parse(a.scheduledAt) < window.ends,
  );
  async function run(action: string, s?: Signal) {
    wait(action);
    tell("");
    try {
      const post = <T,>(route: string, data: unknown) =>
        customFetch<T>("/api/" + route, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
      if (action === "search") {
        const found = await post<Signal[]>("signals/search", common);
        const terms = note
          .toLowerCase()
          .split(/\s+/)
          .filter((t) => t.length >= 3);
        const hits = (s: Signal) =>
          terms.filter((t) => s.note.toLowerCase().includes(t)).length;
        show(found.sort((a, b) => hits(b) - hits(a)));
        requestAnimationFrame(() =>
          document
            .querySelector(".intersections")
            ?.scrollIntoView({ block: "nearest" }),
        );
      }
      if (action === "save") {
        await post("signals", {
          ...common,
          note,
          audience,
          previous: mine?.id ?? null,
        });
        tell("Signal published");
        await own.refetch();
      }
      if (action === "remove") {
        await customFetch("/api/signals/" + mine?.id, { method: "DELETE" });
        tell("Signal withdrawn");
        await own.refetch();
      }
      if (s) {
        await post("connections", {
          action: "connect",
          toUserId: s.owner,
          signalId: s.id,
        });
        tell("Interest sent");
        show(
          (old) =>
            old?.map((x) =>
              x.id === s.id ? { ...x, status: "pending" } : x,
            ) ?? null,
        );
        client.invalidateQueries({ queryKey: ["/api/connections"] });
      }
    } catch {
      tell(
        action === "save"
          ? "Couldn’t publish. Check profile discovery, time and posting limits."
          : "Couldn’t complete this action. Refresh and try again.",
      );
      if (action === "search") show(null);
      if (action === "save") await own.refetch();
    } finally {
      wait("");
    }
  }
  const hour = new Date(clock).getHours();
  const pose = useMemo<[number, number, number]>(
    () => [
      poses[category][0] + Math.round(5 * Math.sin((hour * Math.PI) / 12)),
      poses[category][1],
      poses[category][2],
    ],
    [category, hour],
  );
  const visible = results?.filter((r) => Date.parse(r.ends) > clock);
  return (
    <section className="intent">
      <div className="titleplate">
        <div>
          <h1>
            What’s the
            <br />
            <em>plan?</em>
          </h1>
          <p>
            {when !== "Today"
              ? "Find someone to go with."
              : hour < 12
                ? "Who’s free this morning?"
                : hour < 17
                  ? "Who’s free this afternoon?"
                  : "Who’s free tonight?"}
          </p>
        </div>
        <Print
          interactive
          cue={category}
          pose={pose}
          seed={Object.keys(kinds).indexOf(category) + 6}
        />
      </div>
      <fieldset disabled={busy} onChange={() => show(null)}>
        <div className="kinds">
          {(Object.keys(kinds) as Kind[]).map((id, i) =>
            i < 5 || more || id === category ? (
              <button
                key={id}
                aria-pressed={category === id}
                onClick={() => {
                  choose(id);
                  show(null);
                }}
              >
                <Glyph category={id} />
                {kinds[id]}
              </button>
            ) : null,
          )}
          <button aria-expanded={more} onClick={() => expand(!more)}>
            <svg
              width="21"
              height="21"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M4 12H20" />
              {!more && <path d="M12 4V20" />}
            </svg>
            {more ? "Less" : "More"}
          </button>
        </div>
        <input
          className="wish"
          aria-label="Specific intention"
          value={note}
          maxLength={140}
          onChange={(e) => describe(e.target.value)}
          placeholder={examples[category] + " (optional)"}
        />
        <div className="pair">
          <label>
            When
            <select value={when} onChange={(e) => time(e.target.value)}>
              {[
                "Today",
                "Right now",
                "This weekend",
                "Pick a time",
                "Flexible",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Company
            <select value={party} onChange={(e) => size(e.target.value)}>
              {["Either", "One person", "Small group"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        </div>
        {when === "Pick a time" && (
          <input
            aria-label="Start of two-hour window"
            type="datetime-local"
            value={date}
            onChange={(e) => pick(e.target.value)}
          />
        )}
        {!valid && (
          <p className="text-sm text-muted-foreground" role="status">
            Choose a future time to find people.
          </p>
        )}
        <button
          className="action w-full"
          aria-busy={pending === "search"}
          disabled={!valid}
          onClick={() => run("search")}
        >
          {pending === "search" ? (
            "Finding people…"
          ) : (
            <>
              Find my people <span aria-hidden="true">→</span>
            </>
          )}
        </button>
        <div className="intent-links">
          <button onClick={() => expandPanel()} aria-controls="publish">
            {mine ? "Manage Signal" : "Post a Signal"}
          </button>
          <Link
            href={
              "/happening-now?create=1&kind=" +
              category +
              (party === "One person" ? "&solo=1" : "")
            }
          >
            Start a plan ↗
          </Link>
        </div>
      </fieldset>
      <details id="publish" className="publisher">
        <summary>Signal details</summary>
        {mine && (
          <p>
            {Date.parse(mine.ends) <= clock ? "Expired" : "Active"} ·{" "}
            {kinds[mine.category]} · {mine.note} · {mine.party} ·{" "}
            {mine.audience} · until{" "}
            {format(Date.parse(mine.ends), "EEE d MMM HH:mm")}
          </p>
        )}
        <p>
          Share the choices above until{" "}
          {valid
            ? format(window.ends, "EEE d MMM HH:mm")
            : "you select a valid time"}
          . Leave out private locations. Enable discovery in{" "}
          <Link href="/settings#directory">Settings</Link>.
        </p>
        <label>
          Visible to{" "}
          <select value={audience} onChange={(e) => share(e.target.value)}>
            <option>Campus</option>
            <option>Circle</option>
          </select>
        </label>
        {mine && (
          <p>
            Replacing or withdrawing clears pending interest in this Signal.
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <button
            disabled={busy || !valid || !own.data}
            className="action"
            onClick={() => run("save")}
          >
            {mine ? "Replace Signal" : "Publish Signal"}
          </button>
          {mine && (
            <button disabled={busy} onClick={() => run("remove")}>
              Withdraw
            </button>
          )}
        </div>
      </details>
      {own.isError && (
        <button onClick={() => own.refetch()}>Retry loading Signal</button>
      )}
      <div
        role="status"
        className={message === "Signal published" ? "ripple" : ""}
      >
        {pending === "search" ? null : busy ? "Working…" : message}
      </div>
      {visible && (
        <section className="intersections">
          <h2>Looking for company</h2>
          {!visible.length && (
            <>
              <p>
                No Signals match this time yet. Share your availability so
                others can find you.
              </p>
              <button
                disabled={busy}
                aria-controls="publish"
                onClick={() => expandPanel(true)}
              >
                {mine ? "Review your Signal" : "Preview a Signal →"}
              </button>
            </>
          )}
          {visible.map((s) => (
            <div key={s.id}>
              <Link href={"/profile/" + s.owner}>{s.name} ↗</Link>
              <p>{s.note || kinds[s.category]}</p>
              <small>
                {kinds[s.category]} · {s.party} · overlap{" "}
                {format(Date.parse(s.starts), "EEE HH:mm")} –{" "}
                {format(Date.parse(s.ends), "EEE HH:mm")}
              </small>
              {s.status ? (
                <Link href="/matches">
                  {s.status === "accepted"
                    ? "In your circle"
                    : "Review request"}
                </Link>
              ) : (
                <button disabled={busy} onClick={() => run("interest", s)}>
                  Let’s go together
                </button>
              )}
            </div>
          ))}
          {matches.map((a) => (
            <Link key={a.id} href={"/happening-now?plan=" + a.id}>
              {a.title} · View plan →
            </Link>
          ))}
          <Link href="/happening-now">Browse all plans →</Link>
        </section>
      )}
    </section>
  );
  function expandPanel(forceOpen = false) {
    const node = document.querySelector<HTMLDetailsElement>("#publish");
    if (node) {
      node.open = forceOpen || !node.open;
      if (node.open) {
        node.querySelector("summary")?.focus({ preventScroll: true });
        node.scrollIntoView({ block: "nearest" });
      }
    }
  }
}
