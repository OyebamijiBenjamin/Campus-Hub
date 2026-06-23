import { useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { KeyRound, Loader2, RefreshCw } from "lucide-react";
import { formatFunctionInvokeError } from "@/lib/function-error";

const schema = z.object({
  email: z.string().trim().email("Invalid email").max(255),
  password: z.string().min(6, "Min 6 characters").max(72),
});

type AdminFunctionResponse = {
  error?: string;
  reset_email_sent?: boolean;
  reset_email_error?: string | null;
};

const generatePassword = (len = 12) => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const arr = new Uint32Array(len);
  crypto.getRandomValues(arr);
  return Array.from(arr, (n) => chars[n % chars.length]).join("");
};

export const ResetPasswordDialog = () => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = schema.safeParse({ email, password });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase.functions.invoke<AdminFunctionResponse>("admin-create-user", {
      body: { action: "reset_password", email: parsed.data.email, password: parsed.data.password },
    });
    setLoading(false);
    if (error || data?.error) {
      console.error("reset-password function error", { data, error });
      const message = data?.error ?? await formatFunctionInvokeError(error, "Failed to reset password");
      toast.error(message);
      return;
    }
    if (data?.reset_email_sent) {
      toast.success(`Password reset and emailed to ${parsed.data.email}`);
    } else {
      toast.warning(`Password reset, but the email was not sent. Share the temporary password manually.`);
    }
    setEmail("");
    setPassword("");
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <KeyRound className="h-4 w-4" /> Reset password
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reset user password</DialogTitle>
          <DialogDescription>
            Set a new temporary password for an existing user. The new login details will be emailed automatically.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="reset-email">User email</Label>
            <Input id="reset-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="reset-password">New temporary password</Label>
            <div className="flex gap-2">
              <Input id="reset-password" type="text" required value={password} onChange={(e) => setPassword(e.target.value)} />
              <Button type="button" variant="outline" size="icon" onClick={() => setPassword(generatePassword())} title="Generate">
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">Min 6 characters. The user's old password will stop working.</p>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={loading} className="bg-gradient-primary text-primary-foreground hover:opacity-90">
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Reset password
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
