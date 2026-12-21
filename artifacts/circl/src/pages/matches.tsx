import { useRemember } from "@/hooks/visit";
import { commonGround } from "@/lib/common-ground";
import { CampusPrint } from "@/components/campus-print";
import { customFetch } from "@workspace/api-client-react";
import { useState } from "react";
import {
  useListConnections,
  useUpdateConnection,
  useListConversations,
  getListConnectionsQueryKey,
  getListConversationsQueryKey,
  getGetDashboardStatsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { AlertCircle, MessageCircle, Check, X, MapPin } from "lucide-react";
import { Link, useLocation, useSearch } from "wouter";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useGetMyProfile } from "@workspace/api-client-react";

export default function Matches() {
  const [connected, mark] = useState(0);
  const [filter, setFilter] = useRemember("circle.search", "");
  const search = useSearch();
  const [tab, setTab] = useRemember("circle.tab", "matches");
  const [, setLocation] = useLocation();
  const {
    data: profile,
    isLoading: profileLoading,
    isError: profileError,
    refetch: reloadProfile,
  } = useGetMyProfile();
  const {
    data: pendingConnections,
    isLoading: pendingLoading,
    isError: pendingError,
    refetch: refetchPending,
  } = useListConnections({ status: "pending" });
  const {
    data: acceptedConnections,
    isLoading: acceptedLoading,
    isError: acceptedError,
    refetch: refetchAccepted,
  } = useListConnections({ status: "accepted" });
  const { data: conversations } = useListConversations();
  const updateConnection = useUpdateConnection();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const incomingPendingConnections =
    pendingConnections?.filter((conn) => conn.toUserId === profile?.id) ?? [];

  // Build a map from userId → conversationId for direct-chat navigation
  const conversationByUserId = new Map<number, number>();
  for (const conv of conversations ?? []) {
    conversationByUserId.set(conv.otherUser.id, conv.id);
  }

  const handleUpdate = (id: number, status: "accepted" | "rejected") => {
    updateConnection.mutate(
      { id, data: { status } },
      {
        onSuccess: () => {
          if (status === "accepted") mark(id);
          toast({
            title:
              status === "accepted"
                ? "Connection accepted!"
                : "Request declined.",
          });
          // Invalidate all affected queries
          queryClient.invalidateQueries({
            queryKey: getListConnectionsQueryKey(),
          });
          queryClient.invalidateQueries({
            queryKey: getListConversationsQueryKey(),
          });
          queryClient.invalidateQueries({
            queryKey: getGetDashboardStatsQueryKey(),
          });
        },
        onError: () => {
          toast({
            title: "Something went wrong. Please try again.",
            variant: "destructive",
          });
        },
      },
    );
  };

  const outgoing =
    pendingConnections?.filter((c) => c.fromUserId === profile?.id) ?? [];
  const contacts = acceptedConnections?.filter((c) => {
    const person = c.toUserId === profile?.id ? c.fromUser : c.toUser;
    return person?.name.toLowerCase().includes(filter.trim().toLowerCase());
  });
  const isLoading = profileLoading || acceptedLoading;
  const isError = profileError || acceptedError;

  return (
    <div className="space-y-4 max-w-3xl">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-display font-bold tracking-tight">
          Your circle
        </h1>
        <Link
          href="/discover"
          className="flex items-center h-11 text-primary font-semibold text-sm"
        >
          + Find people
        </Link>
      </div>

      {connected > 0 && (
        <button key={connected} className="joined" onClick={() => mark(0)}>
          Connected · Dismiss
        </button>
      )}
      <Tabs
        key={search}
        defaultValue={search.includes("requests") ? "pending" : tab}
        onValueChange={setTab}
        className="w-full"
      >
        <TabsList className="grid w-full rounded-2xl grid-cols-3 [&>button]:rounded-xl [&>button]:px-1">
          <TabsTrigger value="matches">Friends</TabsTrigger>
          <TabsTrigger value="pending">
            Requests
            {incomingPendingConnections.length > 0 && (
              <span className="ml-1 flex h-5 min-w-5 shrink-0 px-1 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground font-bold">
                {incomingPendingConnections.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="sent">Sent</TabsTrigger>
        </TabsList>

        <TabsContent value="matches" className="mt-4">
          {isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {[...Array(4)].map((_, i) => (
                <Skeleton key={i} className="h-28 rounded-xl" />
              ))}
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <div className="h-20 w-20 rounded-full bg-secondary flex items-center justify-center mb-6">
                <AlertCircle className="h-8 w-8 text-muted-foreground" />
              </div>
              <h2 className="text-xl font-display font-bold">
                Couldn't load connections
              </h2>
              <p className="text-muted-foreground mt-2 max-w-sm">
                Try again in a moment.
              </p>
              <Button
                className="mt-6 rounded-full"
                variant="outline"
                onClick={() =>
                  profileError ? reloadProfile() : refetchAccepted()
                }
              >
                Retry
              </Button>
            </div>
          ) : acceptedConnections && acceptedConnections.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {acceptedConnections.length > 4 && (
                <input
                  type="search"
                  aria-label="Search friends"
                  className="w-full px-4 border bg-card sm:col-span-2"
                  placeholder="Search friends"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                />
              )}
              {!contacts?.length && <p role="status">No friends found.</p>}
              {contacts?.map((conn) => {
                // Show the other person, not the current user
                const user =
                  conn.toUserId === profile?.id ? conn.fromUser : conn.toUser;
                if (!user) return null;

                const convId = conversationByUserId.get(user.id);
                const shared = commonGround(profile, user).interests;

                return (
                  <Card
                    key={conn.id}
                    className="border-none shadow-sm hover-elevate transition-all"
                  >
                    <CardContent className="p-4 flex items-center gap-4">
                      <Link href={`/profile/${user.id}`}>
                        <UserAvatar
                          user={user}
                          className="h-14 w-14 cursor-pointer"
                          showOnlineStatus
                        />
                      </Link>
                      <div className="flex-1 min-w-0">
                        <Link href={`/profile/${user.id}`}>
                          <h2 className="font-display font-bold truncate hover:text-primary cursor-pointer">
                            {user.name}
                          </h2>
                        </Link>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5 truncate">
                          {!shared.length && (
                            <MapPin className="h-3 w-3 shrink-0" />
                          )}
                          <span className="truncate">
                            {shared.length
                              ? "Both enjoy " + shared.slice(0, 2).join(" · ")
                              : user.university}
                          </span>
                        </div>
                      </div>
                      <Button
                        size="icon"
                        variant="secondary"
                        className="rounded-full shrink-0 size-11 bg-primary/10 text-primary"
                        aria-label={`Message ${user.name}`}
                        onClick={() =>
                          convId
                            ? setLocation(`/conversations/${convId}`)
                            : setLocation("/conversations")
                        }
                      >
                        <MessageCircle className="h-4 w-4" />
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <CampusPrint scene="circle" />
              <h2 className="text-xl font-display font-bold">
                No connections yet
              </h2>
              <p className="text-muted-foreground mt-2 max-w-sm">
                Head over to Discover to find people with similar interests.
              </p>
              <Button asChild className="mt-5 rounded-full">
                <Link href="/discover">Go to Discover</Link>
              </Button>
            </div>
          )}
        </TabsContent>

        <TabsContent value="sent" className="mt-4 space-y-3">
          {pendingLoading || profileLoading ? (
            <Skeleton className="h-20" />
          ) : pendingError || profileError ? (
            <Button
              onClick={() =>
                profileError ? reloadProfile() : refetchPending()
              }
            >
              Retry
            </Button>
          ) : outgoing.length ? (
            outgoing.map(
              ({ id, toUser }) =>
                toUser && (
                  <div key={id}>
                    <Link
                      href={`/profile/${toUser.id}`}
                      className="flex items-center gap-3 p-4 bg-card rounded-2xl shadow-sm"
                    >
                      <UserAvatar user={toUser} className="size-12" />
                      <strong className="truncate">{toUser.name}</strong>
                      <span className="ml-auto text-xs text-muted-foreground">
                        Pending
                      </span>
                    </Link>
                    <button
                      className="min-h-11 text-primary"
                      onClick={async () => {
                        try {
                          await customFetch("/api/connections/" + id, {
                            method: "DELETE",
                          });
                          refetchPending();
                        } catch {
                          toast({
                            title: "Could not withdraw. Refresh your requests.",
                          });
                        }
                      }}
                    >
                      Withdraw request
                    </button>
                  </div>
                ),
            )
          ) : (
            <div className="text-center py-12">
              <p>No outgoing requests</p>
              <Link
                className="inline-flex items-center h-11 font-semibold text-primary"
                href="/discover"
              >
                Discover people
              </Link>
            </div>
          )}
        </TabsContent>
        <TabsContent value="pending" className="mt-4">
          {pendingLoading || profileLoading ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {[...Array(2)].map((_, i) => (
                <Skeleton key={i} className="h-36 rounded-xl" />
              ))}
            </div>
          ) : pendingError || profileError ? (
            <div className="flex flex-col items-center justify-center py-10 text-center text-muted-foreground">
              <AlertCircle className="h-10 w-10 mb-4 opacity-20" />
              <p>Couldn't load pending requests.</p>
              <Button
                className="mt-6 rounded-full"
                variant="outline"
                onClick={() =>
                  profileError ? reloadProfile() : refetchPending()
                }
              >
                Retry
              </Button>
            </div>
          ) : incomingPendingConnections.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {incomingPendingConnections.map((conn) => {
                const user = conn.fromUser;
                if (!user) return null;

                return (
                  <Card
                    key={conn.id}
                    className="border-none shadow-sm animate-in fade-in zoom-in-95"
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start gap-4">
                        <Link href={`/profile/${user.id}`}>
                          <UserAvatar
                            user={user}
                            className="h-14 w-14 cursor-pointer"
                          />
                        </Link>
                        <div className="flex-1 min-w-0">
                          <Link href={`/profile/${user.id}`}>
                            <h2 className="font-display font-bold truncate hover:text-primary cursor-pointer">
                              {user.name}
                            </h2>
                          </Link>
                          <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5 truncate">
                            <MapPin className="h-3 w-3 shrink-0" />
                            <span className="truncate">{user.university}</span>
                          </div>
                          <p className="text-xs mt-2 text-muted-foreground">
                            Wants to connect with you
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2 mt-4">
                        <Button
                          variant="outline"
                          className="flex-1 rounded-xl h-11"
                          onClick={() => handleUpdate(conn.id, "rejected")}
                          disabled={updateConnection.isPending}
                        >
                          <X className="h-4 w-4 mr-2" /> Decline
                        </Button>
                        <Button
                          className="flex-1 rounded-xl h-11"
                          onClick={() => handleUpdate(conn.id, "accepted")}
                          disabled={updateConnection.isPending}
                        >
                          <Check className="h-4 w-4 mr-2" /> Accept
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-10 text-center text-muted-foreground">
              <Check className="h-10 w-10 mb-4 opacity-20" />
              <p className="font-medium">All caught up</p>
              <p className="text-sm mt-1">No pending requests right now.</p>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
