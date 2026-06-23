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
import { Loader2, Plus } from "lucide-react";

const staffSchema = z.object({
  full_name: z.string().trim().min(1, "Name required").max(120),
  phone_number: z.string().trim().max(40).optional().or(z.literal("")),
  office_number: z.string().trim().max(40).optional().or(z.literal("")),
  post_held: z.string().trim().max(120).optional().or(z.literal("")),
});

export const AddStaffDialog = ({ onCreated }: { onCreated: () => void }) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ full_name: "", phone_number: "", office_number: "", post_held: "" });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = staffSchema.safeParse(form);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setLoading(true);
    const { error } = await supabase.from("staff").insert({
      full_name: parsed.data.full_name,
      phone_number: parsed.data.phone_number || null,
      office_number: parsed.data.office_number || null,
      post_held: parsed.data.post_held || null,
    });
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Staff added");
    setForm({ full_name: "", phone_number: "", office_number: "", post_held: "" });
    setOpen(false);
    onCreated();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-elegant">
          <Plus className="h-4 w-4" /> Add staff
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add staff member</DialogTitle>
          <DialogDescription>Create a new staff profile.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="full_name">Full name *</Label>
            <Input id="full_name" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="phone_number">Phone</Label>
              <Input id="phone_number" value={form.phone_number} onChange={(e) => setForm({ ...form, phone_number: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="office_number">Office</Label>
              <Input id="office_number" value={form.office_number} onChange={(e) => setForm({ ...form, office_number: e.target.value })} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="post_held">Post held</Label>
            <Input id="post_held" value={form.post_held} onChange={(e) => setForm({ ...form, post_held: e.target.value })} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={loading} className="bg-gradient-primary text-primary-foreground hover:opacity-90">
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
