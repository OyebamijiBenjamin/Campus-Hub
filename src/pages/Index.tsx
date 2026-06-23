import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { AppHeader } from "@/components/AppHeader";
import { AddStaffDialog } from "@/components/AddStaffDialog";
import { AddUserDialog } from "@/components/AddUserDialog";
import { GrantAdminDialog } from "@/components/GrantAdminDialog";
import { ResetPasswordDialog } from "@/components/ResetPasswordDialog";
import { ActivityLogDialog } from "@/components/ActivityLogDialog";
import { UsersListDialog } from "@/components/UsersListDialog";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { ChevronRight, Loader2, Search, ShieldCheck, Users } from "lucide-react";

interface Staff {
  id: string;
  full_name: string;
  phone_number: string | null;
  post_held: string | null;
  office_number: string | null;
}

const Index = () => {
  const { isAdmin, loading: authLoading, user } = useAuth();
  const navigate = useNavigate();
  const [staff, setStaff] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("staff")
      .select("id, full_name, phone_number, post_held, office_number")
      .order("full_name", { ascending: true });
    if (!error && data) setStaff(data);
    setLoading(false);
  };

  useEffect(() => {
    if (!authLoading && user && !isAdmin) {
      navigate(`/staff/${user.id}`, { replace: true });
    }
  }, [authLoading, isAdmin, navigate, user]);

  useEffect(() => {
    if (!authLoading && isAdmin) load();
  }, [authLoading, isAdmin]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return staff;
    return staff.filter((s) => s.full_name.toLowerCase().includes(q) || (s.post_held ?? "").toLowerCase().includes(q));
  }, [staff, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, Staff[]>();
    for (const s of filtered) {
      const letter = (s.full_name[0] || "#").toUpperCase();
      const key = /[A-Z]/.test(letter) ? letter : "#";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(s);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  return (
    <div className="min-h-screen">
      <AppHeader />

      <main className="container py-8">
        <div className="mb-8 flex flex-col gap-5 border-b border-border/60 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-md border border-primary/25 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
              <ShieldCheck className="h-3.5 w-3.5" />
              Secure personnel archive
            </div>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Staff Directory</h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Search staff records, review office details, and open protected personnel documents from one place.
            </p>
          </div>
          {isAdmin && (
            <div className="flex flex-wrap gap-2">
              <AddUserDialog onCreated={load} />
              <GrantAdminDialog />
              <ResetPasswordDialog />
              <ActivityLogDialog />
              <UsersListDialog />
              <AddStaffDialog onCreated={load} />
            </div>
          )}
        </div>

        <div className="mb-8 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or post..."
              className="h-12 border-border/70 bg-card/75 pl-10 text-base shadow-card backdrop-blur"
            />
          </div>
          <div className="rounded-md border border-border/60 bg-card/50 px-3 py-2 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{filtered.length}</span> of {staff.length} shown
          </div>
        </div>

        {authLoading || loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        ) : grouped.length === 0 ? (
          <Card className="flex flex-col items-center gap-3 border-dashed border-border/60 bg-card/40 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <Users className="h-6 w-6 text-muted-foreground" />
            </div>
            <div>
              <p className="font-medium">No staff found</p>
              <p className="text-sm text-muted-foreground">
                {query ? "Try a different search" : isAdmin ? "Add your first staff member to get started" : "Ask an admin to add staff"}
              </p>
            </div>
          </Card>
        ) : (
          <div className="space-y-8">
            {grouped.map(([letter, items]) => (
              <section key={letter}>
                <div className="mb-3 flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-md bg-gradient-primary text-sm font-bold text-primary-foreground shadow-elegant">
                    {letter}
                  </div>
                  <div className="h-px flex-1 bg-border/60" />
                </div>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((s) => (
                    <Link key={s.id} to={`/staff/${s.id}`}>
                      <Card className="group flex min-h-20 items-center justify-between border-border/60 bg-card/70 p-4 shadow-card transition-smooth hover:border-primary/45 hover:bg-card hover:shadow-glow">
                        <div className="min-w-0">
                          <div className="truncate font-medium">{s.full_name}</div>
                          <div className="truncate text-xs text-muted-foreground">
                            {s.post_held || "-"}{s.office_number ? ` / ${s.office_number}` : ""}{s.phone_number ? ` / ${s.phone_number}` : ""}
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-smooth group-hover:translate-x-0.5 group-hover:text-primary" />
                      </Card>
                    </Link>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default Index;
