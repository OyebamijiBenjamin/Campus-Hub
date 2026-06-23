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
import { Loader2, ShieldPlus } from "lucide-react";
import { formatFunctionInvokeError } from "@/lib/function-error";

const schema = z.object({
  email: z.string().trim().email("Invalid email").max(255),
});

type AdminFunctionResponse = {
  error?: string;
};

export const GrantAdminDialog = () => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = schema.safeParse({ email });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }

    setLoading(true);
    const { data, error } = await supabase.functions.invoke<AdminFunctionResponse>("admin-create-user", {
      body: { action: "grant_admin", email: parsed.data.email },
    });
    setLoading(false);

    if (error || data?.error) {
      console.error("grant-admin function error", { data, error });
      const message = data?.error ?? await formatFunctionInvokeError(error, "Failed to grant admin access");
      toast.error(message);
      return;
    }

    toast.success(`Admin access granted: ${parsed.data.email}`);
    setEmail("");
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <ShieldPlus className="h-4 w-4" /> Grant admin
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Grant admin access</DialogTitle>
          <DialogDescription>Promote an existing login account to administrator.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="grant-admin-email">User email</Label>
            <Input id="grant-admin-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={loading} className="bg-gradient-primary text-primary-foreground hover:opacity-90">
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Grant admin
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
