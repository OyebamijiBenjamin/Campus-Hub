import "../global.d.ts";
import { createClient as createSupabaseClient } from "npm:@supabase/supabase-js@2";

type SupabaseResponse<T> = { data: T; error: { message?: string } | null };

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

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

    // Verify caller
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
    const callerId = userData.user.id;

    // Admin check via service role
    const admin = createSupabaseClient(SUPABASE_URL, SERVICE_ROLE);
    const { data: roleRow } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", callerId)
      .eq("role", "admin")
      .maybeSingle() as SupabaseResponse<{ role: string } | null>;
    if (!roleRow) {
      return new Response(JSON.stringify({ error: "Forbidden: admin only" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // List all users from auth
    const perPage = 200;
    const allUsers: Array<{ email: string; id: string; created_at: string; user_metadata?: Record<string, unknown> }> = [];

    for (let page = 1; page <= 50; page += 1) {
      const { data: list, error } = await admin.auth.admin.listUsers({ page, perPage }) as SupabaseResponse<{ users: Array<{ email?: string | null; id: string; created_at: string; user_metadata?: Record<string, unknown> }> }>;
      if (error) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      allUsers.push(
        ...list.users.map((u: { email?: string | null; id: string; created_at: string; user_metadata?: Record<string, unknown> }) => ({
          email: u.email ?? "no-email",
          id: u.id,
          created_at: u.created_at,
          user_metadata: u.user_metadata,
        }))
      );

      if (list.users.length < perPage) break;
    }

    // Get roles for each user
    const { data: roles, error: rolesErr } = await admin
      .from("user_roles")
      .select("user_id, role") as SupabaseResponse<Array<{ user_id: string; role: string }> | null>;

    if (rolesErr) {
      return new Response(JSON.stringify({ error: rolesErr.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const roleMap = new Map<string, string[]>();
    for (const r of roles || []) {
      if (!roleMap.has(r.user_id)) roleMap.set(r.user_id, []);
      roleMap.get(r.user_id)!.push(r.role);
    }

    const userIds = allUsers.map((u) => u.id);
    const { data: staffRows, error: staffErr } = await admin
      .from("staff")
      .select("id, full_name, phone_number, office_number, post_held")
      .in("id", userIds) as SupabaseResponse<Array<{
        id: string;
        full_name: string;
        phone_number: string | null;
        office_number: string | null;
        post_held: string | null;
      }> | null>;

    if (staffErr) {
      return new Response(JSON.stringify({ error: staffErr.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const staffMap = new Map((staffRows || []).map((staff) => [staff.id, staff]));

    // Combine and return
    const usersWithRoles = allUsers.map((u) => {
      const staff = staffMap.get(u.id);
      return {
        id: u.id,
        email: u.email,
        roles: roleMap.get(u.id) || [],
        is_admin: (roleMap.get(u.id) || []).includes("admin"),
        created_at: u.created_at,
        full_name: staff?.full_name ?? null,
        phone_number: staff?.phone_number ?? null,
        office_number: staff?.office_number ?? null,
        post_held: staff?.post_held ?? null,
      };
    });

    return new Response(
      JSON.stringify({ users: usersWithRoles }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
