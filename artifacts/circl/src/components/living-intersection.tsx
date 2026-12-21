import { useGetMyProfile, type UserProfile } from "@workspace/api-client-react";
import { Link } from "wouter";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "./ui/dialog";
import { commonGround, signature } from "@/lib/common-ground";
import { Print } from "./worlds";
import { useTheme } from "./theme-provider";

export function LivingIntersection({
  person,
  thread,
}: {
  person: UserProfile;
  thread?: number;
}) {
  const { data: me } = useGetMyProfile();
  const { prefs } = useTheme();
  const { interests, availability, activities } = commonGround(me, person);
  const shared = !!(
    interests.length ||
    availability.length ||
    activities.length
  );
  const title = shared ? "In common" : "Compare profiles";
  const print = <Print {...signature(person.interests)} />;
  if (!me || me.id === person.id) return print;
  const gap = shared ? 36 : 54;
  const prints = [signature(me.interests), signature(person.interests)];
  return (
    <Dialog
      defaultOpen={new URLSearchParams(location.search).has("intersection")}
    >
      <DialogTrigger
        className="intersection-trigger"
        aria-label={title + " with " + person.name}
      >
        {print}
        <span>{title} ↗</span>
      </DialogTrigger>
      <DialogContent className="intersection-detail max-h-[85dvh] max-w-[calc(100%-2rem)] sm:max-w-md rounded-2xl overflow-y-auto">
        <DialogTitle>Living Intersection</DialogTitle>
        <DialogDescription className="print-key">
          <span>You</span> and <span>{person.name}</span>
        </DialogDescription>
        {!!prefs.intensity && (
          <svg
            viewBox="0 0 260 112"
            aria-hidden="true"
            className="meeting-print"
          >
            {[-1, 1].map((side, i) => (
              <g
                key={side}
                stroke={i ? "var(--accent-ink)" : "currentColor"}
                fill="none"
                transform={`translate(${130 + gap * side} 54)`}
              >
                {Array.from(
                  { length: prefs.quality === "Lite" ? 7 : 14 },
                  (_, j) => (
                    <ellipse
                      key={j}
                      rx={49 - j * 1.7}
                      ry={47 - j * 2.1}
                      transform={`rotate(${prints[i].pose[0] + side * j * (2 + (prints[i].seed % 5))})`}
                    />
                  ),
                )}
              </g>
            ))}
          </svg>
        )}
        {!shared && (
          <p>
            No shared profile tags yet. You can still explore the same campus
            plans.
          </p>
        )}
        {(
          [
            ["Shared interests", interests],
            ["Both looking for", activities],
            ["Availability you both listed", availability],
          ] as const
        ).map(
          ([label, tags]) =>
            tags.length > 0 && (
              <div key={label}>
                <h3 className="text-sm text-muted-foreground">{label}</h3>
                <p className="font-semibold">{tags.join(" · ")}</p>
              </div>
            ),
        )}
        {!!availability.length && (
          <p className="text-sm text-muted-foreground">
            Confirm a time together. These are profile preferences.
          </p>
        )}
        <Link
          className="action"
          href={
            thread
              ? "/conversations/" + thread + "?suggest=1"
              : "/happening-now"
          }
        >
          {thread ? "Suggest a plan" : "Explore campus plans"} ↗
        </Link>
      </DialogContent>
    </Dialog>
  );
}
