import { Gallery } from "@/components/worlds";
import { customFetch } from "@workspace/api-client-react";
import { Cases } from "@/components/cases";
import { useQueryClient, useQuery, useMutation } from "@tanstack/react-query";
import {
  getPreferences,
  updatePreferences,
  type Preferences,
} from "@workspace/api-client-react";
import { useState } from "react";
import { palettes, useTheme } from "@/components/theme-provider";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Moon,
  Sun,
  Monitor,
  LogOut,
  Trash2,
  UserX,
  ShieldOff,
} from "lucide-react";
import {
  useGetMyProfile,
  useDeleteMyAccount,
  useListBlockedUsers,
  useUnblockUser,
} from "@workspace/api-client-react";
import { useAuth } from "@/components/auth-provider";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { UserAvatar } from "@/components/user-avatar";

export default function Settings() {
  const queryClient = useQueryClient();
  const { theme, setTheme, palette, setPalette } = useTheme();
  const { data: profile } = useGetMyProfile();
  const { logout, session } = useAuth();
  const { toast } = useToast();

  const prefs = useQuery<Preferences>({
    queryKey: ["preferences", session?.user.id],
    queryFn: () => getPreferences(),
  });
  const save = useMutation({
    mutationFn: (data: Preferences) => updatePreferences(data),
    onSuccess: async () => {
      await prefs.refetch();
    },
    onError: () =>
      toast({ title: "Could not save preferences", variant: "destructive" }),
  });
  // Delete account state
  const [deletePassword, setDeletePassword] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const deleteAccount = useDeleteMyAccount();

  // Blocked users
  const {
    data: blockedUsers,
    isError: blocksError,
    isLoading: blocksLoading,
    refetch: refetchBlocked,
  } = useListBlockedUsers();
  const unblockUser = useUnblockUser();

  const handleLogout = async () => {
    const error = await logout();
    if (error) {
      toast({ title: error.message, variant: "destructive" });
    }
  };

  const handleDeleteAccount = async () => {
    if (!deletePassword.trim()) {
      toast({
        title: "Please enter your password to confirm.",
        variant: "destructive",
      });
      return;
    }
    if (!session?.user?.email) {
      toast({
        title: "Could not find your account email.",
        variant: "destructive",
      });
      return;
    }

    setIsDeleting(true);

    // Step 1: Verify password via Supabase re-authentication
    const { error: verifyError } = await supabase!.auth.signInWithPassword({
      email: session.user.email,
      password: deletePassword,
    });

    if (verifyError) {
      setIsDeleting(false);
      toast({
        title: "Incorrect password",
        description: "Please double-check your password and try again.",
        variant: "destructive",
      });
      return;
    }

    // Step 2: Soft-delete account via API
    deleteAccount.mutate(undefined, {
      onSuccess: async () => {
        toast({
          title: "Account deleted",
          description:
            "Your account has been scheduled for permanent deletion in 30 days. You have been signed out.",
        });
        setDeleteDialogOpen(false);
        try {
          for (const prefix of [
            "circl:solo:v1:",
            "circl:classes:",
            "circl:pilot:v1:",
          ])
            localStorage.removeItem(prefix + session.user.id);
        } catch {
          toast({
            title:
              "Clear this browser’s site data to remove local focus history.",
          });
        }
        // Step 3: Sign out immediately
        await logout();
      },
      onError: () => {
        setIsDeleting(false);
        toast({
          title: "Something went wrong",
          description: "Could not delete your account. Please try again.",
          variant: "destructive",
        });
      },
    });
  };

  const handleUnblock = (userId: number, userName: string) => {
    unblockUser.mutate(
      { id: userId },
      {
        onSuccess: () => {
          toast({ title: `${userName} has been unblocked.` });
          queryClient.invalidateQueries();
        },
        onError: () => {
          toast({
            title: "Failed to unblock user. Please try again.",
            variant: "destructive",
          });
        },
      },
    );
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div>
        <h1 className="text-3xl font-display font-bold tracking-tight">
          Settings
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Manage your account preferences and app experience.
        </p>
      </div>

      <div className="space-y-6">
        <Card className="border-none shadow-sm">
          <CardHeader>
            <CardTitle className="font-display">Appearance</CardTitle>
            <CardDescription>
              Preview a world, then make it yours.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <Gallery />
            <div className="grid grid-cols-3 gap-4">
              <Button
                variant="outline"
                className={`h-24 flex-col gap-2 ${theme === "light" ? "border-primary bg-primary/5 text-primary" : ""}`}
                aria-pressed={theme === "light"}
                onClick={() => setTheme("light")}
              >
                <Sun className="h-6 w-6" />
                Light
              </Button>
              <Button
                variant="outline"
                className={`h-24 flex-col gap-2 ${theme === "dark" ? "border-primary bg-primary/5 text-primary" : ""}`}
                aria-pressed={theme === "dark"}
                onClick={() => setTheme("dark")}
              >
                <Moon className="h-6 w-6" />
                Dark
              </Button>
              <Button
                variant="outline"
                className={`h-24 flex-col gap-2 ${theme === "system" ? "border-primary bg-primary/5 text-primary" : ""}`}
                aria-pressed={theme === "system"}
                onClick={() => setTheme("system")}
              >
                <Monitor className="h-6 w-6" />
                System
              </Button>
            </div>
            <fieldset>
              <legend className="mb-3 text-sm font-semibold">
                Color palette
              </legend>
              <div className="grid grid-cols-2 gap-3 min-[460px]:grid-cols-3">
                {palettes.map((name) => (
                  <label key={name} className="relative cursor-pointer">
                    <input
                      className="peer sr-only"
                      type="radio"
                      name="palette"
                      value={name}
                      checked={palette === name}
                      onChange={() => setPalette(name)}
                    />
                    <span className="block rounded-xl border p-2.5 peer-checked:border-primary peer-checked:ring-1 peer-checked:ring-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4">
                      <span
                        aria-hidden
                        data-palette={name}
                        className="mb-2 flex h-8 overflow-hidden rounded-lg"
                      >
                        <span className="w-2/5 bg-[hsl(var(--banner))]" />
                        <span className="w-1/3 bg-primary" />
                        <span className="flex-1 bg-[hsl(var(--highlight)_63%_73%)]" />
                      </span>
                      <span className="flex items-center justify-between text-sm font-medium">
                        {name}
                        {palette === name && (
                          <span aria-hidden className="text-primary">
                            ✓
                          </span>
                        )}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </CardContent>
        </Card>

        <Card className="border-none shadow-sm">
          <CardHeader>
            <CardTitle className="font-display">Notifications</CardTitle>
            <CardDescription>
              Choose which updates appear in Alerts.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {prefs.isError && (
              <Button onClick={() => prefs.refetch()}>
                Retry loading settings
              </Button>
            )}
            {Object.entries({
              activity: "Activity requests and updates",
              connection_accepted: "Accepted connections",
              message: "Direct messages",
              connection_request: "Connection requests",
            }).map(([key, label]) => {
              const type = key as Preferences["muted"][number];
              const muted: Preferences["muted"] = prefs.data?.muted ?? [];
              return (
                <div
                  key={type}
                  className="flex items-center justify-between gap-4"
                >
                  <Label htmlFor={type}>{label}</Label>
                  <Switch
                    id={type}
                    disabled={!prefs.data || save.isPending}
                    checked={!muted.includes(type)}
                    onCheckedChange={(enabled) =>
                      save.mutate({
                        muted: enabled
                          ? muted.filter((v) => v !== type)
                          : [...muted, type],
                      })
                    }
                  />
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="border-none shadow-sm">
          <CardHeader>
            <CardTitle>Profile visibility</CardTitle>
            <CardDescription>
              Listing shares your profile, interests and availability with
              signed-in users across schools. When off, friends can still see
              your profile. Your name, school and photo may still appear in
              interactions.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <Label htmlFor="directory">List me in Discover</Label>
            <Switch
              id="directory"
              disabled={!prefs.data || save.isPending}
              checked={prefs.data?.discoverable === true}
              onCheckedChange={(discoverable) =>
                save.mutate({ muted: prefs.data?.muted ?? [], discoverable })
              }
            />
          </CardContent>
        </Card>
        {/* Blocked Users */}
        <Card className="border-none shadow-sm">
          <CardHeader>
            <CardTitle className="font-display flex items-center gap-2">
              <UserX className="h-5 w-5" />
              Blocked Users
            </CardTitle>
            <CardDescription>
              People you've blocked can't see you or contact you.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {blocksLoading ? (
              <p>Loading…</p>
            ) : blocksError ? (
              <Button onClick={() => refetchBlocked()}>
                Retry blocked list
              </Button>
            ) : !blockedUsers || blockedUsers.length === 0 ? (
              <p className="text-sm text-muted-foreground py-2">
                You haven't blocked anyone.
              </p>
            ) : (
              <div className="space-y-3">
                {blockedUsers.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar
                        user={entry.blockedUser}
                        className="h-9 w-9 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">
                          {entry.blockedUser.name}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {entry.blockedUser.university}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="shrink-0"
                      onClick={() =>
                        handleUnblock(
                          entry.blockedUser.id,
                          entry.blockedUser.name,
                        )
                      }
                      disabled={unblockUser.isPending}
                    >
                      <ShieldOff className="h-3.5 w-3.5 mr-1.5" />
                      Unblock
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Cases />
        {/* Account */}
        <Card className="border-none shadow-sm border-destructive/20">
          <CardHeader>
            <CardTitle className="font-display text-foreground">
              Account
            </CardTitle>
            <CardDescription>Manage your session and data.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <details>
              <summary className="cursor-pointer py-3">
                Download my data
              </summary>
              <p className="text-sm">
                Profile, hosted plans, bookings and messages you sent. Keep this
                file private.
              </p>
              <form
                className="space-y-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const password = String(new FormData(form).get("password"));
                  form.reset();
                  try {
                    if (!session?.user.email || !supabase) throw Error();
                    const { error } = await supabase.auth.signInWithPassword({
                      email: session.user.email,
                      password,
                    });
                    if (error) throw error;
                    const data = await customFetch("/api/users/me/export");
                    const a = document.createElement("a");
                    a.href = URL.createObjectURL(
                      new Blob([JSON.stringify(data)], {
                        type: "application/json",
                      }),
                    );
                    a.download = "circl-data.json";
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
                  } catch {
                    toast({
                      title:
                        "Export failed. Check your password and connection.",
                      variant: "destructive",
                    });
                  }
                }}
              >
                <Input
                  type="password"
                  aria-label="Confirm password for export"
                  name="password"
                  autoComplete="current-password"
                  required
                />
                <Button>Download JSON</Button>
              </form>
            </details>
            {profile && (
              <div className="bg-secondary/50 p-4 rounded-lg flex items-center gap-3 mb-4">
                <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <span className="text-sm font-bold text-primary">
                    {profile.name.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div>
                  <p className="font-medium text-sm">{profile.name}</p>
                  <p className="text-muted-foreground text-xs">Signed in</p>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                variant="outline"
                className="w-full sm:w-auto"
                onClick={handleLogout}
              >
                <LogOut className="h-4 w-4 mr-2" /> Log out
              </Button>

              <AlertDialog
                open={deleteDialogOpen}
                onOpenChange={(open) => {
                  setDeleteDialogOpen(open);
                  if (!open) setDeletePassword("");
                }}
              >
                <AlertDialogTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full sm:w-auto border-destructive/40 text-red-800 dark:text-red-300 hover:bg-destructive/10"
                  >
                    <Trash2 className="h-4 w-4 mr-2" /> Delete account
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete your account?</AlertDialogTitle>
                    <AlertDialogDescription asChild>
                      <div className="space-y-3">
                        <p>
                          Your account will be{" "}
                          <strong>soft-deleted immediately</strong> and
                          scheduled for permanent removal after 30 days. Your
                          upcoming hosted plans will be cancelled and your guest
                          reservations released immediately.
                        </p>
                        <p>Enter your password to confirm.</p>
                        <Input
                          type="password"
                          placeholder="Your password"
                          value={deletePassword}
                          onChange={(e) => setDeletePassword(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleDeleteAccount();
                          }}
                          autoFocus
                        />
                      </div>
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel disabled={isDeleting}>
                      Cancel
                    </AlertDialogCancel>
                    <AlertDialogAction
                      onClick={(e) => {
                        e.preventDefault();
                        handleDeleteAccount();
                      }}
                      disabled={isDeleting || !deletePassword.trim()}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      {isDeleting ? "Deleting…" : "Yes, delete my account"}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
