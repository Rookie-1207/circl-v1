import {
  useGetMyProfile,
  getGetMyProfileQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { useEffect, type ReactNode } from "react";
import { useLocation } from "wouter";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/components/auth-provider";
import { useToast } from "@/hooks/use-toast";

const authRoutes = new Set([
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
]);

const REDIRECT_KEY = "circl_redirect_after_login";

function AuthLoading() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background">
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <Spinner className="h-5 w-5" />
        Checking your session...
      </div>
    </div>
  );
}

export function AuthGate({ children }: { children: ReactNode }) {
  const [location, setLocation] = useLocation();
  const { isAuthenticated, isLoading, sessionExpired, clearSessionExpired } =
    useAuth();
  const isAuthRoute =
    authRoutes.has(location) && location !== "/reset-password";
  const { toast } = useToast();

  useEffect(() => {
    if (isLoading || location === "/reset-password") return;

    if (!isAuthenticated && !isAuthRoute) {
      // Preserve the intended destination so we can redirect back after login
      if (location !== "/" && location !== "/dashboard") {
        const query = new URLSearchParams(window.location.search);
        const plan = query.get("plan");
        const suffix =
          location === "/happening-now" && plan && /^\d+$/.test(plan)
            ? "?plan=" + plan
            : location === "/matches" && query.has("requests")
              ? "?requests=1"
              : "";
        sessionStorage.setItem(REDIRECT_KEY, location + suffix);
      }

      if (sessionExpired) {
        clearSessionExpired();
        toast({
          title: "Your session has expired",
          description: "Please sign in again to continue.",
        });
      }

      setLocation("/login", { replace: true });
      return;
    }

    if (isAuthenticated && isAuthRoute) {
      // After login, redirect to intended destination if stored
      const pending = sessionStorage.getItem(REDIRECT_KEY);
      if (pending) {
        sessionStorage.removeItem(REDIRECT_KEY);
        setLocation(
          /^\/[a-z-]+(?:\/\d+)?(?:\?(?:requests|plan)=\d+)?$/.test(pending)
            ? pending
            : "/dashboard",
          { replace: true },
        );
      } else {
        setLocation("/dashboard", { replace: true });
      }
    }
  }, [
    isAuthenticated,
    isAuthRoute,
    isLoading,
    location,
    sessionExpired,
    clearSessionExpired,
    setLocation,
    toast,
  ]);

  if (isLoading) return <AuthLoading />;
  if (!isAuthenticated && !isAuthRoute && location !== "/reset-password")
    return null;
  if (isAuthenticated && isAuthRoute) return null;

  if (isAuthenticated && location !== "/reset-password")
    return <CampusAccess>{children}</CampusAccess>;
  return <>{children}</>;
}

function CampusAccess({ children }: { children: ReactNode }) {
  const { logout } = useAuth();
  const profile = useGetMyProfile({
    query: {
      queryKey: getGetMyProfileQueryKey(),
      staleTime: 30000,
      refetchOnWindowFocus: true,
      refetchInterval: 60000,
    },
  });
  if (profile.isLoading) return <AuthLoading />;
  const code = (profile.error as { status?: number } | null)?.status;
  if (profile.isError && (!profile.data || code === 401 || code === 403)) {
    return (
      <main className="recovery min-h-dvh grid place-items-center bg-background px-5">
        <section className="max-w-sm rounded-3xl border bg-card p-6 space-y-4 shadow-sm">
          <p className="font-bold text-primary">Circl</p>
          <h1 className="font-display text-2xl font-bold">
            {code === 403
              ? "Campus approval required"
              : code === 401
                ? "Sign in again"
                : "Connection interrupted"}
          </h1>
          <p role="alert" className="text-sm text-muted-foreground">
            {code === 403
              ? "Your account needs a current campus approval. Contact your pilot coordinator, then sign out and back in after approval. Please don’t send ID documents in chat."
              : code === 401
                ? "Your session or account is no longer active. Sign out before trying again."
                : "We couldn’t check your account. Check your internet connection and try again."}
          </p>
          <div className="flex gap-3">
            <Button
              disabled={profile.isFetching}
              onClick={() => profile.refetch()}
            >
              Check again
            </Button>
            <Button variant="outline" onClick={() => logout()}>
              Sign out
            </Button>
          </div>
        </section>
      </main>
    );
  }
  return <>{children}</>;
}
