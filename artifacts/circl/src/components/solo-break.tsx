import { useState, useEffect } from "react";
import { Timer, Check, Download, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "./auth-provider";
import { format, subDays } from "date-fns";

const tasks = [
  [
    "Recall",
    "Close your notes. Write three ideas from memory, then check one gap.",
  ],
  [
    "Interview",
    "Record a practice answer on your phone. Explain a problem, your decision and the result.",
  ],
  [
    "Project",
    "Pick one tiny improvement. Write a test or sketch the next screen.",
  ],
] as const;
type Attempt = { task: number; start: number; end: number };
type Entry = { day: string; task: number; helpful: boolean };
type Log = { active?: Attempt; entries: Entry[] };
function read(key: string): Log {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? "null");
    if (
      Array.isArray(raw?.entries) &&
      raw.entries.every(
        (e: Entry) =>
          typeof e?.day === "string" &&
          tasks[e.task] &&
          typeof e.helpful === "boolean",
      ) &&
      (!raw.active ||
        (tasks[raw.active.task] &&
          Number.isFinite(raw.active.end) &&
          Number.isFinite(raw.active.start)))
    )
      return raw;
  } catch {}
  return { entries: [] };
}
export function SoloBreak({ deadline }: { deadline?: number }) {
  const { user } = useAuth();
  const key = "circl:solo:v1:" + user?.id;
  const [log, setLog] = useState(() => read(key));
  const [show, setShow] = useState(false);
  const [task, setTask] = useState(0);
  const [clock, setClock] = useState(Date.now);
  const [failed, setFailed] = useState(false);
  const { entries, active } = log;
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (e.key === key || !e.key) setLog(read(key));
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [key]);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  function save(value: Log) {
    setLog(value);
    try {
      if (value.active || value.entries.length)
        localStorage.setItem(key, JSON.stringify(value));
      else localStorage.removeItem(key);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  const remaining = active
    ? Math.max(0, Math.ceil((active.end - clock) / 1000))
    : 0;
  const week = entries.filter(
    (e) => e.day >= format(subDays(new Date(), 6), "yyyy-MM-dd"),
  );
  function finish(helpful: boolean) {
    if (!active) return;
    save({
      entries: [
        { day: format(new Date(), "yyyy-MM-dd"), task: active.task, helpful },
        ...entries,
      ].slice(0, 30),
    });
    setShow(false);
  }
  return (
    <div className="mt-3 border-t pt-2 text-sm">
      {!active && (
        <button
          aria-expanded={show}
          onClick={() => setShow(!show)}
          className="w-full flex items-center text-left min-h-12 font-semibold gap-2 text-primary"
        >
          <Timer size={18} />
          Solo focus
          <span className="ml-auto text-xs">
            {show
              ? "Close"
              : entries.length
                ? week.length + " finished · 7 days"
                : "Try a short task"}{" "}
            {show ? "−" : "+"}
          </span>
        </button>
      )}
      {(show || active) && (
        <div className="space-y-3 py-2">
          {active ? (
            <div className="flex items-center justify-between">
              <strong>{tasks[active.task][0]}</strong>
              <span
                role="timer"
                className="text-2xl tabular-nums font-display font-bold"
              >
                {remaining
                  ? Math.floor(remaining / 60) +
                    ":" +
                    String(remaining % 60).padStart(2, "0")
                  : "Time’s up"}
              </span>
            </div>
          ) : (
            <div className="flex gap-1">
              {tasks.map(([name], i) => (
                <button
                  className="min-h-11 flex-1 rounded-xl bg-card aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                  key={name}
                  aria-pressed={task === i}
                  onClick={() => setTask(i)}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
          <p>{tasks[active?.task ?? task][1]}</p>
          {active ? (
            <>
              <progress
                className="w-full accent-primary"
                max={active.end - active.start}
                value={Math.min(
                  active.end - active.start,
                  Math.max(0, clock - active.start),
                )}
              />
              <p>Finished the task? Was it useful?</p>
              <div className="flex gap-2">
                <Button onClick={() => finish(true)}>
                  <Check />
                  Yes
                </Button>
                <Button variant="outline" onClick={() => finish(false)}>
                  No
                </Button>
                <Button variant="ghost" onClick={() => save({ entries })}>
                  Discard
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">
                Starting saves a timer and up to 30 check-ins in this browser.
                Anyone with access to this device could read them. No notes or
                recordings are collected.
              </p>
              <div className="flex gap-2">
                {[5, 15, 25]
                  .filter(
                    (m) => !deadline || Date.now() + m * 60000 <= deadline,
                  )
                  .map((m) => (
                    <Button
                      className="flex-1 px-2"
                      key={m}
                      onClick={() => {
                        const start = Date.now();
                        const end = Math.min(
                          start + m * 60000,
                          deadline ?? Infinity,
                        );
                        if (end <= start) return;
                        setClock(start);
                        save({ entries, active: { task, start, end } });
                      }}
                    >
                      {m} min
                    </Button>
                  ))}
              </div>
              {deadline && deadline - Date.now() < 300000 && (
                <p>Less than five minutes left. Choose another break.</p>
              )}
              {entries.length > 0 && (
                <>
                  <p>
                    Last 7 days · {week.length} finished ·{" "}
                    {week.filter((e) => e.helpful).length} useful
                  </p>
                  <div className="flex justify-between">
                    <a
                      className="inline-flex items-center gap-2 min-h-11"
                      href={
                        "data:application/json;charset=utf-8," +
                        encodeURIComponent(
                          JSON.stringify(
                            entries.map((e) => ({
                              ...e,
                              task: tasks[e.task][0],
                            })),
                          ),
                        )
                      }
                      download="circl-focus.json"
                    >
                      <Download size={16} />
                      Export
                    </a>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        if (
                          confirm(
                            "Erase all focus check-ins in this browser for this account?",
                          )
                        )
                          save({ entries: [] });
                      }}
                    >
                      <Trash2 />
                      Erase
                    </Button>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}
      {failed && (
        <p role="alert">
          Browser storage unavailable. Changes only apply to this page.
        </p>
      )}
    </div>
  );
}
