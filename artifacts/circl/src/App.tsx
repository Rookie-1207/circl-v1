import { navigateWithMotion } from "./components/navigation-motion";
import { Opening } from "./components/opening";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Suspense, lazy } from "react";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch, Router as WouterRouter } from "wouter";
import { ThemeProvider } from "@/components/theme-provider";
import { AuthGate } from "@/components/auth-gate";
import { AuthProvider } from "@/components/auth-provider";
import { ErrorBoundary } from "@/components/error-boundary";

const ProtectedRoutes = lazy(() => import("./protected-routes"));
const Login = lazy(() => import("@/pages/login"));
const ForgotPassword = lazy(() => import("@/pages/forgot-password"));
const ResetPassword = lazy(() => import("@/pages/reset-password"));
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

function Router() {
  return (
    <AuthGate>
      <Switch>
        <Route path="/login" component={Login} />
        <Route path="/signup" component={Login} />
        <Route path="/forgot-password" component={ForgotPassword} />
        <Route path="/reset-password" component={ResetPassword} />
        <Route component={ProtectedRoutes} />
      </Switch>
    </AuthGate>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ThemeProvider>
            <Opening />
            <TooltipProvider>
              <WouterRouter
                aroundNav={navigateWithMotion}
                base={import.meta.env.BASE_URL.replace(/\/$/, "")}
              >
                <ErrorBoundary>
                  <Suspense
                    fallback={
                      <div role="status" className="arrival">
                        <img src="/favicon.svg" width="48" alt="" />
                        Loading Circl…
                      </div>
                    }
                  >
                    <Router />
                  </Suspense>
                </ErrorBoundary>
              </WouterRouter>
              <Toaster />
            </TooltipProvider>
          </ThemeProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
