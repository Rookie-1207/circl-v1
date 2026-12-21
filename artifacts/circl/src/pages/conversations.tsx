import { useRemember, useVisit } from "@/hooks/visit";
import { CampusPrint } from "@/components/campus-print";
import { useAuth } from "@/components/auth-provider";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { useListConversations } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/user-avatar";
import { Link } from "wouter";
import { AlertCircle, Pin } from "lucide-react";
import { format, isToday } from "date-fns";
import { Button } from "@/components/ui/button";

export default function Conversations() {
  const visit = useVisit();
  const [term, setTerm] = useRemember("inbox.search", "");
  const { data: threads, isLoading, isError, refetch } = useListConversations();

  const { user } = useAuth();
  const key = "circl-pins:" + user?.id;
  const [pins, setPins] = useState<number[]>(() => {
    try {
      const ids = JSON.parse(localStorage.getItem(key) ?? "[]");
      if (Array.isArray(ids)) return ids.filter(Number.isSafeInteger);
    } catch {}
    return [];
  });
  const [notice, announce] = useState("");
  const [unread, filter] = useRemember("inbox.unread", false);
  function toggle(id: number, name: string) {
    const pinned = pins.includes(id);
    const next = pinned ? pins.filter((i) => i !== id) : [id, ...pins];
    setPins(next);
    const result = name + (pinned ? " unpinned" : " pinned");
    try {
      localStorage.setItem(key, JSON.stringify(next));
      announce(result + " on this device.");
    } catch {
      announce(result + " until you leave the inbox. Storage unavailable.");
    }
  }
  const conversations = threads
    ?.filter(
      (c) =>
        (!unread || c.unreadCount > 0) &&
        (c.otherUser.name + " " + (c.lastMessage ?? ""))
          .toLowerCase()
          .includes(term.toLowerCase().trim()),
    )
    .sort((a, b) => Number(pins.includes(b.id)) - Number(pins.includes(a.id)));
  return (
    <div className="space-y-6 h-full flex flex-col">
      <div>
        <h1 className="text-3xl font-display font-bold tracking-tight">
          Inbox
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          <Link href="/notifications" className="text-primary">
            View alerts →
          </Link>
        </p>
      </div>

      <div className="thread-tools">
        <Input
          aria-label="Search conversations"
          type="search"
          placeholder="Search chats"
          className="bg-card"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
        <button aria-pressed={unread} onClick={() => filter(!unread)}>
          Unread
        </button>
        <p
          role="status"
          className={
            notice.includes("unavailable") ? "text-sm col-span-full" : "sr-only"
          }
        >
          {notice}
        </p>
      </div>
      <div className="flex-1 bg-card rounded-2xl border shadow-sm overflow-hidden flex flex-col">
        {isLoading ? (
          <div className="divide-y">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="p-4 flex items-center gap-4">
                <Skeleton className="h-12 w-12 rounded-full shrink-0" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-3 w-2/3" />
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center flex-1 py-10 text-center px-4">
            <div className="h-20 w-20 rounded-full bg-secondary flex items-center justify-center mb-6">
              <AlertCircle className="h-8 w-8 text-muted-foreground" />
            </div>
            <h2 className="text-xl font-display font-bold">
              Could not load messages
            </h2>
            <p className="text-muted-foreground mt-2 max-w-sm">
              Try again in a moment.
            </p>
            <Button
              className="mt-6 rounded-full"
              variant="outline"
              onClick={() => refetch()}
            >
              Retry
            </Button>
          </div>
        ) : (term || unread) && !conversations?.length ? (
          <p className="p-8 text-center">
            {unread && !term
              ? "You’re all caught up."
              : "No conversations found."}{" "}
            <button
              className="text-primary"
              onClick={() => {
                setTerm("");
                filter(false);
              }}
            >
              Show all chats
            </button>
          </p>
        ) : conversations && conversations.length > 0 ? (
          <div className="divide-y overflow-y-auto">
            {conversations.map((conv) => (
              <div
                key={conv.id}
                className="thread-row"
                data-pinned={pins.includes(conv.id)}
              >
                <Link
                  className="min-w-0 flex-1"
                  href={`/conversations/${conv.id}`}
                >
                  <div className="py-3 pl-3 sm:py-4 sm:pl-4 flex items-center gap-3 sm:gap-4 hover:bg-secondary/50 transition-colors cursor-pointer group">
                    <div className="relative shrink-0">
                      <UserAvatar
                        user={conv.otherUser}
                        className="size-11 sm:size-14"
                        showOnlineStatus
                      />
                      {conv.unreadCount > 0 && (
                        <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground font-bold border-2 border-card">
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-baseline mb-1">
                        <h2 className="font-display font-bold truncate pr-2">
                          {conv.otherUser.name}
                        </h2>
                        <span className="text-xs text-muted-foreground whitespace-nowrap font-medium">
                          {format(
                            new Date(conv.updatedAt),
                            isToday(new Date(conv.updatedAt))
                              ? "h:mm a"
                              : "d MMM",
                          )}
                        </span>
                      </div>
                      <p
                        className={`text-sm truncate ${conv.unreadCount > 0 ? "text-foreground font-medium" : "text-muted-foreground"}`}
                      >
                        {visit.get("chat.draft." + conv.id) ? (
                          <em className="text-primary">Unsent draft</em>
                        ) : (
                          conv.lastMessage || "Tap to say hello"
                        )}
                      </p>
                    </div>
                  </div>
                </Link>
                <button
                  className="pin-chat"
                  title={
                    pins.includes(conv.id) ? "Unpin chat" : "Pin on this device"
                  }
                  aria-label={"Pin chat with " + conv.otherUser.name}
                  aria-pressed={pins.includes(conv.id)}
                  onClick={() => toggle(conv.id, conv.otherUser.name)}
                >
                  <Pin size={17} />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center flex-1 py-10 text-center px-4">
            <CampusPrint scene="inbox" />
            <h2 className="text-xl font-display font-bold">No messages yet</h2>
            <p className="text-muted-foreground mt-2 max-w-sm">
              When you connect with someone, you can start chatting here.
            </p>
            <Button asChild className="mt-5 rounded-full" variant="outline">
              <Link href="/matches">View connections</Link>
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
