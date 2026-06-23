import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { FolderLock, KeyRound, Loader2, Mail, ShieldCheck } from "lucide-react";
import { formatFunctionInvokeError } from "@/lib/function-error";

const credSchema = z.object({
  email: z.string().trim().email("Invalid email").max(255),
  password: z.string().min(6, "Min 6 characters").max(72),
});

const emailSchema = z.object({
  email: z.string().trim().email("Invalid email").max(255),
});

const passwordSchema = z.object({
  password: z.string().min(6, "Min 6 characters").max(72),
});

const Auth = () => {
  const navigate = useNavigate();
  const { user, loading: authLoading, error: authError } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resetEmail, setResetEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [updateLoading, setUpdateLoading] = useState(false);
  const [mode, setMode] = useState<"sign-in" | "forgot" | "recovery">("sign-in");

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const query = new URLSearchParams(window.location.search);
    if (hash.get("type") === "recovery" || query.get("type") === "recovery") {
      setMode("recovery");
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setMode("recovery");
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!authLoading && user && mode !== "recovery") navigate("/", { replace: true });
  }, [user, authLoading, mode, navigate]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = credSchema.safeParse({ email, password });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });
    setLoading(false);
    if (error) {
      toast.error(error.message);
    } else {
      navigate("/", { replace: true });
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = emailSchema.safeParse({ email: resetEmail });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setResetLoading(true);
    const { data, error } = await supabase.functions.invoke<{ error?: string; ok?: boolean }>("request-password-reset", {
      body: { email: parsed.data.email },
    });
    setResetLoading(false);
    if (error || data?.error) {
      console.error("request-password-reset function error", { data, error });
      toast.error(data?.error ?? await formatFunctionInvokeError(error, "Failed to send reset email"));
      return;
    }
    toast.success("If an account exists for that email, a password reset link has been sent.");
    setMode("sign-in");
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = passwordSchema.safeParse({ password: newPassword });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setUpdateLoading(true);
    const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
    setUpdateLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Password changed. Please sign in with your new password.");
    setNewPassword("");
    await supabase.auth.signOut();
    setMode("sign-in");
    navigate("/auth", { replace: true });
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <div className="absolute inset-0 -z-10 bg-gradient-glow opacity-60" />
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-gradient-primary shadow-elegant">
            <FolderLock className="h-7 w-7 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Staff Files</h1>
            <p className="mt-1 text-sm text-muted-foreground">Secure document management portal</p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-md border border-primary/25 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
            <ShieldCheck className="h-3.5 w-3.5" />
            Protected staff archive
          </div>
        </div>

        <Card className="border-border/60 bg-card/80 backdrop-blur-xl shadow-card">
          <CardHeader>
            <CardTitle>{mode === "forgot" ? "Reset password" : mode === "recovery" ? "Change password" : "Sign in"}</CardTitle>
            <CardDescription>
              {mode === "forgot"
                ? "Enter your email and we will send a password reset link"
                : mode === "recovery"
                  ? "Choose a new password for your Staff Files account"
                  : "Use the credentials provided by your administrator"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {authError && (
              <div className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {authError}
              </div>
            )}
            {mode === "sign-in" && (
              <form onSubmit={handleSignIn} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="signin-email">Email</Label>
                  <Input id="signin-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signin-password">Password</Label>
                  <Input id="signin-password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
                </div>
                <Button type="submit" className="w-full bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-elegant" disabled={loading}>
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Sign in
                </Button>
                <Button type="button" variant="ghost" className="w-full" onClick={() => { setResetEmail(email); setMode("forgot"); }}>
                  <Mail className="h-4 w-4" />
                  Forgot password
                </Button>
                <p className="text-center text-xs text-muted-foreground">
                  Accounts are created by an administrator. Contact them if you need access.
                </p>
              </form>
            )}

            {mode === "forgot" && (
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="reset-email">Email</Label>
                  <Input id="reset-email" type="email" autoComplete="email" required value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} />
                </div>
                <Button type="submit" className="w-full bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-elegant" disabled={resetLoading}>
                  {resetLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Send reset email
                </Button>
                <Button type="button" variant="ghost" className="w-full" onClick={() => setMode("sign-in")}>
                  Back to sign in
                </Button>
              </form>
            )}

            {mode === "recovery" && (
              <form onSubmit={handleUpdatePassword} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="new-password">New password</Label>
                  <Input id="new-password" type="password" autoComplete="new-password" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                </div>
                <Button type="submit" className="w-full bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-elegant" disabled={updateLoading}>
                  {updateLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  <KeyRound className="h-4 w-4" />
                  Change password
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Auth;
