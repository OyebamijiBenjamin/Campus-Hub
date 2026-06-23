import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { History, KeyRound, Loader2, ShieldPlus, UserPlus } from "lucide-react";

interface LogEntry {
  id: string;
  actor_email: string | null;
  action: string;
  target_email: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

const actionLabel = (a: string) => {
  if (a === "reset_password") return "Reset password";
  if (a === "create_user") return "Created user";
  if (a === "grant_admin") return "Granted admin";
  return a;
};

const ActionIcon = ({ action }: { action: string }) => {
  if (action === "reset_password") return <KeyRound className="h-4 w-4 text-primary" />;
  if (action === "create_user") return <UserPlus className="h-4 w-4 text-primary" />;
  if (action === "grant_admin") return <ShieldPlus className="h-4 w-4 text-primary" />;
  return <History className="h-4 w-4 text-primary" />;
};

export const ActivityLogDialog = () => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [entries, setEntries] = useState<LogEntry[]>([]);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    supabase
      .from("admin_activity_log")
      .select("id, actor_email, action, target_email, metadata, created_at")
      .order("created_at", { ascending: false })
      .limit(100)
      .then(({ data }) => {
        setEntries((data as LogEntry[] | null) ?? []);
        setLoading(false);
      });
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <History className="h-4 w-4" /> Activity log
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Admin activity log</DialogTitle>
          <DialogDescription>Last 100 administrative actions.</DialogDescription>
        </DialogHeader>
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : entries.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">No activity yet.</div>
        ) : (
          <ScrollArea className="max-h-[60vh] pr-4">
            <ul className="space-y-2">
              {entries.map((e) => (
                <li
                  key={e.id}
                  className="flex items-start gap-3 rounded-lg border border-border/60 bg-card/50 p-3"
                >
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10">
                    <ActionIcon action={e.action} />
                  </div>
                  <div className="min-w-0 flex-1 text-sm">
                    <div className="font-medium">{actionLabel(e.action)}</div>
                    <div className="truncate text-muted-foreground">
                      <span className="text-foreground">{e.actor_email ?? "Unknown admin"}</span>
                      {" -> "}
                      <span className="text-foreground">{e.target_email ?? "Unknown user"}</span>
                      {(e.action === "create_user" || e.action === "grant_admin") && e.metadata?.role ? ` (${String(e.metadata.role)})` : ""}
                    </div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {new Date(e.created_at).toLocaleString()}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </ScrollArea>
        )}
      </DialogContent>
    </Dialog>
  );
};
