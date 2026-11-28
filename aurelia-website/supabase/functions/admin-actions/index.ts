import { withSupabase } from "npm:@supabase/server@1";

// Inlined helpers so this file can be pasted into the Supabase Dashboard editor.
// CORS and preflight are handled by withSupabase.
function normalizeEmail(value: unknown): string { return String(value ?? "").trim().toLowerCase(); }
function validEmail(value: string): boolean { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254; }
function validPassword(value: unknown): boolean { return typeof value === "string" && value.length >= 8 && value.length <= 128; }
const OWNER_EMAIL = "shehlaahmadxai18@gmail.com";
async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
function randomToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function siteBaseUrl(): string {
  const value = String(Deno.env.get("SITE_BASE_URL") || "").trim();
  if (!value || !/^https?:\/\//i.test(value)) throw new Error("SITE_BASE_URL is not configured");
  return value.replace(/\/+$/, "");
}
async function allowRequest(admin: any, action: string, identity: string, limit: number, windowSeconds: number): Promise<boolean> {
  try {
    const key = await sha256(`${action}:${identity}`);
    const now = new Date();
    const { data, error } = await admin.from("rate_limits").select("window_start,count").eq("key", key).maybeSingle();
    if (error) return false;
    const elapsed = data ? now.getTime() - Date.parse(data.window_start) : Infinity;
    if (data && Number.isFinite(elapsed) && elapsed < windowSeconds * 1000) {
      if (Number(data.count) >= limit) return false;
      await admin.from("rate_limits").update({ count: Number(data.count) + 1 }).eq("key", key);
      return true;
    }
    await admin.from("rate_limits").upsert({ key, window_start: now.toISOString(), count: 1 });
    return true;
  } catch { return false; }
}
async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  const apiKey = String(Deno.env.get("RESEND_API_KEY") || "").trim();
  const from = String(Deno.env.get("EMAIL_FROM") || "").trim();
  if (!apiKey || !from) throw new Error("Email is not configured");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, html }),
  });
  if (!response.ok) throw new Error("Email provider rejected the message");
}
async function logActivity(admin: any, action: string, options: {
  actorId?: string | null; targetType?: string; targetId?: string;
  oldValue?: unknown; newValue?: unknown; details?: Record<string, unknown>;
} = {}): Promise<void> {
  await admin.rpc("write_admin_activity", {
    p_action: action,
    p_target_type: options.targetType ?? null,
    p_target_id: options.targetId ?? null,
    p_old_value: options.oldValue ?? null,
    p_new_value: options.newValue ?? null,
    p_details: options.details ?? {},
    p_actor_id: options.actorId ?? null,
  });
}
async function userIsAdmin(admin: any, userId: string): Promise<boolean> {
  const { data, error } = await admin.from("profiles").select("role").eq("id", userId).maybeSingle();
  return !error && data?.role === "admin";
}

function inviteEmail(token: string, email: string): string {
  const link = `${siteBaseUrl()}/owners-portal/index.html?invite=${encodeURIComponent(token)}`;
  return `
    <div style="font-family:Arial,sans-serif;max-width:560px;line-height:1.6">
      <h2 style="color:#7a5b18">AURELIA admin invitation</h2>
      <p>You have been invited to manage AURELIA as an admin: <strong>${email}</strong></p>
      <p>Open the link below, choose your password, then sign in at the owner portal.</p>
      <p><a href="${link}" style="background:#C9A24D;color:#1a1405;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">Set my password</a></p>
      <p style="color:#666;font-size:13px">This invitation expires in 30 minutes and can be used only once.</p>
    </div>`;
}

export default {
  fetch: withSupabase({ auth: "user" }, async (req: Request, ctx: any) => {
    let body: any = {};
    try { body = await req.json(); } catch { body = {}; }
    const action = String(body.action || "");
    const admin = ctx.supabaseAdmin;
    const actorId = String(ctx.userClaims?.sub || "");

    try {
      if (!(await userIsAdmin(admin, actorId))) {
        return Response.json({ error: "Only admin accounts can use this service." }, 403);
      }

      // ----------------------------------------------------------------
      // Owner-only admin list, partner invitations and direct partner creation.
      // ----------------------------------------------------------------
      if (action === "list_admins" || action === "invite" || action === "add_partner") {
        const { data: role, error: roleError } = await ctx.supabase
          .from("admin_roles")
          .select("kind")
          .eq("user_id", actorId)
          .maybeSingle();
        if (roleError || role?.kind !== "owner") {
          return Response.json({ error: "Only the owner can manage admin accounts." }, 403);
        }

        if (action === "list_admins") {
          const { data, error } = await admin.rpc("list_admin_accounts");
          if (error) return Response.json({ error: "Could not load admin accounts." }, 500);
          return Response.json({ admins: data || [] });
        }

        const email = normalizeEmail(body.email);
        if (!validEmail(email)) return Response.json({ error: "Enter a valid email address." }, 400);

        // The existing owner account is never invited or modified here.
        const { data: existingId } = await admin.rpc("find_auth_user_by_email", { p_email: email });
        if (existingId) {
          const { data: targetRole } = await admin
            .from("admin_roles")
            .select("kind")
            .eq("user_id", existingId)
            .maybeSingle();
          if (targetRole?.kind === "owner") {
            return Response.json({ error: "The owner account cannot be managed here." }, 403);
          }
        }

        if (action === "add_partner") {
          const fullName = String(body.fullName || "").trim();
          const password = body.password;
          if (fullName.length < 2 || fullName.length > 80) {
            return Response.json({ error: "Enter a name of at least 2 characters." }, 400);
          }
          if (!validPassword(password)) {
            return Response.json({ error: "Use a temporary password of at least 8 characters." }, 400);
          }
          if (email === normalizeEmail(OWNER_EMAIL)) {
            return Response.json({ error: "The owner account cannot be managed here." }, 403);
          }
          if (!(await allowRequest(admin, "admin_add_partner", actorId, 10, 3600))) {
            return Response.json({ error: "Too many partner accounts. Please try again later." }, 429);
          }

          if (existingId) {
            const { data: targetProfile } = await admin
              .from("profiles")
              .select("role")
              .eq("id", existingId)
              .maybeSingle();
            if (targetProfile?.role === "admin") {
              return Response.json({ error: "That email already has admin access." }, 409);
            }
            return Response.json({ error: "That email already has an account. Use the email invitation form instead." }, 409);
          }

          const [{ count: activeCount, error: activeError }, { count: pendingCount, error: pendingError }] = await Promise.all([
            admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "admin"),
            admin.from("admin_invites").select("id", { count: "exact", head: true })
              .is("used_at", null).gt("expires_at", new Date().toISOString()),
          ]);
          if (activeError || pendingError) {
            return Response.json({ error: "Could not verify the admin places right now." }, 500);
          }
          if ((Number(activeCount) || 0) + (Number(pendingCount) || 0) >= 3) {
            return Response.json({ error: "All three admin places are already used or invited." }, 409);
          }

          const { data: created, error: createError } = await admin.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
            user_metadata: { full_name: fullName },
          });
          if (createError || !created?.user) {
            return Response.json({ error: "Could not create the partner account." }, 500);
          }
          const userId = created.user.id;
          const rollback = async () => {
            try { await admin.auth.admin.deleteUser(userId); } catch { /* non-blocking */ }
          };

          const { error: profileError } = await admin
            .from("profiles")
            .upsert({ id: userId, full_name: fullName, role: "admin" }, { onConflict: "id" });
          if (profileError) {
            await rollback();
            return Response.json({ error: "Could not finish the partner account." }, 500);
          }

          const { error: roleError } = await admin
            .from("admin_roles")
            .upsert({ user_id: userId, kind: "partner" }, { onConflict: "user_id", ignoreDuplicates: true });
          if (roleError) {
            await rollback();
            return Response.json({ error: "Could not assign the partner role." }, 500);
          }

          try {
            await logActivity(admin, "admin_partner_created", {
              actorId,
              targetType: "auth_user",
              targetId: userId,
              details: { email, method: "temporary_password" },
            });
          } catch { /* non-blocking */ }

          return Response.json({ ok: true, message: "Partner account created. Share the temporary password securely; it is not shown again." });
        }

        if (!(await allowRequest(admin, "admin_invite", actorId, 10, 3600))) {
          return Response.json({ error: "Too many invitations. Please try again later." }, 429);
        }

        // Clear an expired, unused invite for this email so it can be resent.
        await admin
          .from("admin_invites")
          .delete()
          .eq("email", email)
          .is("used_at", null)
          .lt("expires_at", new Date().toISOString());

        const token = randomToken();
        const tokenHash = await sha256(token);
        const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
        const { error: insertError } = await admin.from("admin_invites").insert({
          email,
          token_hash: tokenHash,
          invited_by: actorId,
          expires_at: expiresAt,
        });
        if (insertError) {
          return Response.json({ error: "All three admin places are already used or invited." }, 409);
        }

        try {
          await sendEmail(email, "AURELIA admin invitation", inviteEmail(token, email));
        } catch {
          await admin.from("admin_invites").delete().eq("token_hash", tokenHash);
          return Response.json({ error: "Email is not configured yet." }, 503);
        }

        try {
          await logActivity(admin, "admin_invite_sent", {
            actorId,
            targetType: "email",
            targetId: email,
            details: { role: "partner" },
          });
        } catch { /* non-blocking */ }

        return Response.json({ ok: true, message: "Invitation sent. It expires in 30 minutes." });
      }

      // ----------------------------------------------------------------
      // Each admin can change only their own password.
      // ----------------------------------------------------------------
      if (action === "change_password") {
        const currentPassword = body.currentPassword;
        const newPassword = body.newPassword;
        if (typeof currentPassword !== "string" || !validPassword(newPassword)) {
          return Response.json({ error: "Enter your current password and a new password of at least 8 characters." }, 400);
        }

        const { error } = await ctx.supabase.auth.updateUser({
          password: newPassword,
          current_password: currentPassword,
        });
        if (error) return Response.json({ error: "Your current password is incorrect." }, 400);

        try {
          await logActivity(admin, "password_changed", {
            actorId,
            targetType: "auth_user",
            targetId: actorId,
            details: { method: "owner_portal" },
          });
        } catch { /* non-blocking */ }

        return Response.json({ ok: true, message: "Password changed." });
      }

      return Response.json({ error: "Unknown admin action." }, 400);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Request failed";
      if (/SITE_BASE_URL|Email is not configured/i.test(message)) {
        return Response.json({ error: "Email is not configured yet." }, 503);
      }
      return Response.json({ error: message }, 500);
    }
  }),
};
