import { useRemember } from "@/hooks/visit";
import { commonGround } from "@/lib/common-ground";
import { Outcomes } from "@/components/outcomes";
import { SoloBreak } from "@/components/solo-break";
import { BreakFinder } from "@/components/break-finder";
import { PlanIcon } from "@/components/plan-icon";
import { useState, useEffect } from "react";
import { Link } from "wouter";
import { format, addDays, isSameDay, startOfDay } from "date-fns";
import {
  ArrowUpRight,
  ArrowRight,
  Plus,
  ChevronRight,
  ChevronLeft,
  CalendarDays,
  Users,
  MessageCircle,
  MapPin,
  Sun,
} from "lucide-react";
import {
  useGetDashboardStats,
  useGetMyProfile,
  useListActivities,
  useListConversations,
  type Activity,
} from "@workspace/api-client-react";
import { Intentions } from "@/components/intentions";
import { useTheme } from "@/components/theme-provider";
import { UserAvatar } from "@/components/user-avatar";

function PlanRow({ plan }: { plan: Activity }) {
  return (
    <Link className="plan-row" href={"/happening-now?plan=" + plan.id}>
      <PlanIcon category={plan.category} />
      <div className="min-w-0 flex-1">
        <strong className="block truncate">{plan.title}</strong>
        <span className="flex items-center gap-1 text-muted-foreground text-xs mt-1">
          <MapPin size={13} className="shrink-0" />
          <span className="truncate">{plan.location}</span>
        </span>
      </div>
      <div className="text-right text-xs">
        <b>{format(new Date(plan.scheduledAt), "h:mm a")}</b>
        <span className="block mt-1 text-muted-foreground">
          {plan.isHost
            ? "Hosting"
            : plan.userParticipantStatus === "accepted"
              ? "Joined"
              : format(new Date(plan.scheduledAt), "EEE, d MMM")}
        </span>
      </div>
      <ChevronRight size={16} className="text-muted-foreground" />
    </Link>
  );
}
function Count({ value }: { value?: number }) {
  if (value == null) return <strong>–</strong>;
  const digits = String(value);
  return (
    <strong className="count-reel" aria-label={digits}>
      {Array.from(digits, (digit, i) => (
        <i aria-hidden="true" key={digits.length - i}>
          <b
            key={digit}
            style={{ animationDelay: (digits.length - i - 1) * 35 + "ms" }}
          >
            {digit}
          </b>
        </i>
      ))}
    </strong>
  );
}
export default function Dashboard() {
  const [now, setNow] = useState(() => new Date());
  const [byDate, filterDate] = useRemember("home.date", false);
  const [offset, setOffset] = useRemember("home.offset", 0);
  const [day, setDay] = useRemember("home.day", 0);
  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) setNow(new Date());
    };
    const timer = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const { data: me } = useGetMyProfile();
  const { data: stats } = useGetDashboardStats();
  const { data: threads = [] } = useListConversations();
  const schedule = useListActivities(
    { mine: "true" },
    {
      query: { queryKey: ["campus-feed", "schedule"], refetchInterval: 30000 },
    },
  );
  const feed = useListActivities(undefined, {
    query: { queryKey: ["campus-feed"], refetchInterval: 30000 },
  });
  const isLoading = feed.isLoading || schedule.isLoading;
  const isError = feed.isError || schedule.isError;
  const refetch = () => Promise.all([schedule.refetch(), feed.refetch()]);
  const live = (feed.data ?? []).filter(
    (p) =>
      new Date(p.scheduledAt) > now && p.userParticipantStatus !== "rejected",
  );
  // Public plans must not crowd commitments out of the capped search results.
  const mine = (schedule.data ?? []).filter(
    (p) =>
      new Date(p.scheduledAt) > now &&
      (p.isHost || p.userParticipantStatus === "accepted"),
  );
  const nearby = live.filter(
    (p) =>
      !p.isHost &&
      !p.userParticipantStatus &&
      p.status === "open" &&
      p.participantCount < p.maxParticipants,
  );
  const today = startOfDay(now);
  const selected = addDays(today, offset + day);
  const onDay = (date: Date) =>
    mine.filter((a) => isSameDay(date, new Date(a.scheduledAt)));
  const list = onDay(selected);
  const openOn = (date: Date) =>
    nearby.filter((p) => isSameDay(date, new Date(p.scheduledAt)));
  const suggestions = byDate ? openOn(selected) : nearby;
  const createLink =
    "/happening-now?create=1&date=" + format(selected, "yyyy-MM-dd");

  const numbers = [
    {
      icon: CalendarDays,
      title: "Plans",
      count: stats?.upcomingPlans,
      url: "/happening-now?mine=1",
    },
    {
      icon: Users,
      title: "Friends",
      count: stats?.totalMatches,
      url: "/matches",
    },
    {
      icon: MessageCircle,
      title: "Unread",
      count: stats?.newMessages,
      url: "/conversations",
    },
  ];
  return (
    <div className="home">
      <Intentions plans={nearby} />
      {!isLoading && !isError && <BreakFinder now={now} next={mine[0]} />}
      <Outcomes />
      <div className="overview">
        {numbers.map((n) => (
          <Link key={n.title} href={n.url}>
            <span>
              <n.icon size={20} />
            </span>
            <div>
              <Count value={n.count} />
              <small>{n.title}</small>
            </div>
            <ArrowUpRight size={16} />
          </Link>
        ))}
      </div>
      <div className="home-grid">
        <div className="space-y-5 min-w-0">
          {isError && (
            <section className="break-card">
              Schedule unavailable. Check your free time before starting.
              <SoloBreak />
            </section>
          )}
          <section className="paper agenda">
            <div className="panel-heading">
              <h2>My schedule</h2>
              <div className="flex items-center gap-2">
                <button
                  disabled={!offset}
                  aria-label="Previous week"
                  onClick={() => {
                    filterDate(true);
                    setOffset(offset - 7);
                  }}
                >
                  <ChevronLeft size={17} />
                </button>
                <button
                  className="text-xs font-semibold"
                  onClick={() => {
                    setOffset(0);
                    setDay(0);
                    filterDate(true);
                  }}
                >
                  {offset || day ? "Today" : format(selected, "MMM yyyy")}
                </button>
                <button
                  aria-label="Next week"
                  onClick={() => {
                    filterDate(true);
                    setOffset(offset + 7);
                  }}
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
            <div className="week" key={offset}>
              {Array.from({ length: 7 }, (_, i) => {
                const date = addDays(today, offset + i);
                const open = openOn(date).length;
                const booked = onDay(date).length;
                return (
                  <button
                    key={i}
                    aria-pressed={i === day}
                    onClick={() => {
                      setDay(i);
                      filterDate(true);
                    }}
                  >
                    <small>{format(date, "EEE")}</small>
                    <b>{format(date, "d")}</b>
                    <span className="sr-only">
                      {format(date, "MMMM")}, {booked} confirmed, {open} open
                    </span>
                    <div className="day-marks" aria-hidden="true">
                      {booked > 0 && <i />}
                      {open > 0 && (
                        <em style={{ width: Math.min(4, open) * 2 + 9 }} />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
            {!isError && !isLoading && (
              <div className="day-key">
                <span>
                  <i />
                  Confirmed
                </span>
                <span>
                  <em />
                  Open to join
                </span>
              </div>
            )}
            <div aria-live="polite">
              <div className="day-plans" key={offset + day}>
                {isLoading ? (
                  <div className="h-24 animate-pulse bg-muted rounded-xl" />
                ) : isError ? (
                  <button onClick={() => refetch()}>
                    Retry loading your plans
                  </button>
                ) : list.length ? (
                  list.map((p) => <PlanRow key={p.id} plan={p} />)
                ) : (
                  <div className="empty-day">
                    <CalendarDays size={23} />
                    <div>
                      <strong>{format(selected, "EEEE")} is open</strong>
                      <p className="text-xs text-muted-foreground">
                        No confirmed plans for {format(selected, "d MMMM")}.
                      </p>
                    </div>
                    <Link href={createLink}>Add plan</Link>
                  </div>
                )}
              </div>
            </div>
          </section>
          <section className="paper">
            <div className="panel-heading">
              <h2>Open to join</h2>
              {!byDate && (
                <Link href="/happening-now">
                  See all <ArrowRight size={14} />
                </Link>
              )}
              {byDate && (
                <button className="all-dates" onClick={() => filterDate(false)}>
                  All dates
                </button>
              )}
            </div>
            <div aria-live="polite">
              {byDate && (
                <p className="selection-date">
                  {format(selected, "EEEE, d MMMM")} ·{" "}
                  {isError
                    ? "Unavailable"
                    : isLoading
                      ? "Loading…"
                      : suggestions.length + " open"}
                </p>
              )}
              {suggestions.slice(0, byDate ? undefined : 3).map((p) => (
                <PlanRow key={p.id} plan={p} />
              ))}
              {!suggestions.length && !isLoading && !isError && (
                <Link
                  className="empty-day"
                  href={byDate ? createLink : "/happening-now?create=1"}
                >
                  <Plus size={20} />
                  {byDate
                    ? "Start a plan for " + format(selected, "d MMM")
                    : "Start a new campus activity"}
                </Link>
              )}
            </div>
          </section>
        </div>
        <aside className="space-y-5 min-w-0">
          <section className="paper">
            <div className="panel-heading">
              <h2>Your circle</h2>
              <Link href="/matches" aria-label="All connections">
                <ArrowUpRight size={18} />
              </Link>
            </div>
            {!!stats?.pendingRequests && (
              <Link className="empty-day" href="/matches?requests=1">
                {stats.pendingRequests} pending requests{" "}
                <ArrowRight size={16} />
              </Link>
            )}
            {stats?.recentMatches.map((user) => {
              if (!user) return null;
              const chat = threads.find((c) => c.otherUser.id === user.id);
              return (
                <div key={user.id} className="friend">
                  <Link href={"/profile/" + user.id}>
                    <UserAvatar user={user} className="size-11" />
                    <div className="min-w-0">
                      <strong className="block truncate">{user.name}</strong>
                      <small className="block truncate text-muted-foreground">
                        {commonGround(me, user)
                          .interests.slice(0, 2)
                          .join(" · ") || user.university}
                      </small>
                    </div>
                  </Link>
                  {chat && (
                    <Link
                      aria-label={"Message " + user.name}
                      className="tool grid"
                      href={"/conversations/" + chat.id}
                    >
                      <MessageCircle size={17} />
                    </Link>
                  )}
                </div>
              );
            })}
            <Link href="/discover" className="more-people">
              Discover people <ArrowRight size={15} />
            </Link>
          </section>
          {me && (
            <Link href="/profile" className="paper profile-meter">
              <div className="panel-heading">
                <h2>Your profile</h2>
                <ArrowUpRight size={17} />
              </div>
              <p className="text-sm text-muted-foreground">
                {me.interests.length
                  ? "Update the interests you want to share."
                  : "Add an interest to help others start a conversation."}
              </p>
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}
