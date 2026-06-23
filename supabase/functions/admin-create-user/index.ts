import "../global.d.ts";
declare const Deno: {
  serve(handler: (req: Request) => Promise<Response>): void;
  env: { get(key: string): string | undefined };
};
import { createClient as createSupabaseClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type AuthAdminClient = SupabaseClient<unknown, "public", "public", unknown, unknown>;
type SupabaseResponse<T> = { data: T; error: unknown };

const htmlEscape = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const sendLoginDetailsEmail = async ({
  apiKey,
  from,
  to,
  fullName,
  email,
  password,
  appUrl,
  subject = "Your Staff Files login details",
  intro = "Your Staff Files account has been created. Use these details to sign in:",
}: {
  apiKey: string;
  from: string;
  to: string;
  fullName: string;
  email: string;
  password: string;
  appUrl: string;
  subject?: string;
  intro?: string;
}) => {
  const safeName = htmlEscape(fullName);
  const safeEmail = htmlEscape(email);
  const safePassword = htmlEscape(password);
  const safeAppUrl = htmlEscape(appUrl);
  const safeIntro = htmlEscape(intro);

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to,
      subject,
      html: `
        <div style="font-family: Arial, sans-serif; color: #111827; line-height: 1.55;">
          <p>Hello ${safeName},</p>
          <p>${safeIntro}</p>
          <table style="border-collapse: collapse; margin: 16px 0;">
            <tr>
              <td style="padding: 8px 12px; border: 1px solid #e5e7eb; font-weight: 700;">Login page</td>
              <td style="padding: 8px 12px; border: 1px solid #e5e7eb;"><a href="${safeAppUrl}">${safeAppUrl}</a></td>
            </tr>
            <tr>
              <td style="padding: 8px 12px; border: 1px solid #e5e7eb; font-weight: 700;">Email</td>
              <td style="padding: 8px 12px; border: 1px solid #e5e7eb;">${safeEmail}</td>
            </tr>
            <tr>
              <td style="padding: 8px 12px; border: 1px solid #e5e7eb; font-weight: 700;">Temporary password</td>
              <td style="padding: 8px 12px; border: 1px solid #e5e7eb;">${safePassword}</td>
            </tr>
          </table>
          <p>Please sign in and keep this message secure.</p>
        </div>
      `,
      text: [
        `Hello ${fullName},`,
        "",
        intro,
        `Login page: ${appUrl}`,
        `Email: ${email}`,
        `Temporary password: ${password}`,
        "",
        "Please sign in and keep this message secure.",
      ].join("\n"),
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(body || `Email provider returned ${response.status}`);
  }
};

const findUserByEmail = async (admin: AuthAdminClient, email: string) => {
  const perPage = 200;

  for (let page = 1; page <= 50; page += 1) {
    const { data: list, error } = await admin.auth.admin.listUsers({ page, perPage }) as SupabaseResponse<{ users: Array<{ email?: string | null; id: string; created_at: string }> }>;
    if (error) return { user: null, error };

    const user = list.users.find((u: { email?: string | null }) => (u.email ?? "").toLowerCase() === email);
    if (user) return { user, error: null };
    if (list.users.length < perPage) return { user: null, error: null };
  }

  return { user: null, error: new Error("User lookup exceeded 10000 users") };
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
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    const EMAIL_FROM = Deno.env.get("EMAIL_FROM") ?? "Staff Files <onboarding@resend.dev>";
    const APP_URL = Deno.env.get("APP_URL") ?? req.headers.get("origin") ?? SUPABASE_URL;

    if (!SUPABASE_URL || !SERVICE_ROLE || !ANON) {
      return new Response(JSON.stringify({ error: "Missing required Supabase environment variables" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const appUrl = APP_URL ?? SUPABASE_URL;

    // Verify caller
    const userClient = createSupabaseClient(SUPABASE_URL, ANON, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser() as SupabaseResponse<{ user?: { id: string; email?: string | null } }>;
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const callerId = userData.user.id;
    const callerEmail = userData.user.email ?? null;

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

    const body = await req.json().catch(() => ({}));
    const action = String(body.action ?? "create");
    const email = String(body.email ?? "").trim().toLowerCase();
    const fullName = String(body.fullName ?? "").trim();
    const password = String(body.password ?? "");
    const phoneNumber = body.phoneNumber === null || body.phoneNumber === undefined ? null : String(body.phoneNumber).trim();
    const officeAddress = body.officeAddress === null || body.officeAddress === undefined ? null : String(body.officeAddress).trim();
    const postHeld = body.postHeld === null || body.postHeld === undefined ? null : String(body.postHeld).trim();
    const makeAdmin = !!body.makeAdmin;

    if (!email || !/^\S+@\S+\.\S+$/.test(email) || email.length > 255) {
      return new Response(JSON.stringify({ error: "Invalid email" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "create" && (!fullName || fullName.length > 120)) {
      return new Response(JSON.stringify({ error: "Full name is required and must be 120 characters or less" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "create" && ((phoneNumber?.length ?? 0) > 40 || (officeAddress?.length ?? 0) > 120 || (postHeld?.length ?? 0) > 120)) {
      return new Response(JSON.stringify({ error: "Staff details exceed allowed length" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "reset_password") {
      if (password.length < 6 || password.length > 72) {
        return new Response(JSON.stringify({ error: "Password must be 6-72 characters" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const { user: target, error: listErr } = await findUserByEmail(admin, email);
      if (listErr) {
        return new Response(JSON.stringify({ error: String(listErr) }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (!target) {
        return new Response(JSON.stringify({ error: "User not found" }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const { error: updErr } = await admin.auth.admin.updateUserById(target.id, { password }) as SupabaseResponse<unknown>;
      if (updErr) {
        return new Response(JSON.stringify({ error: String(updErr) }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      let resetEmailSent = false;
      let resetEmailError: string | null = null;
      if (RESEND_API_KEY) {
        try {
          const { data: staffRow } = await admin
            .from("staff")
            .select("full_name")
            .eq("id", target.id)
            .maybeSingle() as SupabaseResponse<{ full_name?: string | null } | null>;
          await sendLoginDetailsEmail({
            apiKey: RESEND_API_KEY,
            from: EMAIL_FROM,
            to: email,
            fullName: staffRow?.full_name ?? target.email ?? email,
            email,
            password,
            appUrl,
            subject: "Your Staff Files password was reset",
            intro: "An administrator reset your Staff Files password. Use these details to sign in:",
          });
          resetEmailSent = true;
        } catch (emailErr) {
          resetEmailError = emailErr instanceof Error ? emailErr.message : String(emailErr);
        }
      } else {
        resetEmailError = "Email provider is not configured";
      }
      await admin.from("admin_activity_log").insert({
        actor_id: callerId,
        actor_email: callerEmail,
        action: "reset_password",
        target_user_id: target.id,
        target_email: target.email,
        metadata: {
          reset_email_sent: resetEmailSent,
          reset_email_error: resetEmailError,
        },
      });
      return new Response(
        JSON.stringify({
          id: target.id,
          email: target.email,
          action: "reset_password",
          reset_email_sent: resetEmailSent,
          reset_email_error: resetEmailError,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (action === "grant_admin") {
      const { user: target, error: listErr } = await findUserByEmail(admin, email);
      if (listErr) {
        return new Response(JSON.stringify({ error: String(listErr) }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (!target) {
        return new Response(JSON.stringify({ error: "User not found" }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { error: roleErr } = await admin.from("user_roles").upsert(
        {
          user_id: target.id,
          role: "admin",
        },
        { onConflict: "user_id,role" },
      ) as SupabaseResponse<unknown>;
      if (roleErr) {
        return new Response(JSON.stringify({ error: String(roleErr) }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      await admin.from("admin_activity_log").insert({
        actor_id: callerId,
        actor_email: callerEmail,
        action: "grant_admin",
        target_user_id: target.id,
        target_email: target.email,
        metadata: { role: "admin" },
      });

      return new Response(
        JSON.stringify({ id: target.id, email: target.email, role: "admin", action: "grant_admin" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (password.length < 6 || password.length > 72) {
      return new Response(JSON.stringify({ error: "Password must be 6-72 characters" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    }) as SupabaseResponse<{ user?: { id: string; email?: string | null } }>;
    if (createErr || !created.user) {
      const errorMessage = createErr && typeof createErr === "object" && "message" in createErr ? String((createErr as { message?: string }).message) : "Failed to create user";
      return new Response(JSON.stringify({ error: errorMessage }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { error: staffErr } = await admin.from("staff").insert({
      id: created.user.id,
      full_name: fullName,
      phone_number: phoneNumber || null,
      office_number: officeAddress || null,
      post_held: postHeld || null,
    }) as SupabaseResponse<unknown>;
    if (staffErr) {
      await admin.auth.admin.deleteUser(created.user.id).catch(() => null);
      return new Response(JSON.stringify({ error: `User created but staff record failed: ${String(staffErr)}` }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const role = makeAdmin ? "admin" : "user";
    const { error: roleErr } = await admin.from("user_roles").insert({
      user_id: created.user.id,
      role,
    }) as SupabaseResponse<unknown>;
    if (roleErr) {
      await admin.from("staff").delete().eq("id", created.user.id).catch(() => null);
      await admin.auth.admin.deleteUser(created.user.id).catch(() => null);
      return new Response(JSON.stringify({ error: `User created but role assignment failed: ${String(roleErr)}` }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let loginEmailSent = false;
    let loginEmailError: string | null = null;
    if (RESEND_API_KEY) {
      try {
        await sendLoginDetailsEmail({
          apiKey: RESEND_API_KEY,
          from: EMAIL_FROM,
          to: email,
          fullName,
          email,
          password,
          appUrl,
        });
        loginEmailSent = true;
      } catch (emailErr) {
        loginEmailError = emailErr instanceof Error ? emailErr.message : String(emailErr);
      }
    } else {
      loginEmailError = "Email provider is not configured";
    }

    await admin.from("admin_activity_log").insert({
      actor_id: callerId,
      actor_email: callerEmail,
      action: "create_user",
      target_user_id: created.user.id,
      target_email: created.user.email,
      metadata: {
        role,
        staff_id: created.user.id,
        full_name: fullName,
        phone_number: phoneNumber,
        office_address: officeAddress,
        post_held: postHeld,
        login_email_sent: loginEmailSent,
        login_email_error: loginEmailError,
      },
    });

    return new Response(
      JSON.stringify({
        id: created.user.id,
        email: created.user.email,
        role,
        staff_id: created.user.id,
        login_email_sent: loginEmailSent,
        login_email_error: loginEmailError,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
