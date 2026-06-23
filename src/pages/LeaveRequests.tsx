import { useCallback, useEffect, useMemo, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  CalendarCheck, CheckCircle2, Clock, Loader2, Search, Send, ShieldCheck, Sparkles, Timer, Trash2, XCircle,
} from "lucide-react";

type LeaveType = "annual" | "sick" | "personal" | "maternity" | "paternity" | "unpaid" | "other";
type LeaveStatus = "pending" | "approved" | "rejected";

interface LeaveRequest {
  id: string;
  requester_id: string;
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  reason: string;
  status: LeaveStatus;
  admin_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

interface StaffName {
  id: string;
  full_name: string;
  post_held: string | null;
}

const emptyForm = {
  leave_type: "annual" as LeaveType,
  start_date: "",
  end_date: "",
  reason: "",
};

const statusStyle: Record<LeaveStatus, string> = {
  pending: "border-primary/40 bg-primary/15 text-primary",
  approved: "border-success/40 bg-success/15 text-success",
  rejected: "border-destructive/45 bg-destructive/15 text-destructive",
};

const statusIcon: Record<LeaveStatus, React.ReactNode> = {
  pending: <Clock className="h-3.5 w-3.5" />,
  approved: <CheckCircle2 className="h-3.5 w-3.5" />,
  rejected: <XCircle className="h-3.5 w-3.5" />,
};

const LeaveRequests = () => {
  const { isAdmin, user } = useAuth();
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [staffById, setStaffById] = useState<Map<string, StaffName>>(new Map());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});
  const [form, setForm] = useState(emptyForm);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | LeaveStatus>(isAdmin ? "pending" : "all");
  const [typeFilter, setTypeFilter] = useState<"all" | LeaveType>("all");

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("leave_requests")
      .select("id, requester_id, leave_type, start_date, end_date, reason, status, admin_note, reviewed_by, reviewed_at, created_at")
      .order("created_at", { ascending: false });

    if (error) {
      toast.error(error.message);
      setRequests([]);
      setLoading(false);
      return;
    }

    const rows = (data as LeaveRequest[] | null) ?? [];
    setRequests(rows);

    const requesterIds = Array.from(new Set(rows.map((request) => request.requester_id)));
    if (requesterIds.length > 0) {
      const { data: staffRows } = await supabase
        .from("staff")
        .select("id, full_name, post_held")
        .in("id", requesterIds);
      setStaffById(new Map(((staffRows as StaffName[] | null) ?? []).map((staff) => [staff.id, staff])));
    } else {
      setStaffById(new Map());
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const stats = useMemo(() => {
    const pending = requests.filter((request) => request.status === "pending").length;
    const approved = requests.filter((request) => request.status === "approved").length;
    const rejected = requests.filter((request) => request.status === "rejected").length;
    return { pending, approved, rejected };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const text = query.trim().toLowerCase();
    return requests.filter((request) => {
      const staff = staffById.get(request.requester_id);
      const staffText = `${staff?.full_name ?? ""} ${staff?.post_held ?? ""}`.toLowerCase();
      const matchesText =
        !text ||
        request.reason.toLowerCase().includes(text) ||
        request.leave_type.toLowerCase().includes(text) ||
        staffText.includes(text);
      const matchesStatus = statusFilter === "all" || request.status === statusFilter;
      const matchesType = typeFilter === "all" || request.leave_type === typeFilter;
      return matchesText && matchesStatus && matchesType;
    });
  }, [query, requests, staffById, statusFilter, typeFilter]);

  const submitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!form.start_date || !form.end_date || !form.reason.trim()) {
      toast.error("Dates and reason are required");
      return;
    }
    if (form.end_date < form.start_date) {
      toast.error("End date cannot be before start date");
      return;
    }

    setSaving(true);
    const { error } = await supabase.from("leave_requests").insert({
      requester_id: user.id,
      leave_type: form.leave_type,
      start_date: form.start_date,
      end_date: form.end_date,
      reason: form.reason.trim(),
    });
    setSaving(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success("Leave request submitted");
    setForm(emptyForm);
    load();
  };

  const reviewRequest = async (request: LeaveRequest, status: "approved" | "rejected") => {
    if (!user || !isAdmin) return;
    setReviewingId(request.id);
    const { error } = await supabase
      .from("leave_requests")
      .update({
        status,
        admin_note: adminNotes[request.id]?.trim() || null,
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", request.id);
    setReviewingId(null);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success(status === "approved" ? "Leave approved" : "Leave rejected");
    setAdminNotes(({ [request.id]: _removed, ...rest }) => rest);
    load();
  };

  const deleteRequest = async (request: LeaveRequest) => {
    const action = request.status === "pending" ? "Cancel" : "Delete";
    if (!confirm(`${action} this ${request.leave_type} leave request?`)) return;

    setDeletingId(request.id);
    const { error } = await supabase.from("leave_requests").delete().eq("id", request.id);
    setDeletingId(null);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success(request.status === "pending" ? "Leave request cancelled" : "Leave request deleted");
    load();
  };

  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="container py-8">
        <div className="mb-8 flex flex-col gap-5 border-b border-border/60 pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-md border border-primary/25 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              Premium leave desk
            </div>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Leave Requests</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              Request time away, track approvals, and keep every decision auditable.
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <StatusMetric label="Pending" value={stats.pending} tone="pending" />
            <StatusMetric label="Approved" value={stats.approved} tone="approved" />
            <StatusMetric label="Rejected" value={stats.rejected} tone="rejected" />
          </div>
        </div>

        <div className="mb-6 grid gap-3 lg:grid-cols-[1fr_auto_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isAdmin ? "Search by staff, type, or reason..." : "Search your requests..."}
              className="h-11 border-border/70 bg-card/65 pl-10 shadow-card"
            />
          </div>
          <Select value={statusFilter} onValueChange={(value: "all" | LeaveStatus) => setStatusFilter(value)}>
            <SelectTrigger className="h-11 min-w-40 border-border/70 bg-card/65 shadow-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
            </SelectContent>
          </Select>
          <Select value={typeFilter} onValueChange={(value: "all" | LeaveType) => setTypeFilter(value)}>
            <SelectTrigger className="h-11 min-w-40 border-border/70 bg-card/65 shadow-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              <SelectItem value="annual">Annual</SelectItem>
              <SelectItem value="sick">Sick</SelectItem>
              <SelectItem value="personal">Personal</SelectItem>
              <SelectItem value="maternity">Maternity</SelectItem>
              <SelectItem value="paternity">Paternity</SelectItem>
              <SelectItem value="unpaid">Unpaid</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-6 lg:grid-cols-[0.9fr_1.4fr]">
          <Card className="border-border/60 bg-gradient-surface p-5 shadow-card">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
                <CalendarCheck className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="font-semibold">Request leave</h2>
                <p className="text-xs text-muted-foreground">Submitted requests go to admin review.</p>
              </div>
            </div>
            <form onSubmit={submitRequest} className="space-y-4">
              <div className="space-y-2">
                <Label>Leave type</Label>
                <Select value={form.leave_type} onValueChange={(leave_type: LeaveType) => setForm({ ...form, leave_type })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="annual">Annual</SelectItem>
                    <SelectItem value="sick">Sick</SelectItem>
                    <SelectItem value="personal">Personal</SelectItem>
                    <SelectItem value="maternity">Maternity</SelectItem>
                    <SelectItem value="paternity">Paternity</SelectItem>
                    <SelectItem value="unpaid">Unpaid</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="leave-start">Start date</Label>
                  <Input id="leave-start" type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="leave-end">End date</Label>
                  <Input id="leave-end" type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="leave-reason">Reason</Label>
                <Textarea id="leave-reason" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} maxLength={2000} className="min-h-36" />
              </div>
              <Button type="submit" disabled={saving} className="w-full bg-gradient-primary text-primary-foreground shadow-elegant hover:opacity-90">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Submit request
              </Button>
            </form>
          </Card>

          <section>
            {loading ? (
              <div className="flex justify-center py-20">
                <Loader2 className="h-7 w-7 animate-spin text-primary" />
              </div>
            ) : filteredRequests.length === 0 ? (
              <Card className="flex flex-col items-center gap-3 border-dashed border-border/60 bg-card/40 py-16 text-center">
                <Timer className="h-8 w-8 text-muted-foreground" />
                <p className="font-medium">{requests.length === 0 ? "No leave requests yet" : "No requests match your filters"}</p>
                <p className="text-sm text-muted-foreground">{requests.length === 0 ? "Submitted requests will appear here." : "Adjust the search or filters above."}</p>
              </Card>
            ) : (
              <div className="space-y-3">
                {filteredRequests.map((request) => {
                  const staff = staffById.get(request.requester_id);
                  const canDelete = isAdmin || (request.requester_id === user?.id && request.status === "pending");
                  return (
                    <Card key={request.id} className="border-border/60 bg-card/70 p-5 shadow-card transition-smooth hover:border-primary/35 hover:bg-card">
                      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-lg font-semibold capitalize">{request.leave_type} leave</h2>
                            <Badge variant="outline" className={statusStyle[request.status]}>
                              {statusIcon[request.status]}
                              {request.status}
                            </Badge>
                          </div>
                          <div className="mt-1 text-xs text-muted-foreground">
                            {formatDate(request.start_date)} to {formatDate(request.end_date)} / {leaveDuration(request.start_date, request.end_date)} day{leaveDuration(request.start_date, request.end_date) === 1 ? "" : "s"} / submitted {new Date(request.created_at).toLocaleString()}
                          </div>
                          <div className="mt-1 text-xs text-muted-foreground">
                            {staff?.full_name ?? (request.requester_id === user?.id ? user?.email ?? "Your profile" : "Unknown staff")}{staff?.post_held ? ` / ${staff.post_held}` : ""}
                          </div>
                        </div>
                        {canDelete && (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={deletingId === request.id}
                            onClick={() => deleteRequest(request)}
                            className="self-start text-destructive hover:bg-destructive/10 hover:text-destructive"
                          >
                            {deletingId === request.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                            {request.status === "pending" ? "Cancel" : "Delete"}
                          </Button>
                        )}
                      </div>

                      <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{request.reason}</p>

                      {request.admin_note && (
                        <div className="mt-4 rounded-md border border-border/60 bg-background/35 p-3 text-sm">
                          <div className="mb-1 flex items-center gap-1.5 font-medium">
                            <ShieldCheck className="h-4 w-4 text-primary" />
                            Admin note
                          </div>
                          <p className="text-muted-foreground">{request.admin_note}</p>
                        </div>
                      )}

                      {request.reviewed_at && (
                        <div className="mt-3 text-xs text-muted-foreground">
                          Reviewed {new Date(request.reviewed_at).toLocaleString()}
                        </div>
                      )}

                      {isAdmin && request.status === "pending" && (
                        <div className="mt-4 grid gap-3 border-t border-border/60 pt-4">
                          <Textarea
                            value={adminNotes[request.id] ?? ""}
                            onChange={(e) => setAdminNotes({ ...adminNotes, [request.id]: e.target.value })}
                            placeholder="Optional review note"
                            className="min-h-20"
                          />
                          <div className="flex flex-wrap justify-end gap-2">
                            <Button variant="outline" disabled={reviewingId === request.id} onClick={() => reviewRequest(request, "rejected")} className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive">
                              {reviewingId === request.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />}
                              Reject
                            </Button>
                            <Button disabled={reviewingId === request.id} onClick={() => reviewRequest(request, "approved")} className="bg-gradient-primary text-primary-foreground shadow-elegant hover:opacity-90">
                              {reviewingId === request.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                              Approve
                            </Button>
                          </div>
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};

const StatusMetric = ({ label, value, tone }: { label: string; value: number; tone: LeaveStatus }) => (
  <div className="rounded-md border border-border/60 bg-card/60 px-4 py-3 shadow-card">
    <div className="text-2xl font-semibold">{value}</div>
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
      {statusIcon[tone]}
      {label}
    </div>
  </div>
);

const formatDate = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
  year: "numeric",
  month: "short",
  day: "numeric",
});

const leaveDuration = (startDate: string, endDate: string) => {
  const start = new Date(`${startDate}T00:00:00`).getTime();
  const end = new Date(`${endDate}T00:00:00`).getTime();
  return Math.max(1, Math.round((end - start) / 86_400_000) + 1);
};

export default LeaveRequests;
