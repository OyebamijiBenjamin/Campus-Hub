import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Loader2, Users, Shield } from "lucide-react";
import { formatFunctionError, formatFunctionInvokeError } from "@/lib/function-error";

interface User {
  id: string;
  email: string;
  roles: string[];
  is_admin: boolean;
  created_at: string;
  full_name: string | null;
  phone_number: string | null;
  office_number: string | null;
  post_held: string | null;
}

export const UsersListDialog = () => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    
    setLoading(true);
    setError(null);
    
    supabase.functions
      .invoke<{ users: User[] }>("list-users")
      .then(async ({ data, error: invokeError }) => {
        if (invokeError) {
          setError(await formatFunctionInvokeError(invokeError, "Failed to load users"));
        } else if (data?.users) {
          setUsers(data.users.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
        }
        setLoading(false);
      })
      .catch((err) => {
        setError(formatFunctionError(err, "Failed to load users"));
        setLoading(false);
      });
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Users className="h-4 w-4" /> Users
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>User accounts</DialogTitle>
          <DialogDescription>All registered users and their roles.</DialogDescription>
        </DialogHeader>
        
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : error ? (
          <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </div>
        ) : users.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">No users found.</div>
        ) : (
          <ScrollArea className="max-h-[60vh]">
            <div className="space-y-2 pr-4">
              {/* Header row */}
              <div className="sticky top-0 grid grid-cols-[1.4fr_1.5fr_1fr_1fr_1fr] gap-3 rounded-lg bg-muted/50 p-3 text-xs font-medium text-muted-foreground">
                <div>User</div>
                <div>Contact</div>
                <div>Address</div>
                <div>Post</div>
                <div>Role</div>
              </div>
              
              {/* User rows */}
              {users.map((user) => (
                <div
                  key={user.id}
                  className="grid grid-cols-[1.4fr_1.5fr_1fr_1fr_1fr] gap-3 rounded-lg border border-border/60 bg-card/50 p-3 text-sm"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium">{user.full_name || user.email}</div>
                    <div className="truncate text-xs text-muted-foreground">{user.email}</div>
                    <div className="text-xs text-muted-foreground">{new Date(user.created_at).toLocaleDateString()}</div>
                  </div>
                  <div className="min-w-0 truncate text-muted-foreground">{user.phone_number || "-"}</div>
                  <div className="min-w-0 truncate text-muted-foreground">{user.office_number || "-"}</div>
                  <div className="min-w-0 truncate text-muted-foreground">{user.post_held || "-"}</div>
                  <div>
                    {user.is_admin ? (
                      <Badge className="flex w-fit items-center gap-1 bg-primary/20 text-primary hover:bg-primary/30">
                        <Shield className="h-3 w-3" />
                        Admin
                      </Badge>
                    ) : (
                      <Badge variant="outline">User</Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
        
        <div className="text-xs text-muted-foreground">
          Showing {users.length} {users.length === 1 ? "user" : "users"}
        </div>
      </DialogContent>
    </Dialog>
  );
};
