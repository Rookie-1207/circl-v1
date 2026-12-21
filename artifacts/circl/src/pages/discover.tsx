import { useRemember } from "@/hooks/visit";
import { commonGround, signature } from "@/lib/common-ground";
import { useFilterStrip } from "@/hooks/use-filter-strip";
import { CampusPrint } from "@/components/campus-print";
import { Print } from "@/components/worlds";
import { useMemo, useState } from "react";
import {
  useDiscoverUsers,
  useGetMyProfile,
  useCreateConnection,
  getListConnectionsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, Search, MapPin, Check, X, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/user-avatar";
import { useToast } from "@/hooks/use-toast";

import { Link } from "wouter";

export default function Discover() {
  const { data: me } = useGetMyProfile();
  const [search, setSearch] = useRemember("discover.search", "");
  const [category, setCategory] = useRemember("discover.category", "All");
  const scrollRef = useFilterStrip(category);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Track per-user pending mutations so only the acted-on card shows a spinner
  const [pendingIds, setPendingIds] = useState<Set<number>>(new Set());
  // Track acted-on users so they're hidden immediately (optimistic)
  const [actedIds, setActedIds] = useState<Set<number>>(new Set());

  const [skipped, setSkipped] = useRemember<number[]>("discover.skips", []);
  const [offset, setOffset] = useRemember("discover.page", 0);
  const queryParams = {
    offset,
    ...(search ? { search } : {}),
    ...(category !== "All" ? { category } : {}),
  };

  const { data: allResults } = useDiscoverUsers();
  const {
    data: results,
    isLoading,
    isError,
    refetch,
  } = useDiscoverUsers(
    Object.keys(queryParams).length > 0 ? queryParams : undefined,
  );
  const createConnection = useCreateConnection();

  const categories = useMemo(() => {
    const liveCategories = new Set<string>();
    for (const result of allResults ?? []) {
      for (const item of result.user.lookingFor) {
        liveCategories.add(item);
      }
    }
    if (category !== "All") {
      liveCategories.add(category);
    }
    return ["All", ...Array.from(liveCategories).sort()];
  }, [allResults, category]);

  const handleConnect = (userId: number) => {
    if (pendingIds.has(userId)) return;
    setPendingIds((s) => new Set(s).add(userId));

    createConnection.mutate(
      { data: { toUserId: userId, action: "connect" } },
      {
        onSuccess: () => {
          toast({ title: "Request sent!" });
          setActedIds((s) => new Set(s).add(userId));
          // Invalidate connections list so Matches tab stays in sync
          queryClient.invalidateQueries({
            queryKey: getListConnectionsQueryKey(),
          });
        },
        onError: () => {
          toast({
            title: "Couldn't send request. Please try again.",
            variant: "destructive",
          });
        },
        onSettled: () => {
          setPendingIds((s) => {
            const next = new Set(s);
            next.delete(userId);
            return next;
          });
        },
      },
    );
  };

  // A skip lasts only for this visit and never creates a relationship.
  const visibleResults = results?.filter((r) => !skipped.includes(r.user.id));

  return (
    <div className="people space-y-3 sm:space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end justify-between">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight">
            Discover
          </h1>
          <p className="hidden sm:block text-muted-foreground mt-1 text-sm">
            Find your next campus connection.
          </p>
        </div>
        <div className="relative w-full md:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            aria-label="Search people"
            type="search"
            placeholder="Name, bio or university"
            className="pl-9 bg-card"
            value={search}
            onChange={(e) => (setOffset(0), setSearch(e.target.value))}
          />
        </div>
      </div>

      {categories.length > 1 && (
        <div
          ref={scrollRef}
          className="filter-strip flex gap-2 overflow-x-auto pb-2 scrollbar-hide"
        >
          {categories.map((cat) => (
            <Button
              key={cat}
              aria-pressed={category === cat}
              variant={category === cat ? "default" : "secondary"}
              size="sm"
              className="rounded-full whitespace-nowrap"
              onClick={() => (setOffset(0), setCategory(cat))}
            >
              {cat}
            </Button>
          ))}
        </div>
      )}

      {!!skipped.length && (
        <div className="flex flex-wrap items-center justify-between text-sm bg-card rounded-xl px-3">
          <span>{skipped.length} skipped</span>
          <Button
            variant="ghost"
            onClick={() => setSkipped((ids) => ids.slice(0, -1))}
          >
            Undo last
          </Button>
          {skipped.length > 1 && (
            <Button variant="ghost" onClick={() => setSkipped([])}>
              Show all
            </Button>
          )}
        </div>
      )}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="rounded-2xl overflow-hidden bg-card">
              <Skeleton className="h-24" />
              <div className="px-5 pb-5 space-y-3">
                <Skeleton className="-mt-10 size-20 rounded-full" />
                <Skeleton className="h-6 w-2/3" />
                <Skeleton className="h-4 w-4/5" />
                <Skeleton className="h-11" />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center justify-center py-10 text-center">
          <div className="h-20 w-20 rounded-full bg-secondary flex items-center justify-center mb-6">
            <AlertCircle className="h-8 w-8 text-muted-foreground" />
          </div>
          <h2 className="text-xl font-display font-bold">
            Couldn't load people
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
      ) : visibleResults && visibleResults.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visibleResults.map((result, index) => {
            const ground = commonGround(me, result.user);
            const shared = [
              ...ground.interests,
              ...ground.activities,
              ...ground.availability,
            ];
            const isPending = pendingIds.has(result.user.id);
            const requested = actedIds.has(result.user.id);
            return (
              <Card
                key={result.user.id}
                className="overflow-hidden border-none shadow-sm hover-elevate transition-all animate-in fade-in slide-in-from-bottom-8"
                style={{ animationDelay: `${Math.min(index, 4) * 60}ms` }}
              >
                <div className="profile-cover">
                  <Print {...signature(result.user.interests)} />
                </div>
                <CardContent className="px-6 pb-4 pt-0 relative">
                  <div className="flex justify-between items-end mb-4">
                    <div className="-mt-12">
                      <UserAvatar
                        user={result.user}
                        className="h-24 w-24 border-4 border-card shadow-sm"
                        showOnlineStatus
                      />
                    </div>
                  </div>

                  <Link href={`/profile/${result.user.id}`}>
                    <h2 className="font-display font-bold text-xl hover:text-primary transition-colors">
                      {result.user.name}
                    </h2>
                  </Link>
                  <div className="flex items-center gap-1.5 text-muted-foreground text-sm mt-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {result.user.university}
                  </div>

                  {shared.length > 0 && (
                    <Link
                      href={`/profile/${result.user.id}?intersection=1`}
                      className="flex items-center min-h-11 text-sm font-medium text-primary [overflow-wrap:anywhere]"
                    >
                      In common · {shared.slice(0, 3).join(" · ")} ↗
                    </Link>
                  )}
                  {result.user.bio && (
                    <p className="mt-4 text-sm line-clamp-2 text-foreground/80">
                      {result.user.bio}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {result.user.interests.slice(0, 3).map((interest) => (
                      <Badge
                        key={interest}
                        variant="secondary"
                        className="text-xs font-medium px-2 py-0"
                      >
                        {interest}
                      </Badge>
                    ))}
                    {result.user.interests.length > 3 && (
                      <Badge
                        variant="secondary"
                        className="text-xs font-medium px-2 py-0"
                      >
                        +{result.user.interests.length - 3}
                      </Badge>
                    )}
                  </div>
                </CardContent>
                <CardFooter className="person-actions px-4 sm:px-6 py-3 bg-secondary/30 flex gap-3">
                  <Button
                    variant="outline"
                    className="w-full rounded-xl hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30"
                    onClick={() =>
                      setSkipped((ids) => [...ids, result.user.id])
                    }
                    disabled={isPending}
                    aria-label={`Skip ${result.user.name}`}
                  >
                    {isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <X className="h-4 w-4 mr-2" />
                    )}
                    Skip
                  </Button>
                  <Button
                    className="w-full rounded-xl"
                    onClick={() => handleConnect(result.user.id)}
                    disabled={isPending || requested}
                    aria-label={
                      requested
                        ? "Requested"
                        : `Connect with ${result.user.name}`
                    }
                  >
                    {isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <Check
                        key={String(requested)}
                        className={
                          requested
                            ? "confirmation-mark h-4 w-4 mr-2"
                            : "h-4 w-4 mr-2"
                        }
                      />
                    )}
                    {requested ? "Requested" : "Connect"}
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-10 text-center">
          <CampusPrint scene="discover" />
          <h2 className="text-xl font-display font-bold">
            {search || category !== "All"
              ? "No matches found"
              : "You’re caught up"}
          </h2>
          <p className="text-muted-foreground mt-2 max-w-sm">
            {search || category !== "All"
              ? "No one matches your current filters. Clear them to see more people."
              : offset || results?.length === 30
                ? "Try another page or explore campus plans."
                : "Meet people through a shared plan while you wait for new profiles."}
          </p>
          {!search && category === "All" && (
            <Button asChild className="mt-5">
              <Link href="/happening-now">Explore plans</Link>
            </Button>
          )}
          {(search || category !== "All") && (
            <Button
              variant="outline"
              className="mt-6 rounded-full"
              onClick={() => {
                setOffset(0);
                setSearch("");
                setCategory("All");
              }}
            >
              Clear Filters
            </Button>
          )}
        </div>
      )}
      {(offset > 0 || results?.length === 30) && (
        <div className="flex justify-between">
          <Button
            variant="outline"
            disabled={!offset || isLoading}
            onClick={() => setOffset(Math.max(0, offset - 30))}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            disabled={results?.length !== 30 || isLoading}
            onClick={() =>
              setOffset(
                offset +
                  (results?.filter((r) => !actedIds.has(r.user.id)).length ??
                    0),
              )
            }
          >
            Next people
          </Button>
        </div>
      )}
    </div>
  );
}
