import { revealPalette } from "./print-motion";
import { flushSync } from "react-dom";
import { useReturnFocus } from "@/hooks/use-return-focus";
import { useEffect, useLayoutEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  House,
  Compass,
  CalendarDays,
  Users,
  MessageCircle,
  Bell,
  Settings,
  Plus,
  Search,
  UserRound,
  Moon,
  Sun,
  ArrowUpRight,
} from "lucide-react";
import {
  useListNotifications,
  useListConversations,
  getListNotificationsQueryKey,
  getListConversationsQueryKey,
  useGetMyProfile,
  useListActivities,
} from "@workspace/api-client-react";
import { useTheme } from "./theme-provider";
import { UserAvatar } from "./user-avatar";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "./ui/command";

export function Brand() {
  return (
    <Link href="/dashboard" className="brand">
      <img src="/favicon.svg" width="38" height="38" alt="" />
      Circl
    </Link>
  );
}
export function Layout({ children }: { children: React.ReactNode }) {
  const [location, go] = useLocation();
  const returnFocus = useReturnFocus();
  const [open, setOpen] = useState(false);
  const { prefs, save } = useTheme();
  const { data: me } = useGetMyProfile();
  const { data: notifications = [] } = useListNotifications({
    query: { queryKey: getListNotificationsQueryKey(), refetchInterval: 30000 },
  });
  const { data: chats = [] } = useListConversations({
    query: { queryKey: getListConversationsQueryKey(), refetchInterval: 30000 },
  });
  const { data: activities = [] } = useListActivities(undefined, {
    query: { enabled: open, queryKey: ["quick-plans"] },
  });
  const unread = notifications.filter((n) => !n.isRead).length;
  const nav = [
    { icon: House, label: "Home", href: "/dashboard" },
    { icon: Compass, label: "Discover", href: "/discover" },
    { icon: CalendarDays, label: "Plans", href: "/happening-now" },
    { icon: Users, label: "Circle", href: "/matches" },
    {
      icon: MessageCircle,
      label: "Inbox",
      href: "/conversations",
      count: chats.reduce((n, c) => n + c.unreadCount, 0),
    },
    { icon: Bell, label: "Alerts", href: "/notifications", count: unread },
    { icon: UserRound, label: "Profile", href: "/profile" },
    { icon: Settings, label: "Settings", href: "/settings" },
  ];
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [location]);
  function jump(url: string) {
    setOpen(false);
    go(url);
  }
  const active = nav.findIndex(
    (n) => location === n.href || location.startsWith(n.href + "/"),
  );
  const links = nav.map(({ icon: Icon, label, href, count }) => (
    <Link
      key={href}
      aria-current={
        location === href || location.startsWith(href + "/")
          ? "page"
          : undefined
      }
      className="way"
      href={href}
    >
      <Icon size={19} />
      {label}
      {!!count && <b>{count}</b>}
    </Link>
  ));
  return (
    <div className="shell">
      <aside className="rail">
        <Brand />
        <nav>{links.slice(0, 6)}</nav>
        <Link className="action mt-5" href="/happening-now?create=1">
          <Plus size={17} />
          New activity
        </Link>
        <div className="mt-auto pt-8">
          {links[7]}
          {me && (
            <Link href="/profile" className="identity">
              <UserAvatar user={me} />
              <div className="min-w-0">
                <strong className="block truncate">{me.name}</strong>
                <span className="block truncate text-xs text-muted-foreground">
                  {me.university}
                </span>
              </div>
            </Link>
          )}
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="mast">
          <Brand />
          <div className="hidden lg:flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <span>Campus</span>
            <span className="opacity-50">/</span>
            <strong className="text-foreground">
              {nav.find((n) => location.startsWith(n.href))?.label}
            </strong>
          </div>
          <button
            className="finder"
            aria-label="Search Circl"
            onClick={() => setOpen(true)}
          >
            <Search size={17} />
            <span>Search Circl</span>
            <kbd>⌘ K</kbd>
          </button>
          {location !== "/settings" && (
            <button
              className="tool grid shade-toggle"
              aria-label="Toggle dark mode"
              onClick={(event) =>
                revealPalette(event.currentTarget, () =>
                  flushSync(() => {
                    save({
                      ...prefs,
                      system: false,
                      palette: document.documentElement.classList.contains(
                        "dark",
                      )
                        ? prefs.light
                        : prefs.dark,
                    });
                  }),
                )
              }
            >
              <Moon size={18} />
              <Sun size={18} />
            </button>
          )}
          <Link
            className="tool grid lg:hidden"
            aria-label="Settings"
            href="/settings"
          >
            <Settings size={18} />
          </Link>
          <Link
            className="tool grid"
            aria-label={unread + " unread alerts"}
            href="/notifications"
          >
            <Bell size={18} />
            {unread > 0 && <i />}
          </Link>
          <Link href="/profile" className="flex">
            <span className="sr-only">Profile</span>
            {me ? (
              <UserAvatar user={me} className="size-10" />
            ) : (
              <UserRound size={20} />
            )}
          </Link>
        </header>
        <main
          className="stage"
          data-route={location.split("/")[1]}
          data-tab={
            active >= 0 && active < 5 && location === nav[active].href
              ? nav[active].href.slice(1)
              : undefined
          }
          key={location}
        >
          {children}
        </main>
      </div>
      <nav className="dock" aria-label="Main">
        {active >= 0 && active < 5 && (
          <span
            className="traveler"
            style={{ transform: "translateX(" + active * 100 + "%)" }}
          />
        )}
        {links.slice(0, 5)}
      </nav>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent {...returnFocus} className="overflow-hidden p-0 gap-0">
          <DialogTitle className="sr-only">Search Circl</DialogTitle>
          <Command>
            <CommandInput placeholder="Search activities, conversations and pages…" />
            <CommandList className="max-h-[55dvh] p-2">
              <CommandEmpty>
                No results. Try another name or activity.
              </CommandEmpty>
              <CommandGroup heading="Quick actions">
                <CommandItem onSelect={() => jump("/happening-now?create=1")}>
                  <Plus size={16} />
                  Create activity
                </CommandItem>
                {nav.map((n) => (
                  <CommandItem key={n.href} onSelect={() => jump(n.href)}>
                    <n.icon size={16} />
                    {n.label}
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandGroup heading="Upcoming activities">
                {activities.map((a) => (
                  <CommandItem
                    key={a.id}
                    value={a.title + " " + a.location + " " + a.id}
                    onSelect={() => jump("/happening-now?plan=" + a.id)}
                  >
                    <ArrowUpRight size={16} />
                    {a.title} · {a.location}
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandGroup heading="Chats">
                {chats.map((c) => (
                  <CommandItem
                    key={c.id}
                    value={c.otherUser.name + " chat " + c.id}
                    onSelect={() => jump("/conversations/" + c.id)}
                  >
                    <MessageCircle size={16} />
                    {c.otherUser.name}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>
    </div>
  );
}
