import "../global.d.ts";
import { createClient as createSupabaseClient } from "npm:@supabase/supabase-js@2";

type SupabaseResponse<T> = { data: T; error: { message?: string } | null };

type DocumentRow = {
  id: string;
  staff_id: string;
  file_path: string;
  uploaded_by: string | null;
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const ANON = Deno.env.get("SUPABASE_ANON_KEY");

    if (!SUPABASE_URL || !SERVICE_ROLE || !ANON) {
      return json({ error: "Missing required Supabase environment variables" }, 500);
    }

    const userClient = createSupabaseClient(SUPABASE_URL, ANON, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser() as SupabaseResponse<{ user?: { id: string } }>;
    if (userErr || !userData?.user) return json({ error: "Unauthorized" }, 401);

    const admin = createSupabaseClient(SUPABASE_URL, SERVICE_ROLE);
    const { data: roleRow } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", userData.user.id)
      .eq("role", "admin")
      .maybeSingle() as SupabaseResponse<{ role: string } | null>;
    const isAdmin = !!roleRow;

    const body = await req.json().catch(() => ({}));
    const action = String(body.action ?? "delete_document");

    if (action === "delete_staff") {
      if (!isAdmin) return json({ error: "Forbidden: admin only" }, 403);

      const staffId = String(body.staffId ?? "").trim();
      if (!staffId) return json({ error: "Missing staff profile" }, 400);

      const { data: docs, error: docsErr } = await admin
        .from("documents")
        .select("file_path")
        .eq("staff_id", staffId) as SupabaseResponse<Array<{ file_path: string }> | null>;
      if (docsErr) return json({ error: docsErr.message ?? "Could not load staff documents" }, 500);

      const paths = (docs ?? []).map((doc) => doc.file_path);
      if (paths.length > 0) {
        const { error: removeErr } = await admin.storage.from("staff-documents").remove(paths) as SupabaseResponse<unknown>;
        if (removeErr) return json({ error: removeErr.message ?? "Could not remove staff document files" }, 500);
      }

      const { error: deleteErr } = await admin.from("staff").delete().eq("id", staffId) as SupabaseResponse<unknown>;
      if (deleteErr) return json({ error: deleteErr.message ?? "Could not delete staff profile" }, 500);

      return json({ deleted: true, staffId });
    }

    const documentId = String(body.documentId ?? "").trim();
    if (!documentId) return json({ error: "Missing document" }, 400);

    const { data: document, error: docErr } = await admin
      .from("documents")
      .select("id, staff_id, file_path, uploaded_by")
      .eq("id", documentId)
      .maybeSingle() as SupabaseResponse<DocumentRow | null>;
    if (docErr) return json({ error: docErr.message ?? "Could not load document" }, 500);
    if (!document) return json({ error: "Document not found" }, 404);
    if (!isAdmin && document.uploaded_by !== userData.user.id) {
      return json({ error: "You can only delete documents you uploaded" }, 403);
    }

    const { error: removeErr } = await admin.storage.from("staff-documents").remove([document.file_path]) as SupabaseResponse<unknown>;
    if (removeErr) return json({ error: removeErr.message ?? "Could not remove document file" }, 500);

    const { error: deleteErr } = await admin.from("documents").delete().eq("id", document.id) as SupabaseResponse<unknown>;
    if (deleteErr) return json({ error: deleteErr.message ?? "Could not delete document record" }, 500);

    return json({ deleted: true, documentId: document.id });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
