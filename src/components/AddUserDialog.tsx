import { useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Loader2, RefreshCw, UserPlus } from "lucide-react";
import { formatFunctionInvokeError } from "@/lib/function-error";

const schema = z.object({
  fullName: z.string().trim().min(1, "Full name required").max(120),
  email: z.string().trim().email("Invalid email").max(255),
  password: z.string().min(6, "Min 6 characters").max(72),
  phoneNumber: z.string().trim().max(40, "Phone number must be 40 characters or less").optional().or(z.literal("")),
  officeAddress: z.string().trim().max(120, "Office address must be 120 characters or less").optional().or(z.literal("")),
  postHeld: z.string().trim().max(120, "Post held must be 120 characters or less").optional().or(z.literal("")),
});

type AdminFunctionResponse = {
  error?: string;
  login_email_sent?: boolean;
  login_email_error?: string | null;
};

const generatePassword = (len = 12) => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const arr = new Uint32Array(len);
  crypto.getRandomValues(arr);
  return Array.from(arr, (n) => chars[n % chars.length]).join("");
};

export const AddUserDialog = ({ onCreated }: { onCreated?: () => void }) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [officeAddress, setOfficeAddress] = useState("");
  const [postHeld, setPostHeld] = useState("");
  const [makeAdmin, setMakeAdmin] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = schema.safeParse({ fullName, email, password, phoneNumber, officeAddress, postHeld });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase.functions.invoke<AdminFunctionResponse>("admin-create-user", {
      body: {
        fullName: parsed.data.fullName,
        email: parsed.data.email,
        password: parsed.data.password,
        phoneNumber: parsed.data.phoneNumber || null,
        officeAddress: parsed.data.officeAddress || null,
        postHeld: parsed.data.postHeld || null,
        makeAdmin,
      },
    });
    setLoading(false);
    if (error || data?.error) {
      console.error("add-user function error", { data, error });
      toast.error(data?.error ?? await formatFunctionInvokeError(error, "Failed to create user"));
      return;
    }
    if (data?.login_email_sent) {
      toast.success(`User created and login details emailed to ${parsed.data.email}`);
    } else {
      toast.warning(`User created, but login details were not emailed. Share the temporary password manually.`);
    }
    setFullName("");
    setEmail("");
    setPassword("");
    setPhoneNumber("");
    setOfficeAddress("");
    setPostHeld("");
    setMakeAdmin(false);
    setOpen(false);
    onCreated?.();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <UserPlus className="h-4 w-4" /> Add user
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create login</DialogTitle>
          <DialogDescription>
            Create a sign-in account. The login details will be emailed to the user automatically.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="new-user-full-name">Full name</Label>
            <Input id="new-user-full-name" type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="new-user-phone">Phone number</Label>
              <Input id="new-user-phone" type="tel" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-user-office">Office address</Label>
              <Input id="new-user-office" type="text" value={officeAddress} onChange={(e) => setOfficeAddress(e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-user-post-held">Post held</Label>
            <Input id="new-user-post-held" type="text" value={postHeld} onChange={(e) => setPostHeld(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-user-email">Email</Label>
            <Input id="new-user-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-user-password">Temporary password</Label>
            <div className="flex gap-2">
              <Input id="new-user-password" type="text" required value={password} onChange={(e) => setPassword(e.target.value)} />
              <Button type="button" variant="outline" size="icon" onClick={() => setPassword(generatePassword())} title="Generate">
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">Min 6 characters. This will be emailed to the user.</p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={makeAdmin} onCheckedChange={(v) => setMakeAdmin(!!v)} />
            Grant admin privileges
          </label>
          <DialogFooter>
            <Button type="submit" disabled={loading} className="bg-gradient-primary text-primary-foreground hover:opacity-90">
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Create user
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
