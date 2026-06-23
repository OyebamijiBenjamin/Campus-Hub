import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { formatFunctionInvokeError } from "@/lib/function-error";
import {
  ArrowLeft, Briefcase, Building2, Download, FileText, Loader2, Phone, Trash2, Upload,
} from "lucide-react";

interface Staff {
  id: string;
  full_name: string;
  phone_number: string | null;
  office_number: string | null;
  post_held: string | null;
}

interface DocItem {
  id: string;
  file_path: string;
  file_name: string;
  file_size: number | null;
  uploaded_at: string;
  uploaded_by: string | null;
}

const formatBytes = (b?: number | null) => {
  if (!b) return "";
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
};

const StaffDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const [staff, setStaff] = useState<Staff | null>(null);
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [newDocumentName, setNewDocumentName] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canUploadDocuments = !!user;

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    const { data: s, error: staffError } = await supabase
      .from("staff")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (staffError) {
      toast.error(staffError.message);
      setStaff(null);
      setDocs([]);
      setLoading(false);
      return;
    }

    setStaff(s as Staff | null);

    if (user) {
      let query = supabase
        .from("documents")
        .select("id, file_path, file_name, file_size, uploaded_at, uploaded_by")
        .eq("staff_id", id)
        .order("uploaded_at", { ascending: false });

      if (!isAdmin) {
        query = query.eq("uploaded_by", user.id);
      }

      const { data: d, error: docsError } = await query;
      if (docsError) {
        toast.error(docsError.message);
        setDocs([]);
      } else {
        setDocs((d as DocItem[]) ?? []);
      }
    } else {
      setDocs([]);
    }

    setLoading(false);
  }, [id, isAdmin, user]);

  useEffect(() => { load(); }, [load]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !id || !user) {
      toast.error("Missing file, staff ID, or user session");
      return;
    }
    const fileName = newDocumentName.trim();
    if (!fileName) {
      toast.error("Please enter a document name before uploading.");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      toast.error("File too large (max 20MB)");
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);
    formData.append("staffId", id);
    formData.append("documentName", fileName);

    const existingDoc = docs.find((doc) => doc.file_name.trim().toLowerCase() === fileName.toLowerCase());
    const { data: uploadResult, error: uploadError } = await supabase.functions.invoke<{ error?: string }>("upload-document", {
      body: formData,
    });

    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";

    if (uploadError || uploadResult?.error) {
      const message = uploadResult?.error ?? await formatFunctionInvokeError(uploadError, "Unknown error");
      toast.error(`Document upload failed: ${message}`);
      return;
    }

    toast.success(existingDoc ? "Document replaced successfully" : "Document uploaded");

    setNewDocumentName("");
    load();
  };

  const handleDownload = async (doc: DocItem) => {
    const { data, error } = await supabase.storage
      .from("staff-documents")
      .createSignedUrl(doc.file_path, 60, { download: doc.file_name });
    if (error || !data) {
      toast.error("Could not generate download link");
      return;
    }
    window.open(data.signedUrl, "_blank");
  };

  const handleDelete = async (doc: DocItem) => {
    if (!confirm(`Delete "${doc.file_name}"?`)) return;
    const { data, error } = await supabase.functions.invoke<{ error?: string }>("delete-document", {
      body: { documentId: doc.id },
    });
    if (error || data?.error) {
      toast.error(data?.error ?? await formatFunctionInvokeError(error, "Could not delete document"));
      return;
    }
    toast.success("Deleted");
    load();
  };

  const handleDeleteStaff = async () => {
    if (!staff) return;
    if (!confirm(`Delete ${staff.full_name} and all their documents?`)) return;
    const { data, error } = await supabase.functions.invoke<{ error?: string }>("delete-document", {
      body: { action: "delete_staff", staffId: staff.id },
    });
    if (error || data?.error) {
      toast.error(data?.error ?? await formatFunctionInvokeError(error, "Could not delete staff"));
      return;
    }
    toast.success("Staff deleted");
    navigate("/");
  };

  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="container py-8">
        {isAdmin && (
          <Link to="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-smooth hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back to directory
          </Link>
        )}

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        ) : !staff ? (
          <Card className="p-8 text-center text-muted-foreground">Staff not found.</Card>
        ) : (
          <>
            <Card className="mb-6 overflow-hidden border-border/60 bg-gradient-surface p-6 shadow-card sm:p-8">
              <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-4">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-gradient-primary text-2xl font-bold text-primary-foreground shadow-elegant">
                    {staff.full_name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{staff.full_name}</h1>
                    {staff.post_held && (
                      <p className="mt-1 text-sm text-muted-foreground">{staff.post_held}</p>
                    )}
                  </div>
                </div>
                {isAdmin && (
                  <Button variant="outline" size="sm" onClick={handleDeleteStaff} className="text-destructive hover:bg-destructive/10 hover:text-destructive">
                    <Trash2 className="h-4 w-4" /> Delete staff
                  </Button>
                )}
              </div>

              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                <InfoTile icon={<Phone className="h-4 w-4" />} label="Phone" value={staff.phone_number} />
                <InfoTile icon={<Building2 className="h-4 w-4" />} label="Office address" value={staff.office_number} />
                <InfoTile icon={<Briefcase className="h-4 w-4" />} label="Post held" value={staff.post_held} />
              </div>
            </Card>

            <>
              <div className="mb-4 flex flex-col gap-3 border-b border-border/60 pb-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="text-xl font-semibold">Documents</h2>
                  <p className="text-xs text-muted-foreground">{docs.length} file{docs.length === 1 ? "" : "s"} / most recent first</p>
                </div>
                {canUploadDocuments && (
                  <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                    <div className="space-y-2">
                      <label htmlFor="document-name" className="text-sm font-medium text-foreground">Document name</label>
                      <input
                        id="document-name"
                        type="text"
                        value={newDocumentName}
                        onChange={(e) => setNewDocumentName(e.target.value)}
                        className="w-full rounded-md border border-border/60 bg-card/50 px-3 py-2 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
                        placeholder="Enter a unique document name"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <input ref={fileInputRef} type="file" onChange={handleUpload} className="hidden" />
                      <Button
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploading}
                        className="bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-elegant"
                      >
                        {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                        Upload
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              {docs.length === 0 ? (
                <Card className="flex flex-col items-center gap-3 border-dashed border-border/60 bg-card/40 py-12 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-md bg-primary/10">
                    <FileText className="h-6 w-6 text-primary" />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {canUploadDocuments ? "No documents yet. Upload the first one." : "Sign in to upload documents here."}
                  </p>
                </Card>
              ) : (
                <div className="space-y-2">
                  {docs.map((doc, idx) => (
                    <Card key={doc.id} className="flex items-center gap-3 border-border/60 bg-card/70 p-3 shadow-card transition-smooth hover:border-primary/40 hover:bg-card sm:p-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-sm font-semibold text-primary">
                        {idx + 1}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">{doc.file_name}</div>
                        <div className="text-xs text-muted-foreground">
                          {new Date(doc.uploaded_at).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}
                          {doc.file_size ? ` / ${formatBytes(doc.file_size)}` : ""}
                        </div>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => handleDownload(doc)}>
                        <Download className="h-4 w-4" />
                        <span className="hidden sm:inline">Download</span>
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => handleDelete(doc)} className="text-destructive hover:bg-destructive/10 hover:text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </Card>
                  ))}
                </div>
              )}
            </>
          </>
        )}
      </main>
    </div>
  );
};

const InfoTile = ({ icon, label, value }: { icon: React.ReactNode; label: string; value: string | null }) => (
  <div className="rounded-md border border-border/60 bg-background/40 p-3">
    <div className="mb-1 flex items-center gap-1.5 text-xs text-muted-foreground">
      {icon} {label}
    </div>
    <div className="text-sm font-medium">{value || "-"}</div>
  </div>
);

export default StaffDetail;
