import { useAuth } from "./auth-provider";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
const feedback = [
  ["found", "Found what I needed"],
  ["missing", "Couldn’t find it"],
  ["completed", "I attended"],
  ["abandoned", "It didn’t happen"],
  ["saved", "Saved time"],
  ["slow", "Took longer"],
  ["relevant", "Good suggestion"],
  ["irrelevant", "Poor fit"],
  ["return", "I’d use it again"],
  ["no-return", "I wouldn’t return"],
  ["confusing", "Something was unclear"],
  ["unsafe", "I felt unsafe"],
  ["helpful", "Alerts helped"],
  ["unhelpful", "Alerts didn’t help"],
] as const;
type EventName =
  | (typeof feedback)[number][0]
  | "opened"
  | "displayed"
  | "viewed"
  | "selected"
  | "requested";
type Entry = { day: number; event: EventName; elapsed: number };
const enabled = import.meta.env.VITE_OUTCOMES === "true";
const start = Date.now();
function read(key: string): Entry[] | null {
  try {
    const data = JSON.parse(localStorage.getItem(key) || "null");
    return Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}
export function useOutcome() {
  const { user } = useAuth();
  const key = "circl:pilot:v1:" + user?.id;
  function record(event: EventName) {
    if (!enabled || !user) return;
    const data = read(key);
    if (!data) return;
    data.push({
      day: Math.floor(Date.now() / 86400000),
      event,
      elapsed: Math.min(3600, Math.floor((Date.now() - start) / 5000) * 5),
    });
    try {
      localStorage.setItem(key, JSON.stringify(data.slice(-300)));
      return true;
    } catch {
      return false;
    }
  }
  return { record, key };
}
export function Outcomes() {
  const { record, key } = useOutcome();
  const [on, set] = useState(!!read(key));
  const [note, say] = useState("");
  useEffect(() => {
    record("opened");
  }, [key]);
  if (!enabled) return null;
  function change() {
    try {
      if (on) localStorage.removeItem(key);
      else localStorage.setItem(key, "[]");
      set(!on);
      say("");
    } catch {
      say("Device storage unavailable");
    }
  }
  return (
    <details className="p-4 rounded-2xl bg-card border">
      <summary className="cursor-pointer font-semibold">
        How did your campus plan go?
      </summary>
      <p className="text-sm my-3">
        Optional pilot diary on this device. Saves up to 300 actions, UTC day
        and approximate seconds since opening. No names, plan details or
        uploads. Anyone with device access may see it.
      </p>
      <div className="flex flex-wrap gap-2">
        {!on ? (
          <Button onClick={change}>Enable diary</Button>
        ) : (
          <>
            <p className="text-sm">
              Choose any that apply. This diary cannot alert anyone. To report a
              concern, open the person’s profile or the message menu.
            </p>
            {feedback.map(([key, label]) => (
              <Button
                type="button"
                variant="outline"
                key={key}
                onClick={() =>
                  say(
                    record(key)
                      ? "Saved on this device · " + label
                      : "Could not save feedback",
                  )
                }
              >
                {label}
              </Button>
            ))}
            <Button
              onClick={() => {
                const a = document.createElement("a");
                a.href = URL.createObjectURL(
                  new Blob(
                    [
                      JSON.stringify({
                        source:
                          import.meta.env.VITE_SYNTHETIC === "true"
                            ? "synthetic"
                            : "unverified",
                        entries: read(key),
                      }),
                    ],
                    { type: "application/json" },
                  ),
                );
                a.download = "circl-diary.json";
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 1000);
              }}
            >
              Download
            </Button>
            <Button variant="ghost" onClick={change}>
              Erase and turn off
            </Button>
          </>
        )}
      </div>
      <p role="status">{note}</p>
    </details>
  );
}
