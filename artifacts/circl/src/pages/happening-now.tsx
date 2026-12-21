import { useRemember, useVisit } from "@/hooks/visit";
import { useClasses } from "@/components/timetable";
import { classFit } from "@/lib/windows";
import { useFilterStrip } from "@/hooks/use-filter-strip";
import { CampusPrint } from "@/components/campus-print";
import { useReturnFocus } from "@/hooks/use-return-focus";
import { deviceConflict } from "@/lib/windows";
import { useOutcome } from "@/components/outcomes";
import { ideas } from "@/components/break-finder";
import { format, addMinutes } from "date-fns";
import { useLocation, useSearch, Link } from "wouter";
import { PlanIcon, Glyph } from "@/components/plan-icon";
import { useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";

import {
  Plus,
  Link2,
  SlidersHorizontal,
  MapPin,
  Clock,
  Users,
  Flame,
  ChevronRight,
  Loader2,
  CheckCircle2,
  Calendar,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/auth-provider";

import {
  type Activity,
  type ActivityDetail,
  listActivities,
  activityDetails,
  requestPlace,
  reviewParticipant,
  cancelActivity,
  withdrawPlace,
  createActivity,
} from "@workspace/api-client-react";

// ─── Constants ────────────────────────────────────────────────────────────────

const CATEGORIES = [
  { id: "all", label: "All" },
  { id: "gym", label: "Gym" },
  { id: "out", label: "Going out" },
  { id: "hang", label: "Hang out" },
  { id: "shopping", label: "Shopping" },
  { id: "events", label: "Campus events" },
  { id: "custom", label: "Other" },
  { id: "study", label: "Study" },
  { id: "coffee", label: "Coffee" },
  { id: "sports", label: "Sports" },
  { id: "build", label: "Build" },
  { id: "gaming", label: "Gaming" },
  { id: "movies", label: "Movies" },
  { id: "travel", label: "Travel" },
  { id: "music", label: "Music" },
  { id: "badminton", label: "Badminton" },
  { id: "running", label: "Running" },
] as const;

const DATE_FILTERS = [
  { id: "all", label: "Anytime" },
  { id: "today", label: "Today" },
  { id: "tomorrow", label: "Tomorrow" },
  { id: "week", label: "Next 7 days" },
] as const;

// ─── API helpers ──────────────────────────────────────────────────────────────

// ─── Hooks ────────────────────────────────────────────────────────────────────

function useActivities(
  category: string,
  dateFilter: string,
  mine: boolean,
  focus: string | null,
) {
  const { user } = useAuth();
  const params = {
    category: category === "all" ? undefined : category,
    date: dateFilter === "all" ? undefined : dateFilter,
    mine: mine ? "true" : undefined,
    dayStart: new Date(new Date().setHours(0, 0, 0, 0)).toISOString(),
  };
  const result = useQuery<Activity[]>({
    queryKey: ["activities", user?.id, params, focus],
    gcTime: 0,
    queryFn: async () => {
      if (!focus) return listActivities(params);
      if (!/^[1-9]\d{0,9}$/.test(focus) || Number(focus) > 2147483647)
        return [];
      const detail = await activityDetails(Number(focus));
      return ["open", "full"].includes(detail.status) &&
        Date.parse(detail.scheduledAt) > Date.now()
        ? [detail]
        : [];
    },
    refetchInterval: 30000,
  });
  return {
    activities: result.data ?? [],
    isLoading: result.isLoading,
    error: result.error,
    refetch: () => {
      void result.refetch();
    },
  };
}

// ─── Components ───────────────────────────────────────────────────────────────

function CategoryPill({
  cat,
  active,
  onClick,
}: {
  cat: (typeof CATEGORIES)[number];
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-all duration-200",
        active
          ? "bg-primary text-primary-foreground shadow-sm"
          : "bg-secondary text-muted-foreground hover:bg-secondary/80 hover:text-foreground",
      )}
    >
      <Glyph category={cat.id} />
      <span>{cat.label}</span>
    </button>
  );
}

function ActivityCardSkeleton() {
  return (
    <div className="rounded-2xl border bg-card p-5 space-y-3">
      <div className="flex items-start justify-between">
        <Skeleton className="h-5 w-24 rounded-full" />
        <Skeleton className="h-5 w-16 rounded-full" />
      </div>
      <Skeleton className="h-6 w-3/4" />
      <div className="space-y-2">
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-4 w-2/3" />
      </div>
      <div className="flex items-center justify-between pt-1">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-9 w-20 rounded-xl" />
      </div>
    </div>
  );
}

function formatScheduled(iso: string) {
  const date = new Date(iso);
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const isTomorrow = date.toDateString() === tomorrow.toDateString();

  const time = date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  if (isToday) return `Today · ${time}`;
  if (isTomorrow) return `Tomorrow · ${time}`;
  return `${date.toLocaleDateString([], { month: "short", day: "numeric" })} · ${time}`;
}

function JoinButton({
  activity,
  onJoin,
}: {
  activity: Activity;
  onJoin: (id: number) => Promise<void>;
}) {
  const [loading, setLoading] = useState(false);
  const { user: viewer } = useAuth();
  const status = activity.userParticipantStatus;
  const isFull = activity.participantCount >= activity.maxParticipants;

  if (status === "rejected") return <Badge variant="outline">Declined</Badge>;

  if (status === "accepted") {
    return (
      <Badge className="gap-1.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-0 px-3 py-1.5">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Joined
      </Badge>
    );
  }

  if (status === "pending") {
    return (
      <Badge
        variant="outline"
        className="gap-1.5 text-muted-foreground px-3 py-1.5"
      >
        <Loader2 className="h-3.5 w-3.5" />
        Pending
      </Badge>
    );
  }

  return (
    <Button
      size="sm"
      className="rounded-xl h-9 px-5 font-semibold"
      disabled={isFull || loading}
      onClick={async () => {
        setLoading(true);
        if (
          !deviceConflict(
            viewer?.id,
            activity.scheduledAt,
            activity.durationMinutes ?? 30,
          ) ||
          confirm("This overlaps your private timetable. Continue anyway?")
        )
          await onJoin(activity.id);
        setLoading(false);
      }}
    >
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : isFull ? (
        "Full"
      ) : activity.instant ? (
        "Join now"
      ) : (
        "Request spot"
      )}
    </Button>
  );
}

function ActivityRoster({
  activity,
  close,
}: {
  activity: Activity;
  close: () => void;
}) {
  const returnFocus = useReturnFocus();
  const { user } = useAuth();
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);

  const detail = useQuery<ActivityDetail>({
    queryKey: ["activity-roster", user?.id, activity.id],
    queryFn: () => activityDetails(activity.id),
    refetchInterval: 10000,
    gcTime: 0,
  });

  async function decide(id: number, status: "accepted" | "rejected") {
    setSaving(true);
    try {
      await reviewParticipant(activity.id, id, { status });
      toast({
        title: status === "accepted" ? "Request approved" : "Request declined",
      });
    } catch (error) {
      toast({ title: (error as Error).message, variant: "destructive" });
    } finally {
      await detail.refetch();
      setSaving(false);
    }
  }

  async function withdraw() {
    const action = activity.isHost
      ? "Cancel activity"
      : activity.userParticipantStatus === "pending"
        ? "Withdraw request"
        : "Leave activity";
    if (!window.confirm(action + " — " + activity.title + "?")) return;
    setSaving(true);
    try {
      await (activity.isHost
        ? cancelActivity(activity.id)
        : withdrawPlace(activity.id));
      toast({
        title: activity.isHost
          ? "Activity cancelled"
          : "You withdrew from the activity",
      });
      close();
    } catch (error) {
      toast({ title: (error as Error).message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }
  const session = detail.data;
  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <SheetContent {...returnFocus} className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{activity.title}</SheetTitle>
        </SheetHeader>
        <p className="mt-2 text-sm text-muted-foreground">
          {activity.location} · {formatScheduled(activity.scheduledAt)}
          {activity.durationMinutes &&
            " · " + activity.durationMinutes + " min"}
        </p>
        {detail.isLoading && <p role="status">Loading group…</p>}
        {detail.isError && (
          <Button variant="outline" onClick={() => detail.refetch()}>
            Retry loading group
          </Button>
        )}
        {session && (
          <>
            <section className="mt-6 space-y-3">
              <h2 className="font-semibold">
                Guests · {session.participantCount}/{session.maxParticipants}
              </h2>
              <p>{session.host.name} · Host</p>
              {session.roster.map((member) => (
                <p key={member.id}>{member.name}</p>
              ))}
              {session.participantCount === 0 && (
                <p className="text-sm text-muted-foreground">
                  No guests confirmed yet.
                </p>
              )}
            </section>
            {session.isHost && (
              <section className="mt-8 space-y-3">
                <h2 className="font-semibold">
                  Join requests · {session.requests.length}
                </h2>
                {session.requests.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    New requests will appear here.
                  </p>
                )}
                {session.requests.map((request) => (
                  <div
                    key={request.id}
                    className="space-y-2 rounded-xl border p-3"
                  >
                    <p className="font-medium">{request.name}</p>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        disabled={
                          saving ||
                          session.participantCount >= session.maxParticipants
                        }
                        onClick={() => decide(request.id, "accepted")}
                      >
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={saving}
                        onClick={() => decide(request.id, "rejected")}
                      >
                        Decline
                      </Button>
                    </div>
                  </div>
                ))}
              </section>
            )}
            <Button
              className="mt-8"
              variant="destructive"
              disabled={saving}
              onClick={withdraw}
            >
              {activity.isHost
                ? "Cancel activity"
                : activity.userParticipantStatus === "pending"
                  ? "Withdraw request"
                  : "Leave activity"}
            </Button>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function ActivityCard({
  fit,
  activity,
  onJoin,
  index,
  openRoster,
}: {
  activity: Activity;
  onJoin: (id: number) => Promise<void>;
  index: number;
  openRoster: () => void;
  fit: string;
}) {
  const { toast } = useToast();
  const spotsLeft = activity.maxParticipants - activity.participantCount;

  return (
    <div
      style={{ animationDelay: Math.min(index, 4) * 35 + "ms" }}
      className="activity-card relative group rounded-2xl border bg-card p-5 shadow-sm transition-all duration-200 hover:shadow-md hover:-translate-y-0.5"
    >
      <div
        className="capacity"
        role="img"
        aria-label={
          activity.participantCount +
          " of " +
          activity.maxParticipants +
          " places filled"
        }
      >
        {Array.from({ length: activity.maxParticipants }, (_, i) => (
          <i key={i} data-filled={i < activity.participantCount} />
        ))}
      </div>
      {/* Top row */}
      <div className="flex items-start justify-between mb-3 pr-10">
        <span className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
          <PlanIcon category={activity.category} />
          <span className="capitalize">{activity.category}</span>
        </span>
        {activity.distanceKm !== null && activity.distanceKm !== undefined && (
          <span className="text-xs font-medium text-muted-foreground bg-secondary rounded-full px-2 py-0.5">
            {activity.distanceKm < 1
              ? `${Math.round(activity.distanceKm * 1000)} m`
              : `${activity.distanceKm} km`}
          </span>
        )}
      </div>

      <button
        className="copy-plan"
        aria-label={"Copy link to " + activity.title}
        title="Copy activity link"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(
              new URL("?plan=" + activity.id, window.location.href).href,
            );
            toast({ title: "Activity link copied" });
          } catch {
            toast({ title: "Could not copy the link", variant: "destructive" });
          }
        }}
      >
        <Link2 size={17} />
      </button>
      {/* Title */}
      <h2 className="font-semibold text-foreground mb-3 leading-snug">
        <Link
          className="plan-title"
          href={"/happening-now?plan=" + activity.id}
        >
          {activity.title}
        </Link>
      </h2>

      {activity.description && (
        <p className="mb-3 break-words text-sm text-muted-foreground">
          {activity.description}
        </p>
      )}
      {activity.visibility === "connections_only" && (
        <Badge className="mb-2">Connections only</Badge>
      )}
      {/* Meta */}
      <div className="space-y-1.5 mb-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          {formatScheduled(activity.scheduledAt)}
          {activity.durationMinutes &&
            " · " + activity.durationMinutes + " min"}
        </div>
        {fit && (
          <p className="text-xs text-primary font-semibold pl-5">{fit}</p>
        )}
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <MapPin className="h-3.5 w-3.5 shrink-0" />
          {activity.location}
          {activity.isIndoor != null &&
            (activity.isIndoor ? " · Indoor" : " · Outdoor")}
        </div>
      </div>

      {/* Bottom row */}
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Users className="h-3.5 w-3.5" />
            <span>
              {activity.participantCount}/{activity.maxParticipants}
            </span>
          </div>
          {spotsLeft > 0 && spotsLeft <= 2 && (
            <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
              {spotsLeft} spot{spotsLeft > 1 ? "s" : ""} left
            </span>
          )}
          <Link
            className="text-xs text-primary font-semibold"
            href={activity.isHost ? "/profile" : "/profile/" + activity.host.id}
          >
            {activity.isHost ? "Hosting" : activity.host.name.split(" ")[0]}
          </Link>
        </div>
        {activity.isHost ||
        activity.userParticipantStatus === "accepted" ||
        activity.userParticipantStatus === "pending" ? (
          <Button variant="outline" size="sm" onClick={openRoster}>
            {activity.isHost
              ? "Manage requests"
              : activity.userParticipantStatus === "pending"
                ? "Pending · Review"
                : "View group"}
          </Button>
        ) : (
          <JoinButton activity={activity} onJoin={onJoin} />
        )}
      </div>
    </div>
  );
}

function EmptyState({
  mine,
  create,
  explore,
}: {
  mine: boolean;
  create: () => void;
  explore: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center">
      <CampusPrint scene="plans" />
      <h2 className="text-xl font-display font-bold">
        {mine ? "No plans on your calendar" : "No campus plans yet"}
      </h2>
      <p className="text-sm text-muted-foreground max-w-xs mt-2">
        {mine
          ? "Find something to join or invite people to a plan of your own."
          : "Pick a time and a place so others can join you."}
      </p>
      <button className="action mt-5" onClick={mine ? explore : create}>
        {mine ? "Explore plans" : "Start a plan"}
      </button>
    </div>
  );
}

// ─── Create Activity Sheet ────────────────────────────────────────────────────

interface CreateForm {
  category: string;
  title: string;
  location: string;
  scheduledAt: string;
  maxParticipants: string;
  description: string;
  isIndoor: string;
}

const EMPTY_FORM: CreateForm = {
  category: "",
  title: "",
  location: "",
  scheduledAt: "",
  maxParticipants: "4",
  description: "",
  isIndoor: "",
};

function localDateTimeDefault() {
  const d = new Date();
  d.setHours(d.getHours() + 1, 0, 0, 0);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

function CreateActivitySheet({
  initialDay,
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initialDay: string | null;
  onCreated: () => void;
}) {
  const returnFocus = useReturnFocus();
  const params = new URLSearchParams(useSearch());
  const idea = ideas.find((i) => i.category === params.get("idea"));
  const [start] = useState(() => addMinutes(new Date(), 5));
  const limit = Number(params.get("until"));
  const quick =
    idea && limit >= +start + 300000 && limit <= +start + 120 * 60000;
  const [duration, setDuration] = useState(
    quick
      ? String(Math.min(45, Math.floor((limit - +start) / 300000) * 5))
      : "60",
  );
  const [form, setForm] = useState<CreateForm>({
    ...EMPTY_FORM,
    maxParticipants: params.get("solo") === "1" ? "1" : "4",
    category:
      CATEGORIES.find((c) => c.id !== "all" && c.id === params.get("kind"))
        ?.id ?? EMPTY_FORM.category,
    ...(quick ? idea : {}),
    scheduledAt: quick
      ? format(start, "yyyy-MM-dd'T'HH:mm")
      : initialDay && new Date(initialDay + "T10:00") > new Date()
        ? initialDay + "T10:00"
        : localDateTimeDefault(),
  });
  const [instant, setInstant] = useState(false);
  const [privatePlan, setPrivatePlan] = useState(false);
  const { user: creator } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!open || !form.scheduledAt) return;
    const wait = Date.parse(form.scheduledAt) - Date.now();
    if (wait > 0 && wait < 2147483647) {
      const timer = setTimeout(() => setNow(Date.now()), wait + 50);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [form.scheduledAt, open]);
  const past =
    !!form.scheduledAt &&
    Date.parse(form.scheduledAt) <= Math.max(now, Date.now());
  const { toast } = useToast();

  function set(key: keyof CreateForm, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    if (Date.parse(form.scheduledAt) <= Date.now()) {
      setNow(Date.now());
      return;
    }
    if (
      deviceConflict(creator?.id, form.scheduledAt, Number(duration)) &&
      !confirm("This overlaps your private timetable. Host anyway?")
    )
      return;
    setIsSubmitting(true);

    try {
      await createActivity({
        instant,
        visibility: privatePlan ? "connections_only" : "public",
        category: form.category,
        title: form.title.trim(),
        location: form.location.trim(),
        scheduledAt: new Date(form.scheduledAt).toISOString(),
        durationMinutes: Number(duration),
        maxParticipants: parseInt(form.maxParticipants),
        description: form.description.trim() || undefined,
        isIndoor:
          form.isIndoor === "indoor"
            ? true
            : form.isIndoor === "outdoor"
              ? false
              : undefined,
      });

      toast({ title: "Activity created!" });
      onOpenChange(false);
      setForm({ ...EMPTY_FORM, scheduledAt: localDateTimeDefault() });
      onCreated();
    } catch (err) {
      toast({
        title: "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        {...returnFocus}
        side="right"
        className="w-full sm:max-w-lg p-6 overflow-y-auto"
      >
        <SheetHeader className="mb-6 text-left">
          <SheetTitle className="text-xl font-semibold">
            New Activity
          </SheetTitle>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Category */}
          <div className="space-y-1.5">
            <Label>Activity type</Label>
            <Select
              value={form.category}
              onValueChange={(v) => set("category", v)}
              required
            >
              <SelectTrigger className="rounded-xl">
                <SelectValue placeholder="Select a category" />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.filter((c) => c.id !== "all").map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Title */}
          <div className="space-y-1.5">
            <Label htmlFor="act-title">Title</Label>
            <Input
              id="act-title"
              className="rounded-xl"
              placeholder="e.g. Morning run at the park"
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              required
              minLength={2}
              maxLength={120}
            />
          </div>

          {/* Location */}
          <div className="space-y-1.5">
            <Label htmlFor="act-location">Location</Label>
            <Input
              id="act-location"
              className="rounded-xl"
              placeholder="e.g. Gold's Gym, Main Street"
              value={form.location}
              onChange={(e) => set("location", e.target.value)}
              required
            />
          </div>

          {/* Date/Time */}
          <div className="space-y-1.5">
            <Label htmlFor="act-time">When</Label>
            <Input
              id="act-time"
              aria-invalid={past}
              aria-describedby={past ? "time-warning" : undefined}
              type="datetime-local"
              className="rounded-xl"
              value={form.scheduledAt}
              onChange={(e) => set("scheduledAt", e.target.value)}
              required
            />
            {past && (
              <p
                role="status"
                id="time-warning"
                className="text-sm text-destructive"
              >
                Choose a start time in the future.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="flex gap-3 items-center py-3 text-sm">
              <input
                type="checkbox"
                className="size-5 accent-primary"
                checked={instant}
                onChange={(e) => setInstant(e.target.checked)}
              />
              Allow instant joining without my approval
            </label>
            <Label htmlFor="duration">Duration in minutes</Label>
            <Input
              id="duration"
              type="number"
              inputMode="numeric"
              required
              min={5}
              max={480}
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
            />
            {form.scheduledAt &&
              Number(duration) >= 5 &&
              Number(duration) <= 480 && (
                <p className="text-sm text-muted-foreground">
                  Ends{" "}
                  {format(
                    addMinutes(new Date(form.scheduledAt), Number(duration)),
                    "EEE, h:mm a",
                  )}
                </p>
              )}
          </div>
          {/* Max participants + Indoor/Outdoor */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Spots needed</Label>
              <Select
                value={form.maxParticipants}
                onValueChange={(v) => set("maxParticipants", v)}
              >
                <SelectTrigger className="rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5, 6, 8, 10, 15, 20].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n === 1 ? "1 person" : n + " people"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Venue type</Label>
              <Select
                value={form.isIndoor}
                onValueChange={(v) => set("isIndoor", v)}
              >
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="Any" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="any">Any</SelectItem>
                  <SelectItem value="indoor">Indoor</SelectItem>
                  <SelectItem value="outdoor">Outdoor</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <Label htmlFor="act-desc">
              Description{" "}
              <span className="text-muted-foreground font-normal">
                (optional)
              </span>
            </Label>
            <Textarea
              id="act-desc"
              className="rounded-xl resize-none"
              rows={3}
              placeholder="Any details others should know…"
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              maxLength={500}
            />
          </div>

          <p className="text-xs text-muted-foreground">
            {privatePlan
              ? "Your connections can see the title and description."
              : "The title and description are visible to everyone in Circl."}{" "}
            Keep exact directions in Location. Confirmed guests see it,
            including anyone who joins instantly. Choose a public meeting point.
          </p>
          <label className="flex gap-2 text-sm">
            <input
              type="checkbox"
              checked={privatePlan}
              onChange={(e) => setPrivatePlan(e.target.checked)}
            />{" "}
            Only my connections can see this activity
          </label>
          <Button
            type="submit"
            className="w-full rounded-xl h-12 font-semibold text-base"
            disabled={
              isSubmitting ||
              past ||
              !form.category ||
              form.title.trim().length < 2 ||
              !form.location.trim()
            }
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              "Create Activity"
            )}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function HappeningNow() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const [, navigate] = useLocation();
  const client = useQueryClient();
  const visit = useVisit();
  const { items } = useClasses();
  const reserve = visit.get("walk.enabled")
    ? Number(visit.get("walk.minutes") ?? 10)
    : 0;
  const [mine, setMine] = useRemember("plans.mine", params.has("mine"));
  const [filter, setFilter] = useRemember("plans.filter", "");
  const [expanded, setExpanded] = useRemember("plans.expanded", false);
  const [spots, setSpots] = useRemember("plans.spots", false);
  const focus = params.get("plan");
  useEffect(() => {
    const q = new URLSearchParams(search);
    if (q.has("plan") || q.has("create") || q.has("mine")) {
      setSelectedCategory("all");
      setSelectedDate("all");
      setFilter("");
      setSpots(false);
      setMine(q.has("mine"));

      setCreateOpen(q.has("create"));
    } else setCreateOpen(false);
  }, [search]);
  function clearRoute() {
    if (search) navigate("/happening-now", { replace: true });
  }
  const [selectedCategory, setSelectedCategory] = useRemember(
    "plans.selectedCategory",
    "all",
  );
  const [selectedDate, setSelectedDate] = useRemember(
    "plans.selectedDate",
    "all",
  );
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(
    null,
  );
  const [createOpen, setCreateOpen] = useState(false);
  const scrollRef = useFilterStrip(selectedCategory);
  const { toast } = useToast();

  const {
    activities: feed,
    isLoading,
    error,
    refetch: reloadFeed,
  } = useActivities(selectedCategory, selectedDate, mine, focus);

  function refetch() {
    reloadFeed();
    void client.invalidateQueries({ queryKey: ["activities"] });
    void client.invalidateQueries({ queryKey: ["campus-feed"] });
  }
  const [origin, setOrigin] = useState<GeolocationCoordinates>();
  function locate() {
    if (origin) {
      setOrigin(undefined);
      return;
    }
    const failed = () =>
      toast({ title: "Location unavailable. Showing plans by time." });
    if (!navigator.geolocation) {
      failed();
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => setOrigin(p.coords),
      failed,
      { timeout: 5000 },
    );
  }
  const activities = feed.filter(
    (a) =>
      (!focus || String(a.id) === focus) &&
      (!spots || a.status === "open") &&
      [a.title, a.category, a.location, a.host.name]
        .join(" ")
        .toLowerCase()
        .includes(filter.toLowerCase().trim()),
  );
  if (origin && !focus) {
    const rad = Math.PI / 180;
    for (let i = 0; i < activities.length; i++) {
      const a = activities[i];
      if (a.latitude == null || a.longitude == null) continue;
      const h =
        Math.sin(((a.latitude - origin.latitude) * rad) / 2) ** 2 +
        Math.cos(origin.latitude * rad) *
          Math.cos(a.latitude * rad) *
          Math.sin(((a.longitude - origin.longitude) * rad) / 2) ** 2;
      activities[i] = {
        ...a,
        distanceKm:
          Math.round(127420 * Math.asin(Math.sqrt(Math.min(h, 1)))) / 10,
      };
    }
    activities.sort(
      (a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity),
    );
  }
  function reset() {
    clearRoute();
    setOrigin(undefined);
    setFilter("");
    setSpots(false);
    setSelectedCategory("all");
    setSelectedDate("all");
    setMine(false);
  }
  const { record } = useOutcome();
  async function handleJoin(id: number) {
    try {
      const result = await requestPlace(id);
      if (result.status === "pending") {
        record("requested");
        toast({ title: "Request sent! Waiting for the host to accept." });
      } else {
        toast({ title: "You're in!" });
      }
      refetch();
    } catch (err) {
      refetch();
      toast({
        title: "Couldn’t confirm a place",
        description: "Check My plans before retrying or choose another time.",
        variant: "destructive",
      });
    }
  }

  return (
    <div className="activity-page space-y-4">
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Plans</h1>
          <p className="text-muted-foreground text-sm mt-2 hidden sm:block">
            Find a plan or bring people together.
          </p>
        </div>
        <button
          className="action"
          aria-label="Create activity"
          onClick={() => setCreateOpen(true)}
        >
          <Plus size={18} />
          Create<span className="hidden sm:inline -ml-1"> activity</span>
        </button>
      </div>
      <Link className="time-link" href="/dashboard#timefit">
        TimeFit · My timetable ↗
      </Link>
      {focus ? (
        <button className="text-primary text-sm font-semibold" onClick={reset}>
          ← All activities
        </button>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex gap-1 rounded-xl bg-muted p-1 [&>button]:min-h-11">
              {["Explore", "My plans"].map((label, i) => (
                <Button
                  key={label}
                  size="sm"
                  aria-pressed={mine === Boolean(i)}
                  variant={mine === Boolean(i) ? "default" : "ghost"}
                  onClick={() => {
                    setFilter("");
                    setSpots(false);
                    setMine(Boolean(i));
                    setSelectedCategory("all");
                    setSelectedDate("all");
                  }}
                >
                  {label}
                </Button>
              ))}
            </div>
            <Button
              size="sm"
              variant="outline"
              className="sm:hidden"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              <SlidersHorizontal size={15} /> Filters
              {filter || spots || selectedDate !== "all" ? " •" : ""}
            </Button>
          </div>
          <div className={cn("space-y-3 sm:block", !expanded && "hidden")}>
            <div className="flex flex-wrap items-center gap-3">
              <Input
                className="flex-1 min-w-44 bg-card"
                type="search"
                placeholder="Search activities…"
                aria-label="Search activities"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
              <Button
                variant={spots ? "default" : "outline"}
                aria-pressed={spots}
                onClick={() => setSpots(!spots)}
              >
                Open spots
              </Button>
            </div>
            {(origin ||
              feed.some((a) => a.latitude != null && a.longitude != null)) && (
              <Button
                variant="outline"
                aria-pressed={!!origin}
                onClick={locate}
              >
                {origin
                  ? "Stop using location"
                  : "Sort by distance on this device"}
              </Button>
            )}
            {/* Date filter */}
            <div className="flex gap-2 flex-wrap">
              {DATE_FILTERS.map((f) => (
                <button
                  key={f.id}
                  onClick={() => setSelectedDate(f.id)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium border transition-all duration-200",
                    selectedDate === f.id
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                  )}
                >
                  <Calendar className="hidden sm:block h-3 w-3" />
                  {f.label}
                </button>
              ))}
            </div>
          </div>
          {/* Category scroll */}
          <div
            ref={scrollRef}
            className="filter-strip flex gap-2 overflow-x-auto pb-1 scrollbar-none"
            style={{ scrollbarWidth: "none" }}
          >
            {CATEGORIES.map((cat) => (
              <CategoryPill
                key={cat.id}
                cat={cat}
                active={selectedCategory === cat.id}
                onClick={() => setSelectedCategory(cat.id)}
              />
            ))}
          </div>
        </>
      )}
      {/* Feed */}
      {error ? (
        <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-6 text-center">
          <p className="text-sm text-destructive">
            {focus
              ? "This plan may be private or unavailable."
              : "Couldn’t load activities right now. Please try again."}
          </p>
          <Button variant="ghost" size="sm" className="mt-3" onClick={refetch}>
            Try again
          </Button>
        </div>
      ) : isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <ActivityCardSkeleton key={i} />
          ))}
        </div>
      ) : activities.length === 0 ? (
        focus ||
        filter ||
        spots ||
        selectedDate !== "all" ||
        selectedCategory !== "all" ? (
          <div className="paper">
            {focus
              ? "This plan has ended or is unavailable."
              : "No activities found."}{" "}
            <button className="text-primary" onClick={reset}>
              Show all activities
            </button>
          </div>
        ) : (
          <EmptyState
            mine={mine}
            create={() => setCreateOpen(true)}
            explore={reset}
          />
        )
      ) : (
        <div
          className={focus ? "plan-grid plan-focus" : "plan-grid"}
          key={focus || selectedCategory}
        >
          {activities.map((activity, i) => (
            <ActivityCard
              key={activity.id}
              fit={classFit(
                items,
                activity.scheduledAt,
                activity.durationMinutes,
                reserve,
              )}
              activity={activity}
              onJoin={handleJoin}
              index={i}
              openRoster={() => setSelectedActivity(activity)}
            />
          ))}
        </div>
      )}

      {selectedActivity && (
        <ActivityRoster
          activity={selectedActivity}
          close={() => {
            setSelectedActivity(null);
            refetch();
          }}
        />
      )}

      <CreateActivitySheet
        key={search + String(createOpen)}
        initialDay={params.get("date")}
        open={createOpen}
        onOpenChange={(v) => {
          setCreateOpen(v);
          if (!v) clearRoute();
        }}
        onCreated={() => {
          reset();
          setMine(true);
          refetch();
        }}
      />
    </div>
  );
}
