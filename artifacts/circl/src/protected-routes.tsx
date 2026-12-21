import { VisitProvider } from "./hooks/visit";
import { useEffect } from "react";
import { Route, Switch, useLocation } from "wouter";
import { Layout } from "@/components/layout";
import Dashboard from "@/pages/dashboard";
import Discover from "@/pages/discover";
import HappeningNow from "@/pages/happening-now";
import Matches from "@/pages/matches";
import Conversations from "@/pages/conversations";
import Chat from "@/pages/chat";
import Profile from "@/pages/profile";
import ViewProfile from "@/pages/view-profile";
import Notifications from "@/pages/notifications";
import Settings from "@/pages/settings";
import NotFound from "@/pages/not-found";
function RedirectToDashboard() {
  const [, setLocation] = useLocation();
  useEffect(() => {
    setLocation("/dashboard", { replace: true });
  }, [setLocation]);
  return null;
}

// Load these screens together after authentication. Switching tabs must never
// suspend the shared navigation shell or wait on a new JavaScript chunk.
export default function ProtectedRoutes() {
  return (
    <VisitProvider>
      <Layout>
        <Switch>
          <Route path="/" component={RedirectToDashboard} />
          <Route path="/dashboard" component={Dashboard} />
          <Route path="/discover" component={Discover} />
          <Route path="/happening-now" component={HappeningNow} />
          <Route path="/matches" component={Matches} />
          <Route path="/conversations" component={Conversations} />
          <Route path="/conversations/:id" component={Chat} />
          <Route path="/profile" component={Profile} />
          <Route path="/profile/:id" component={ViewProfile} />
          <Route path="/notifications" component={Notifications} />
          <Route path="/settings" component={Settings} />
          <Route component={NotFound} />
        </Switch>
      </Layout>
    </VisitProvider>
  );
}
