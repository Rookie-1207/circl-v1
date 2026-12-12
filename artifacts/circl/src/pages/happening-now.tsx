import { useState, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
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
  { id: "all", label: "All", emoji: "✨" },
  { id: "gym", label: "Gym", emoji: "🏋️" },
  { id: "study", label: "Study", emoji: "📚" },
  { id: "coffee", label: "Coffee", emoji: "☕" },
  { id: "sports", label: "Sports", emoji: "🏏" },
  { id: "build", label: "Build", emoji: "💻" },
  { id: "gaming", label: "Gaming", emoji: "🎮" },
  { id: "movies", label: "Movies", emoji: "🎬" },
  { id: "travel", label: "Travel", emoji: "✈️" },
  { id: "music", label: "Music", emoji: "🎵" },
  { id: "badminton", label: "Badminton", emoji: "🏸" },
  { id: "running", label: "Running", emoji: "🏃" },
] as const;

const DATE_FILTERS = [
  { id: "all", label: "Anytime" },
  { id: "today", label: "Today" },
  { id: "tomorrow", label: "Tomorrow" },
  { id: "week", label: "Next 7 days" },
] as const;

function getCategoryEmoji(categoryId: string) {
  return CATEGORIES.find((c) => c.id === categoryId)?.emoji ?? "📌";
}

// ─── API helpers ──────────────────────────────────────────────────────────────

// ─── Hooks ────────────────────────────────────────────────────────────────────

function useActivities(category: string, dateFilter: string, mine: boolean) {
  const { user } = useAuth();
  const [coords, setCoords] = useState<GeolocationCoordinates>();
  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(
      (p) => setCoords(p.coords),
      () => {},
      { timeout: 5000 },
    );
  }, []);
  const params = {
    category: category === "all" ? undefined : category,
    date: dateFilter === "all" ? undefined : dateFilter,
    mine: mine ? "true" : undefined,
    dayStart: new Date(new Date().setHours(0, 0, 0, 0)).toISOString(),
    lat: coords?.latitude,
    lng: coords?.longitude,
  };
  const result = useQuery<Activity[]>({
    queryKey: ["activities", user?.id, params],
    queryFn: () => listActivities(params),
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
      className={cn(
        "flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-all duration-200",
        active
          ? "bg-foreground text-background shadow-sm"
          : "bg-secondary text-muted-foreground hover:bg-secondary/80 hover:text-foreground",
      )}
    >
      <span>{cat.emoji}</span>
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
        await onJoin(activity.id);
        setLoading(false);
      }}
    >
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : isFull ? (
        "Full"
      ) : (
        "Join"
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
        title: status === "accepted" ? "Player approved" : "Request declined",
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
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{activity.title}</SheetTitle>
        </SheetHeader>
        <p className="mt-2 text-sm text-muted-foreground">
          {activity.location} · {formatScheduled(activity.scheduledAt)}
        </p>
        {detail.isLoading && <p role="status">Loading players…</p>}
        {detail.isError && (
          <Button variant="outline" onClick={() => detail.refetch()}>
            Retry loading players
          </Button>
        )}
        {session && (
          <>
            <section className="mt-6 space-y-3">
              <h3 className="font-semibold">
                Players · {session.participantCount}/{session.maxParticipants}
              </h3>
              <p>{session.host.name} · Host</p>
              {session.roster.map((member) => (
                <p key={member.id}>{member.name}</p>
              ))}
              {session.participantCount === 0 && (
                <p className="text-sm text-muted-foreground">
                  No players confirmed yet.
                </p>
              )}
            </section>
            {session.isHost && (
              <section className="mt-8 space-y-3">
                <h3 className="font-semibold">
                  Join requests · {session.requests.length}
                </h3>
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
  activity,
  onJoin,
  index,
  openRoster,
}: {
  activity: Activity;
  onJoin: (id: number) => Promise<void>;
  index: number;
  openRoster: () => void;
}) {
  const spotsLeft = activity.maxParticipants - activity.participantCount;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.06 }}
      className="group rounded-2xl border bg-card p-5 shadow-sm transition-all duration-200 hover:shadow-md hover:-translate-y-0.5"
    >
      {/* Top row */}
      <div className="flex items-start justify-between mb-3">
        <span className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
          <span className="text-base">
            {getCategoryEmoji(activity.category)}
          </span>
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

      {/* Title */}
      <h3 className="font-semibold text-foreground mb-3 leading-snug">
        {activity.title}
      </h3>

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
        </div>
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
          <span className="text-xs text-muted-foreground/70">
            by {activity.host.name.split(" ")[0]}
          </span>
        </div>
        {activity.isHost ||
        activity.userParticipantStatus === "accepted" ||
        activity.userParticipantStatus === "pending" ? (
          <Button variant="outline" size="sm" onClick={openRoster}>
            {activity.isHost
              ? "Manage requests"
              : activity.userParticipantStatus === "pending"
                ? "Pending · Review"
                : "View players"}
          </Button>
        ) : (
          <JoinButton activity={activity} onJoin={onJoin} />
        )}
      </div>
    </motion.div>
  );
}

function EmptyState({ category }: { category: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex flex-col items-center justify-center py-20 text-center"
    >
      <div className="text-5xl mb-4">
        {category === "all" ? "🌅" : getCategoryEmoji(category)}
      </div>
      <h3 className="text-lg font-semibold text-foreground mb-1">
        Nothing happening yet
      </h3>
      <p className="text-sm text-muted-foreground max-w-xs">
        {category === "all"
          ? "Be the first to create an activity and invite others to join you."
          : `No ${category} activities right now. Start one!`}
      </p>
    </motion.div>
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
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCreated: () => void;
}) {
  const [form, setForm] = useState<CreateForm>({
    ...EMPTY_FORM,
    scheduledAt: localDateTimeDefault(),
  });
  const [privatePlan, setPrivatePlan] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  function set(key: keyof CreateForm, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);

    try {
      await createActivity({
        visibility: privatePlan ? "connections_only" : "public",
        category: form.category,
        title: form.title.trim(),
        location: form.location.trim(),
        scheduledAt: new Date(form.scheduledAt).toISOString(),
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
        side="bottom"
        className="rounded-t-3xl px-6 pt-6 pb-safe max-h-[92dvh] overflow-y-auto"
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
                    {c.emoji} {c.label}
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
              type="datetime-local"
              className="rounded-xl"
              value={form.scheduledAt}
              onChange={(e) => set("scheduledAt", e.target.value)}
              required
            />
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
                  {[2, 3, 4, 5, 6, 8, 10, 15, 20].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n} people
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
              isSubmitting || !form.category || !form.title || !form.location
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
  const [mine, setMine] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedDate, setSelectedDate] = useState("all");
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(
    null,
  );
  const [createOpen, setCreateOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  const { activities, isLoading, error, refetch } = useActivities(
    selectedCategory,
    selectedDate,
    mine,
  );

  async function handleJoin(id: number) {
    try {
      const result = await requestPlace(id);
      if (result.status === "pending") {
        toast({ title: "Request sent! Waiting for the host to accept." });
      } else {
        toast({ title: "You're in!" });
      }
      refetch();
    } catch (err) {
      toast({ title: (err as Error).message, variant: "destructive" });
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Flame className="h-6 w-6 text-orange-500" />
          <h1 className="text-2xl font-bold tracking-tight">Happening Now</h1>
        </div>
        <p className="text-muted-foreground text-sm">
          Discover activities around you
        </p>
      </div>

      <div className="inline-flex gap-1 rounded-xl bg-muted p-1">
        {["Explore", "My plans"].map((label, i) => (
          <Button
            key={label}
            size="sm"
            aria-pressed={mine === Boolean(i)}
            variant={mine === Boolean(i) ? "default" : "ghost"}
            onClick={() => {
              setMine(Boolean(i));
              setSelectedCategory("all");
              setSelectedDate("all");
            }}
          >
            {label}
          </Button>
        ))}
      </div>
      {/* Category scroll */}
      <div
        ref={scrollRef}
        className="flex gap-2 overflow-x-auto pb-1 scrollbar-none -mx-4 px-4 md:mx-0 md:px-0"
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

      {/* Date filter */}
      <div className="flex gap-2 flex-wrap">
        {DATE_FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setSelectedDate(f.id)}
            className={cn(
              "flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium border transition-all duration-200",
              selectedDate === f.id
                ? "bg-foreground text-background border-foreground"
                : "border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground",
            )}
          >
            <Calendar className="h-3 w-3" />
            {f.label}
          </button>
        ))}
      </div>

      {/* Feed */}
      {error ? (
        <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-6 text-center">
          <p className="text-sm text-destructive">
            Couldn't load activities right now. Please try again.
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
        mine ? (
          <p>
            No plans here yet. Explore activities or create one with the +
            button.
          </p>
        ) : (
          <EmptyState category={selectedCategory} />
        )
      ) : (
        <AnimatePresence mode="popLayout">
          <div className="space-y-4">
            {activities.map((activity, i) => (
              <ActivityCard
                key={activity.id}
                activity={activity}
                onJoin={handleJoin}
                index={i}
                openRoster={() => setSelectedActivity(activity)}
              />
            ))}
          </div>
        </AnimatePresence>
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

      {/* FAB */}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setCreateOpen(true)}
        className="fixed bottom-24 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-2xl bg-foreground text-background shadow-xl md:bottom-8 md:right-8"
        aria-label="Create activity"
      >
        <Plus className="h-6 w-6" />
      </motion.button>

      <CreateActivitySheet
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={refetch}
      />
    </div>
  );
}
