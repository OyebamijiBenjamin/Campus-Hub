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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Archive, Check, Eye, EyeOff, Loader2, Megaphone, Pencil, Plus, Search, Send, Sparkles, Trash2, X } from "lucide-react";

type MemoPriority = "normal" | "important" | "urgent";
type MemoAudience = "all" | "admins";

interface Memo {
  id: string;
  title: string;
  body: string;
  priority: MemoPriority;
  audience: MemoAudience;
  published: boolean;
  created_at: string;
  updated_at: string;
}

const priorityClass: Record<MemoPriority, string> = {
  normal: "border-border/70 bg-muted/40 text-muted-foreground",
  important: "border-primary/35 bg-primary/15 text-primary",
  urgent: "border-destructive/45 bg-destructive/15 text-destructive",
};

const initialForm = {
  title: "",
  body: "",
  priority: "normal" as MemoPriority,
  audience: "all" as MemoAudience,
  published: true,
};

const Memos = () => {
  const { isAdmin, user } = useAuth();
  const [memos, setMemos] = useState<Memo[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState(initialForm);
  const [query, setQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<"all" | MemoPriority>("all");
  const [publishFilter, setPublishFilter] = useState<"all" | "published" | "drafts">("all");

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("memos")
      .select("id, title, body, priority, audience, published, created_at, updated_at")
      .order("created_at", { ascending: false });

    if (error) {
      toast.error(error.message);
      setMemos([]);
    } else {
      setMemos((data as Memo[] | null) ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const stats = useMemo(() => {
    const published = memos.filter((memo) => memo.published).length;
    const urgent = memos.filter((memo) => memo.priority === "urgent").length;
    return { published, urgent };
  }, [memos]);

  const filteredMemos = useMemo(() => {
    const text = query.trim().toLowerCase();
    return memos.filter((memo) => {
      const matchesText = !text || memo.title.toLowerCase().includes(text) || memo.body.toLowerCase().includes(text);
      const matchesPriority = priorityFilter === "all" || memo.priority === priorityFilter;
      const matchesPublish =
        publishFilter === "all" ||
        (publishFilter === "published" && memo.published) ||
        (publishFilter === "drafts" && !memo.published);
      return matchesText && matchesPriority && matchesPublish;
    });
  }, [memos, priorityFilter, publishFilter, query]);

  const createMemo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    const title = form.title.trim();
    const body = form.body.trim();
    if (!title || !body) {
      toast.error("Memo title and body are required");
      return;
    }

    setSaving(true);
    const { error } = await supabase.from("memos").insert({
      title,
      body,
      priority: form.priority,
      audience: form.audience,
      published: form.published,
      created_by: user.id,
    });
    setSaving(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success(form.published ? "Memo published" : "Memo saved as draft");
    setForm(initialForm);
    load();
  };

  const deleteMemo = async (memo: Memo) => {
    if (!confirm(`Delete "${memo.title}"?`)) return;
    const { error } = await supabase.from("memos").delete().eq("id", memo.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Memo deleted");
    load();
  };

  const startEdit = (memo: Memo) => {
    setEditingId(memo.id);
    setEditForm({
      title: memo.title,
      body: memo.body,
      priority: memo.priority,
      audience: memo.audience,
      published: memo.published,
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditForm(initialForm);
  };

  const updateMemo = async (memo: Memo) => {
    const title = editForm.title.trim();
    const body = editForm.body.trim();
    if (!title || !body) {
      toast.error("Memo title and body are required");
      return;
    }

    setSaving(true);
    const { error } = await supabase
      .from("memos")
      .update({
        title,
        body,
        priority: editForm.priority,
        audience: editForm.audience,
        published: editForm.published,
      })
      .eq("id", memo.id);
    setSaving(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success(editForm.published ? "Memo updated" : "Draft updated");
    cancelEdit();
    load();
  };

  const togglePublished = async (memo: Memo) => {
    const { error } = await supabase.from("memos").update({ published: !memo.published }).eq("id", memo.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(memo.published ? "Memo moved to drafts" : "Memo published");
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
              Premium internal communications
            </div>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Memos</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              Publish decisions, announcements, and priority notices in one polished staff feed.
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <Metric label="Total" value={memos.length} />
            <Metric label="Published" value={stats.published} />
            <Metric label="Urgent" value={stats.urgent} />
          </div>
        </div>

        <div className="mb-6 grid gap-3 lg:grid-cols-[1fr_auto_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search memos..."
              className="h-11 border-border/70 bg-card/65 pl-10 shadow-card"
            />
          </div>
          <Select value={priorityFilter} onValueChange={(value: "all" | MemoPriority) => setPriorityFilter(value)}>
            <SelectTrigger className="h-11 min-w-40 border-border/70 bg-card/65 shadow-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All priorities</SelectItem>
              <SelectItem value="normal">Normal</SelectItem>
              <SelectItem value="important">Important</SelectItem>
              <SelectItem value="urgent">Urgent</SelectItem>
            </SelectContent>
          </Select>
          {isAdmin && (
            <Select value={publishFilter} onValueChange={(value: "all" | "published" | "drafts") => setPublishFilter(value)}>
              <SelectTrigger className="h-11 min-w-40 border-border/70 bg-card/65 shadow-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All memos</SelectItem>
                <SelectItem value="published">Published</SelectItem>
                <SelectItem value="drafts">Drafts</SelectItem>
              </SelectContent>
            </Select>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-[0.9fr_1.4fr]">
          {isAdmin && (
            <Card className="border-border/60 bg-gradient-surface p-5 shadow-card">
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
                  <Plus className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <h2 className="font-semibold">Create memo</h2>
                  <p className="text-xs text-muted-foreground">Draft or publish instantly.</p>
                </div>
              </div>
              <form onSubmit={createMemo} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="memo-title">Title</Label>
                  <Input id="memo-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={160} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Priority</Label>
                    <Select value={form.priority} onValueChange={(priority: MemoPriority) => setForm({ ...form, priority })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="normal">Normal</SelectItem>
                        <SelectItem value="important">Important</SelectItem>
                        <SelectItem value="urgent">Urgent</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Audience</Label>
                    <Select value={form.audience} onValueChange={(audience: MemoAudience) => setForm({ ...form, audience })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All users</SelectItem>
                        <SelectItem value="admins">Admins only</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="memo-body">Memo</Label>
                  <Textarea id="memo-body" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} maxLength={5000} className="min-h-40" />
                </div>
                <label className="flex items-center justify-between rounded-md border border-border/60 bg-background/35 p-3 text-sm">
                  <span>
                    <span className="block font-medium">Publish now</span>
                    <span className="text-xs text-muted-foreground">Turn off to keep this memo as an admin draft.</span>
                  </span>
                  <Switch checked={form.published} onCheckedChange={(published) => setForm({ ...form, published })} />
                </label>
                <Button type="submit" disabled={saving} className="w-full bg-gradient-primary text-primary-foreground shadow-elegant hover:opacity-90">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {form.published ? "Publish memo" : "Save draft"}
                </Button>
              </form>
            </Card>
          )}

          <section className={isAdmin ? "" : "lg:col-span-2"}>
            {loading ? (
              <div className="flex justify-center py-20">
                <Loader2 className="h-7 w-7 animate-spin text-primary" />
              </div>
            ) : filteredMemos.length === 0 ? (
              <Card className="flex flex-col items-center gap-3 border-dashed border-border/60 bg-card/40 py-16 text-center">
                <Megaphone className="h-8 w-8 text-muted-foreground" />
                <p className="font-medium">{memos.length === 0 ? "No memos yet" : "No memos match your filters"}</p>
                <p className="text-sm text-muted-foreground">{memos.length === 0 ? "Published notices will appear here." : "Adjust the search or filters above."}</p>
              </Card>
            ) : (
              <div className="space-y-3">
                {filteredMemos.map((memo) => (
                  <Card key={memo.id} className="border-border/60 bg-card/70 p-5 shadow-card transition-smooth hover:border-primary/35 hover:bg-card">
                    {editingId === memo.id ? (
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <Label htmlFor={`edit-title-${memo.id}`}>Title</Label>
                          <Input id={`edit-title-${memo.id}`} value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} maxLength={160} />
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-2">
                            <Label>Priority</Label>
                            <Select value={editForm.priority} onValueChange={(priority: MemoPriority) => setEditForm({ ...editForm, priority })}>
                              <SelectTrigger><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="normal">Normal</SelectItem>
                                <SelectItem value="important">Important</SelectItem>
                                <SelectItem value="urgent">Urgent</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label>Audience</Label>
                            <Select value={editForm.audience} onValueChange={(audience: MemoAudience) => setEditForm({ ...editForm, audience })}>
                              <SelectTrigger><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="all">All users</SelectItem>
                                <SelectItem value="admins">Admins only</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor={`edit-body-${memo.id}`}>Memo</Label>
                          <Textarea id={`edit-body-${memo.id}`} value={editForm.body} onChange={(e) => setEditForm({ ...editForm, body: e.target.value })} maxLength={5000} className="min-h-36" />
                        </div>
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <label className="flex items-center gap-3 text-sm">
                            <Switch checked={editForm.published} onCheckedChange={(published) => setEditForm({ ...editForm, published })} />
                            Published
                          </label>
                          <div className="flex justify-end gap-2">
                            <Button type="button" variant="outline" onClick={cancelEdit} disabled={saving}>
                              <X className="h-4 w-4" /> Cancel
                            </Button>
                            <Button type="button" onClick={() => updateMemo(memo)} disabled={saving} className="bg-gradient-primary text-primary-foreground shadow-elegant hover:opacity-90">
                              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                              Save changes
                            </Button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0">
                            <h2 className="truncate text-lg font-semibold">{memo.title}</h2>
                            <div className="mt-1 text-xs text-muted-foreground">
                              {new Date(memo.created_at).toLocaleString()}
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Badge variant="outline" className={priorityClass[memo.priority]}>{memo.priority}</Badge>
                            {memo.audience === "admins" && <Badge variant="outline">Admins</Badge>}
                            {!memo.published && <Badge variant="outline" className="gap-1"><EyeOff className="h-3 w-3" /> Draft</Badge>}
                            {isAdmin && (
                              <>
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => togglePublished(memo)} aria-label={memo.published ? "Move memo to drafts" : "Publish memo"}>
                                  {memo.published ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => startEdit(memo)} aria-label="Edit memo">
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => deleteMemo(memo)} aria-label="Delete memo">
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                        <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{memo.body}</p>
                      </>
                    )}
                  </Card>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};

const Metric = ({ label, value }: { label: string; value: number }) => (
  <div className="rounded-md border border-border/60 bg-card/60 px-4 py-3 shadow-card">
    <div className="text-2xl font-semibold">{value}</div>
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <Archive className="h-3.5 w-3.5" />
      {label}
    </div>
  </div>
);

export default Memos;
