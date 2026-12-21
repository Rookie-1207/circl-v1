import { useRemember } from "@/hooks/visit";
import { X } from "lucide-react";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";
import {
  useListNotifications,
  useClearReadNotifications,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  getListNotificationsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  AlertCircle,
  Bell,
  Check,
  MessageCircle,
  UserPlus,
  Flame,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Link } from "wouter";
import { cn } from "@/lib/utils";
import { UserAvatar } from "@/components/user-avatar";

export default function Notifications() {
  const queryClient = useQueryClient();
  const {
    data: notifications,
    isLoading,
    isError,
    refetch,
  } = useListNotifications();
  const { toast } = useToast();
  const fail = () =>
    toast({
      title: "Couldn’t update alerts. Try again.",
      variant: "destructive",
    });
  const clear = useClearReadNotifications({
    mutation: {
      onSuccess: async () => {
        await invalidateNotifications();
        toast({ title: "Read alerts cleared" });
      },
      onError: fail,
    },
  });

  // Invalidate so the layout badge updates immediately
  const invalidateNotifications = () =>
    queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() });

  // Hook callbacks still run when the alert link navigates away.
  const mutation = { onSuccess: invalidateNotifications, onError: fail };
  const markAllRead = useMarkAllNotificationsRead({ mutation });
  const markRead = useMarkNotificationRead({ mutation });
  const handleMarkAll = () => markAllRead.mutate(undefined);
  const handleNotificationClick = (id: number, isRead: boolean) => {
    if (!isRead) markRead.mutate({ id });
  };

  const getIcon = (type: string) => {
    switch (type) {
      case "connection_request":
        return <UserPlus className="h-4 w-4 text-blue-500" />;
      case "connection_accepted":
        return <Check className="h-4 w-4 text-green-500" />;
      case "message":
        return <MessageCircle className="h-4 w-4 text-primary" />;
      case "match":
        return <Flame className="h-4 w-4 text-orange-500" />;
      default:
        return <Bell className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getBgColor = (type: string) => {
    switch (type) {
      case "connection_request":
        return "bg-blue-500/10";
      case "connection_accepted":
        return "bg-green-500/10";
      case "message":
        return "bg-primary/10";
      case "match":
        return "bg-orange-500/10";
      default:
        return "bg-secondary";
    }
  };

  const getLink = (type: string, actorId?: number | null) => {
    if (type === "activity") return "/happening-now?mine=1";
    if (type === "connection_request") return "/matches?requests=1";
    if (type === "message") return "/conversations";
    if (type === "match") return "/matches";
    if (actorId) return `/profile/${actorId}`;
    return "#";
  };

  const [unreadOnly, setUnreadOnly] = useState(false);
  const [hidden, hide] = useRemember<number[]>("alerts.hidden", []);
  const displayed = notifications?.filter(
    (n) => !n.isRead || (!unreadOnly && !hidden.includes(n.id)),
  );
  const hasUnread = notifications?.some((n) => !n.isRead);

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight">
            Alerts
          </h1>
        </div>
        {hasUnread && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleMarkAll}
            disabled={markAllRead.isPending}
            className="rounded-full"
          >
            <Check className="h-4 w-4 mr-2" />
            Mark all read
          </Button>
        )}
      </div>

      <div className="alert-filters flex flex-wrap items-center gap-2">
        {["All", "Unread"].map((label, i) => (
          <Button
            size="sm"
            key={label}
            onClick={() => setUnreadOnly(Boolean(i))}
            aria-pressed={unreadOnly === Boolean(i)}
            variant={unreadOnly === Boolean(i) ? "default" : "outline"}
          >
            {label}
          </Button>
        ))}
        {!unreadOnly && notifications?.some((n) => n.isRead) && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                className="ml-auto px-2"
                disabled={clear.isPending || markAllRead.isPending}
              >
                Clear read
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogTitle>Clear read alerts?</AlertDialogTitle>
              <AlertDialogDescription>
                This permanently deletes all your read alerts. Unread alerts,
                requests and chats stay in place.
              </AlertDialogDescription>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => clear.mutate(undefined)}>
                  Clear read alerts
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
      {!unreadOnly && notifications?.some((n) => hidden.includes(n.id)) && (
        <div
          role="status"
          className="flex items-center justify-between text-sm"
        >
          <span>Hidden for this visit</span>
          <button
            className="text-primary min-h-11 px-3"
            onClick={() => hide([])}
          >
            Undo
          </button>
        </div>
      )}
      <div className="bg-card rounded-2xl border shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="divide-y">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="p-4 flex gap-4">
                <Skeleton className="h-12 w-12 rounded-full" />
                <div className="space-y-2 flex-1 pt-1">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/4" />
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center py-20 text-center px-4">
            <div className="h-20 w-20 rounded-full bg-secondary flex items-center justify-center mb-6">
              <AlertCircle className="h-8 w-8 text-muted-foreground" />
            </div>
            <h2 className="text-xl font-display font-bold">
              Couldn't load alerts
            </h2>
            <p className="text-muted-foreground mt-2 max-w-sm">
              Try again in a moment.
            </p>
            <Button
              variant="outline"
              className="mt-6 rounded-full"
              onClick={() => refetch()}
            >
              Retry
            </Button>
          </div>
        ) : displayed && displayed.length > 0 ? (
          <div className="divide-y">
            {displayed.map((notif) => {
              const link =
                notif.type === "expired"
                  ? "/dashboard?instant=1"
                  : notif.type === "safety"
                    ? "/settings"
                    : notif.activityId
                      ? "/happening-now?plan=" + notif.activityId
                      : getLink(notif.type, notif.actorId);

              return (
                <div key={notif.id} className="flex items-center alert-row">
                  <Link
                    href={link}
                    className={cn(
                      "flex-1 min-w-0 p-4 flex gap-4 transition-colors hover:bg-secondary/50 cursor-pointer",
                      !notif.isRead ? "bg-primary/5" : "",
                    )}
                    onClick={() =>
                      handleNotificationClick(notif.id, notif.isRead)
                    }
                  >
                    <div className="shrink-0 pt-1">
                      {notif.actor ? (
                        <div className="relative">
                          <UserAvatar
                            user={notif.actor}
                            className="h-10 w-10"
                          />
                          <div
                            className={cn(
                              "absolute -bottom-1 -right-1 h-5 w-5 rounded-full border-2 border-card flex items-center justify-center",
                              getBgColor(notif.type),
                            )}
                          >
                            {getIcon(notif.type)}
                          </div>
                        </div>
                      ) : (
                        <div
                          className={cn(
                            "h-10 w-10 rounded-full flex items-center justify-center",
                            getBgColor(notif.type),
                          )}
                        >
                          {getIcon(notif.type)}
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p
                        className={cn(
                          "text-sm break-words",
                          !notif.isRead && "font-medium text-foreground",
                        )}
                      >
                        {notif.message}
                      </p>

                      <p className="text-xs text-muted-foreground mt-1 font-medium">
                        {formatDistanceToNow(new Date(notif.createdAt), {
                          addSuffix: true,
                        })}
                      </p>
                    </div>

                    {!notif.isRead && (
                      <div className="shrink-0 flex items-center justify-center pt-2">
                        <div className="h-2 w-2 rounded-full bg-primary" />
                      </div>
                    )}
                  </Link>
                  {notif.isRead && (
                    <button
                      aria-label="Hide read alert for this visit"
                      onClick={() => hide((prev) => [...prev, notif.id])}
                      className="size-11 shrink-0 grid place-items-center text-muted-foreground"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-center px-4">
            <div className="h-20 w-20 rounded-full bg-secondary flex items-center justify-center mb-6">
              <Bell className="h-8 w-8 text-muted-foreground" />
            </div>
            <h2 className="text-xl font-display font-bold">All caught up</h2>
            <p className="text-muted-foreground mt-2 max-w-sm">
              Nothing new right now. We'll let you know when something happens.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
