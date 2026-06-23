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

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const findUserByEmail = async (admin: AuthAdminClient, email: string) => {
  const perPage = 200;

  for (let page = 1; page <= 50; page += 1) {
    const { data: list, error } = await admin.auth.admin.listUsers({ page, perPage }) as SupabaseResponse<{ users: Array<{ email?: string | null; id: string }> }>;
    if (error) return { user: null, error };

    const user = list.users.find((u: { email?: string | null }) => (u.email ?? "").toLowerCase() === email);
    if (user) return { user, error: null };
    if (list.users.length < perPage) return { user: null, error: null };
  }

  return { user: null, error: new Error("User lookup exceeded 10000 users") };
};

const sendRecoveryEmail = async ({
  apiKey,
  from,
  to,
  actionLink,
}: {
  apiKey: string;
  from: string;
  to: string;
  actionLink: string;
}) => {
  const safeLink = htmlEscape(actionLink);

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to,
      subject: "Reset your Staff Files password",
      html: `
        <div style="font-family: Arial, sans-serif; color: #111827; line-height: 1.55;">
          <p>Hello,</p>
          <p>We received a request to reset your Staff Files password.</p>
          <p>
            <a href="${safeLink}" style="display: inline-block; padding: 10px 14px; background: #111827; color: #ffffff; text-decoration: none; border-radius: 6px;">
              Change password
            </a>
          </p>
          <p>If the button does not work, copy and paste this link into your browser:</p>
          <p><a href="${safeLink}">${safeLink}</a></p>
          <p>If you did not request this, you can ignore this email.</p>
        </div>
      `,
      text: [
        "Hello,",
        "",
        "We received a request to reset your Staff Files password.",
        `Change password: ${actionLink}`,
        "",
        "If you did not request this, you can ignore this email.",
      ].join("\n"),
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(body || `Email provider returned ${response.status}`);
  }
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    const EMAIL_FROM = Deno.env.get("EMAIL_FROM") ?? "Staff Files <onboarding@resend.dev>";
    const APP_URL = Deno.env.get("APP_URL") ?? req.headers.get("origin") ?? SUPABASE_URL;

    if (!SUPABASE_URL || !SERVICE_ROLE) return json({ error: "Missing required Supabase environment variables" }, 500);
    if (!RESEND_API_KEY) return json({ error: "Email provider is not configured" }, 500);

    const body = await req.json().catch(() => ({}));
    const email = String(body.email ?? "").trim().toLowerCase();

    if (!email || !/^\S+@\S+\.\S+$/.test(email) || email.length > 255) {
      return json({ error: "Invalid email" }, 400);
    }

    const admin = createSupabaseClient(SUPABASE_URL, SERVICE_ROLE);
    const { user, error: listErr } = await findUserByEmail(admin, email);
    if (listErr) return json({ error: String(listErr) }, 500);

    if (user) {
      const redirectTo = `${APP_URL?.replace(/\/$/, "")}/auth`;
      const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
        type: "recovery",
        email,
        options: { redirectTo },
      }) as SupabaseResponse<{ properties?: { action_link?: string } }>;

      if (linkErr) return json({ error: String(linkErr) }, 500);
      const actionLink = linkData.properties?.action_link;
      if (!actionLink) return json({ error: "Password reset link could not be generated" }, 500);

      await sendRecoveryEmail({
        apiKey: RESEND_API_KEY,
        from: EMAIL_FROM,
        to: email,
        actionLink,
      });
    }

    return json({ ok: true });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
