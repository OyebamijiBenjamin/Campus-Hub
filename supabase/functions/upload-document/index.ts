import "../global.d.ts";
import { createClient as createSupabaseClient } from "npm:@supabase/supabase-js@2";

type SupabaseResponse<T> = { data: T; error: { message?: string } | null };

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const sanitizeBaseName = (value: string) => value.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]+/g, "_").trim();

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const ANON = Deno.env.get("SUPABASE_ANON_KEY");

    if (!SUPABASE_URL || !SERVICE_ROLE || !ANON) {
      return new Response(JSON.stringify({ error: "Missing required Supabase environment variables" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userClient = createSupabaseClient(SUPABASE_URL, ANON, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser() as SupabaseResponse<{ user?: { id: string } }>;
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const form = await req.formData();
    const file = form.get("file");
    const staffId = String(form.get("staffId") ?? "").trim();
    const documentName = String(form.get("documentName") ?? "").trim();

    if (!(file instanceof File)) {
      return new Response(JSON.stringify({ error: "Missing file" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!staffId) {
      return new Response(JSON.stringify({ error: "Missing staff profile" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!documentName || documentName.length > 180) {
      return new Response(JSON.stringify({ error: "Document name is required and must be 180 characters or less" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (file.size > 20 * 1024 * 1024) {
      return new Response(JSON.stringify({ error: "File too large (max 20MB)" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createSupabaseClient(SUPABASE_URL, SERVICE_ROLE);
    const { data: staff } = await admin
      .from("staff")
      .select("id")
      .eq("id", staffId)
      .maybeSingle() as SupabaseResponse<{ id: string } | null>;
    if (!staff) {
      return new Response(JSON.stringify({ error: "Staff profile not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const ext = file.name.split(".").pop() || "bin";
    const safeName = sanitizeBaseName(documentName) || "document";
    const filePath = `${userData.user.id}/${staffId}/${Date.now()}_${safeName}.${ext}`;

    const { error: uploadErr } = await admin.storage.from("staff-documents").upload(filePath, file, {
      contentType: file.type || undefined,
      upsert: false,
    }) as SupabaseResponse<unknown>;
    if (uploadErr) {
      return new Response(JSON.stringify({ error: `Storage upload failed: ${uploadErr.message ?? String(uploadErr)}` }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: existingDoc } = await admin
      .from("documents")
      .select("id, file_path")
      .eq("staff_id", staffId)
      .eq("uploaded_by", userData.user.id)
      .ilike("file_name", documentName)
      .maybeSingle() as SupabaseResponse<{ id: string; file_path: string } | null>;

    let rowResponse: SupabaseResponse<unknown>;
    if (existingDoc) {
      rowResponse = await admin
        .from("documents")
        .update({
          file_path: filePath,
          file_name: documentName,
          file_size: file.size,
          mime_type: file.type || null,
          uploaded_by: userData.user.id,
          uploaded_at: new Date().toISOString(),
        })
        .eq("id", existingDoc.id)
        .select("id, file_path, file_name, file_size, uploaded_at, uploaded_by")
        .maybeSingle() as SupabaseResponse<unknown>;
      if (!rowResponse.error && existingDoc.file_path !== filePath) {
        await admin.storage.from("staff-documents").remove([existingDoc.file_path]).catch(() => null);
      }
    } else {
      rowResponse = await admin
        .from("documents")
        .insert({
          staff_id: staffId,
          file_path: filePath,
          file_name: documentName,
          file_size: file.size,
          mime_type: file.type || null,
          uploaded_by: userData.user.id,
        })
        .select("id, file_path, file_name, file_size, uploaded_at, uploaded_by")
        .maybeSingle() as SupabaseResponse<unknown>;
    }

    if (rowResponse.error) {
      await admin.storage.from("staff-documents").remove([filePath]).catch(() => null);
      return new Response(JSON.stringify({ error: `Document record failed: ${rowResponse.error.message ?? String(rowResponse.error)}` }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ document: rowResponse.data }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
