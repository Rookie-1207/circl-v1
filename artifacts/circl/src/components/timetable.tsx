import { useState } from "react";
import { useAuth } from "./auth-provider";
import { agenda, localDay, type Commitment } from "../lib/windows";
import { format, addDays } from "date-fns";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
export function useClasses() {
  const { user } = useAuth();
  const key = "circl:classes:" + user?.id;
  const [items, set] = useState<Commitment[]>(() => {
    try {
      const x = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(x) ? x : [];
    } catch {
      return [];
    }
  });
  return { items, set, key };
}
export function useTimetable(now: Date) {
  const { items, set, key } = useClasses();
  const [notice, tell] = useState("");
  function save(data: Commitment[], message: string) {
    try {
      if (data.length) localStorage.setItem(key, JSON.stringify(data));
      else localStorage.removeItem(key);
      set(data);
      tell(message);
    } catch {
      tell("Device storage unavailable. Nothing saved.");
    }
  }
  const { rows, until, next } = agenda(items, now);
  const busy = until > +now;
  const first = rows.filter(
    (r, i) => rows.findIndex((x) => x.index === r.index) === i,
  );
  const [offset, selectDay] = useState(0);
  const date = addDays(now, offset);
  const entries = rows.filter((r) => r.day === localDay(date));
  const editor = (
    <details className="mt-3 border-t pt-2">
      <summary className="cursor-pointer text-sm font-semibold flex items-center gap-2 min-h-11">
        <CalendarDays className="size-4 text-primary" />
        My timetable{" "}
        <span className="ml-auto text-primary">
          {items.length ? "Manage" : "+ Add class"}
        </span>
      </summary>
      <p className="text-xs text-muted-foreground">
        Saved on this device only in local time. Only the search cutoff goes to
        Circl. Skip a date and add a one-off entry to move a lecture.
      </p>
      <div className="class-week" role="group" aria-label="Class dates">
        {Array.from({ length: 7 }, (_, i) => {
          const d = addDays(now, i);
          return (
            <button
              type="button"
              key={i}
              aria-label={format(d, "EEEE d MMMM")}
              aria-pressed={i === offset}
              onClick={() => selectDay(i)}
            >
              {format(d, "EEEEE")}
              <b>{format(d, "d")}</b>
              {rows.some((r) => r.day === localDay(d)) && <i />}
            </button>
          );
        })}
      </div>
      <div aria-live="polite" className="timeline" key={localDay(date)}>
        {offset === 0 && <strong>Now · {format(now, "HH:mm")}</strong>}
        {entries.length === 0 && (
          <p>No more classes saved for {format(date, "EEEE")}.</p>
        )}
        {entries.map((r) => (
          <p key={r.index}>
            <time>
              {format(r.start, "HH:mm")} – {format(r.end, "HH:mm")}
            </time>
            {r.name}
          </p>
        ))}
      </div>
      {first.length > 0 && (
        <h3 className="text-sm font-bold mt-4">Manage classes</h3>
      )}
      {first.map((r) => (
        <div key={r.index} className="py-2 border-b text-sm break-words">
          <b>{r.name}</b> · {format(r.start, "EEE d MMM, HH:mm")}–
          {format(r.end, "HH:mm")} {items[r.index].weekly ? "weekly" : ""}
          <div className="flex gap-4 text-primary">
            {items[r.index].weekly && (
              <button
                className="min-h-11"
                onClick={() =>
                  save(
                    items.map((x, i) =>
                      i === r.index ? { ...x, skip: [...x.skip, r.day] } : x,
                    ),
                    "Skipped " + r.day,
                  )
                }
              >
                Skip this date
              </button>
            )}
            <button
              className="min-h-11"
              onClick={() =>
                save(
                  items.filter((_, i) => i !== r.index),
                  "Removed " + r.name,
                )
              }
            >
              Remove{items[r.index].weekly ? " series" : ""}
            </button>
          </div>
        </div>
      ))}
      <form
        className="grid gap-3 mt-3 text-sm"
        onSubmit={(e) => {
          e.preventDefault();
          const f = e.currentTarget,
            d = new FormData(f);
          const x = {
            name: String(d.get("name")).trim(),
            day: String(d.get("day")),
            time: String(d.get("time")),
            length: Number(d.get("length")),
            weekly: d.has("weekly"),
            skip: [],
          };
          const incoming = agenda([x], now).rows;
          if (!x.name || !incoming.length) {
            tell("Enter a title and a future or ongoing time.");
            return;
          }
          const conflict = incoming.some((a) =>
            rows.some((b) => b.start < a.end && a.start < b.end),
          );
          save(
            [...items, x],
            conflict
              ? "Overlap detected. Both times are reserved."
              : "Saved on this device.",
          );
          f.reset();
        }}
      >
        <input
          name="name"
          aria-label="Commitment name"
          placeholder="Class, exam or personal plan"
          required
          maxLength={60}
        />
        <label>
          First date
          <input name="day" type="date" defaultValue={localDay(now)} required />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label>
            Start
            <input type="time" name="time" required />
          </label>
          <label>
            Minutes
            <input
              name="length"
              type="number"
              min="1"
              max="720"
              defaultValue="50"
              required
            />
          </label>
        </div>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            name="weekly"
            className="size-5 accent-primary"
          />
          Repeat every week
        </label>
        <Button>Save commitment</Button>
      </form>
      <p role="status" className="text-sm mt-2">
        {notice}
      </p>
      {items.length > 0 && (
        <button
          className="min-h-11 text-sm"
          onClick={() => {
            if (confirm("Erase your whole timetable on this device?"))
              save([], "Timetable cleared.");
          }}
        >
          Clear timetable
        </button>
      )}
    </details>
  );
  return { editor, busy, until, next };
}
