import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import { Bell, KeyRound, UserPlus, History } from "lucide-react";
import { toast } from "sonner";

interface LogEntry {
  id: string;
  actor_email: string | null;
  action: string;
  target_email: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

const STORAGE_KEY = "admin_notifications_last_seen";

const labelFor = (e: LogEntry) => {
  if (e.action === "reset_password") return `Password reset for ${e.target_email ?? "a user"}`;
  if (e.action === "create_user") return `Created user ${e.target_email ?? ""}`;
  return e.action;
};

const IconFor = ({ action }: { action: string }) => {
  if (action === "reset_password") return <KeyRound className="h-4 w-4 text-primary" />;
  if (action === "create_user") return <UserPlus className="h-4 w-4 text-primary" />;
  return <History className="h-4 w-4 text-primary" />;
};

export const NotificationsBell = () => {
  const { isAdmin, user } = useAuth();
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [open, setOpen] = useState(false);
  const [lastSeen, setLastSeen] = useState<string>(() => localStorage.getItem(STORAGE_KEY) ?? "");
  const initialized = useRef(false);

  useEffect(() => {
    if (!isAdmin) return;

    supabase
      .from("admin_activity_log")
      .select("id, actor_email, action, target_email, metadata, created_at")
      .order("created_at", { ascending: false })
      .limit(20)
      .then(({ data }) => {
        setEntries((data as LogEntry[] | null) ?? []);
        initialized.current = true;
      });

    const channel = supabase
      .channel("admin-activity-log")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "admin_activity_log" },
        (payload) => {
          const entry = payload.new as LogEntry;
          setEntries((prev) => [entry, ...prev].slice(0, 20));
          // Avoid self-toast for the admin who triggered the action
          if (entry.actor_email && user?.email && entry.actor_email === user.email) return;
          if (entry.action === "reset_password") {
            toast.warning(labelFor(entry), {
              description: `By ${entry.actor_email ?? "another admin"}`,
            });
          } else {
            toast(labelFor(entry), {
              description: `By ${entry.actor_email ?? "another admin"}`,
            });
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [isAdmin, user?.email]);

  if (!isAdmin) return null;

  const unread = entries.filter((e) => !lastSeen || e.created_at > lastSeen).length;

  const markAllRead = () => {
    const newest = entries[0]?.created_at ?? new Date().toISOString();
    setLastSeen(newest);
    localStorage.setItem(STORAGE_KEY, newest);
  };

  return (
    <Popover open={open} onOpenChange={(v) => { setOpen(v); if (v) markAllRead(); }}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-4 w-4" />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b border-border/60 p-3">
          <div className="text-sm font-semibold">Notifications</div>
          <span className="text-xs text-muted-foreground">{entries.length} recent</span>
        </div>
        <div className="max-h-80 overflow-y-auto">
          {entries.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">No activity yet.</div>
          ) : (
            <ul className="divide-y divide-border/60">
              {entries.map((e) => (
                <li key={e.id} className="flex items-start gap-3 p-3">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10">
                    <IconFor action={e.action} />
                  </div>
                  <div className="min-w-0 flex-1 text-sm">
                    <div className="truncate font-medium">{labelFor(e)}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      By {e.actor_email ?? "Unknown admin"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {new Date(e.created_at).toLocaleString()}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
};
