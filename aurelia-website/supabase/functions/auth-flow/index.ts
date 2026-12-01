import { withSupabase } from "npm:@supabase/server@1";

// Inlined helpers so this file can be pasted into the Supabase Dashboard editor.
// CORS and preflight are handled by withSupabase.
function normalizeEmail(value: unknown): string { return String(value ?? "").trim().toLowerCase(); }
function validEmail(value: string): boolean { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254; }
function validPassword(value: unknown): boolean { return typeof value === "string" && value.length >= 8 && value.length <= 128; }
function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || "unknown";
}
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
  const { data, error } = await admin
    .from("profiles")
    .select("role,is_active")
    .eq("id", userId)
    .maybeSingle();
  return !error && data?.role === "admin" && data?.is_active !== false;
}

function resetEmail(token: string): string {
  const link = `${siteBaseUrl()}/owners-portal/index.html?reset=${encodeURIComponent(token)}`;
  return `
    <div style="font-family:Arial,sans-serif;max-width:560px;line-height:1.6">
      <h2 style="color:#7a5b18">Reset your AURELIA password</h2>
      <p>Use the link below within 30 minutes. It can be used only once.</p>
      <p><a href="${link}" style="background:#C9A24D;color:#1a1405;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">Reset password</a></p>
      <p style="color:#666;font-size:13px">If you did not request this, you can ignore this email.</p>
    </div>`;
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
  fetch: withSupabase({ auth: "publishable" }, async (req: Request, ctx: any) => {
    let body: any = {};
    try { body = await req.json(); } catch { body = {}; }
    const action = String(body.action || "");
    const admin = ctx.supabaseAdmin;

    try {
      // ------------------------------------------------------------------
      // Login through a helper so admin logins are reliably logged.
      // The password is never logged or echoed back.
      // ------------------------------------------------------------------
      if (action === "login") {
        const email = normalizeEmail(body.email);
        const password = body.password;
        if (!email || typeof password !== "string") {
          return Response.json({ error: "Enter your email and password." }, { status: 400 });
        }

        const { data, error } = await ctx.supabase.auth.signInWithPassword({ email, password });
        if (error) return Response.json({ error: error.message }, { status: 401 });
        if (!data.session || !data.user) return Response.json({ error: "Sign in failed." }, { status: 401 });

        // A disabled partner is never allowed back into the portal. The ban
        // normally blocks this earlier; this is the in-app second gate.
        const { data: loginProfile } = await admin
          .from("profiles")
          .select("role,is_active")
          .eq("id", data.user.id)
          .maybeSingle();
        if (loginProfile?.role === "admin" && loginProfile?.is_active === false) {
          await admin.rpc("revoke_partner_sessions", { p_user_id: data.user.id });
          return Response.json({ error: "This account is disabled. Contact the owner." }, { status: 403 });
        }

        if (await userIsAdmin(admin, data.user.id)) {
          try {
            await logActivity(admin, "admin_login", {
              actorId: data.user.id,
              targetType: "auth_user",
              targetId: data.user.id,
              details: { method: "password" },
            });
          } catch { /* logging must never block sign-in */ }
        }

        return Response.json({ session: data.session, user: data.user }, { status: 200 });
      }

      // ------------------------------------------------------------------
      // Forgot password: always the same response, known email or not.
      // ------------------------------------------------------------------
      if (action === "forgot") {
        const email = normalizeEmail(body.email);
        const generic = { ok: true, message: "If that account exists, a reset link has been sent." };
        if (!validEmail(email)) return Response.json(generic, { status: 200 });

        const ip = clientIp(req);
        const ok = await allowRequest(admin, "forgot", sha256(email), 3, 3600)
          && await allowRequest(admin, "forgot:ip", ip, 10, 3600);
        if (!ok) return Response.json(generic, { status: 200 });

        try {
          const { data: userId } = await admin.rpc("find_admin_user_by_email", { p_email: email });
          if (userId) {
            // A newer request invalidates any older unused reset link.
            await admin
              .from("password_resets")
              .update({ used_at: new Date().toISOString() })
              .eq("user_id", userId)
              .is("used_at", null);

            const token = randomToken();
            const tokenHash = await sha256(token);
            const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

            const { error: insertError } = await admin.from("password_resets").insert({
              user_id: userId,
              token_hash: tokenHash,
              expires_at: expiresAt,
            });
            if (!insertError) {
              try { await sendEmail(email, "Reset your AURELIA password", resetEmail(token)); }
              catch { /* never disclose whether the email sent or the account exists */ }
            }
          }
        } catch { /* generic response in every case */ }

        return Response.json(generic, { status: 200 });
      }

      // ------------------------------------------------------------------
      // One-time reset link, valid for 30 minutes.
      // ------------------------------------------------------------------
      if (action === "reset") {
        const token = String(body.token || "");
        if (!token || !validPassword(body.password)) {
          return Response.json({ error: "Choose a password of at least 8 characters." }, { status: 400 });
        }
        if (!(await allowRequest(admin, "reset:ip", clientIp(req), 20, 3600))) {
          return Response.json({ error: "Too many attempts. Please try again later." }, { status: 429 });
        }

        const tokenHash = await sha256(token);
        const { data: row, error } = await admin
          .from("password_resets")
          .select("id,user_id,expires_at,used_at")
          .eq("token_hash", tokenHash)
          .maybeSingle();

        if (error || !row || row.used_at || Date.parse(row.expires_at) <= Date.now()) {
          return Response.json({ error: "This reset link is invalid or has expired." }, { status: 400 });
        }

        const { error: updateError } = await admin.auth.admin.updateUserById(row.user_id, {
          password: body.password,
        });
        if (updateError) return Response.json({ error: "Could not update the password. Please try again." }, { status: 500 });

        await admin.from("password_resets").update({ used_at: new Date().toISOString() }).eq("id", row.id);
        try {
          await logActivity(admin, "password_reset_completed", {
            actorId: row.user_id,
            targetType: "auth_user",
            targetId: row.user_id,
            details: { method: "one_time_link" },
          });
        } catch { /* non-blocking */ }

        return Response.json({ ok: true, message: "Password updated. Please sign in." }, { status: 200 });
      }

      // ------------------------------------------------------------------
      // Partner accepts an invitation and chooses their own password.
      // The owner never sees this password or the invite token.
      // ------------------------------------------------------------------
      if (action === "accept_invite") {
        const token = String(body.token || "");
        const fullName = String(body.fullName || "").trim();
        if (!token || fullName.length < 2 || fullName.length > 80 || !validPassword(body.password)) {
          return Response.json({ error: "Enter your name and a password of at least 8 characters." }, { status: 400 });
        }
        if (!(await allowRequest(admin, "invite:ip", clientIp(req), 20, 3600))) {
          return Response.json({ error: "Too many attempts. Please try again later." }, { status: 429 });
        }

        const tokenHash = await sha256(token);
        const { data: invite, error } = await admin
          .from("admin_invites")
          .select("id,email,expires_at,used_at")
          .eq("token_hash", tokenHash)
          .maybeSingle();

        if (error || !invite || invite.used_at || Date.parse(invite.expires_at) <= Date.now()) {
          return Response.json({ error: "This invitation is invalid or has expired." }, { status: 400 });
        }

        const email = normalizeEmail(invite.email);
        const { data: existingId } = await admin.rpc("find_auth_user_by_email", { p_email: email });
        let userId = existingId || null;

        // Never let an invitation change the existing owner's password or role.
        if (userId) {
          const { data: roleRow } = await admin
            .from("admin_roles")
            .select("kind")
            .eq("user_id", userId)
            .maybeSingle();
          if (roleRow?.kind === "owner") {
            return Response.json({ error: "That email is the owner account and cannot be changed here." }, { status: 403 });
          }
          const { data: profileRow } = await admin
            .from("profiles")
            .select("role")
            .eq("id", userId)
            .maybeSingle();
          if (profileRow?.role === "admin" && roleRow?.kind !== "partner") {
            return Response.json({ error: "That email already has admin access." }, { status: 403 });
          }
        }

        if (!userId) {
          const { data: created, error: createError } = await admin.auth.admin.createUser({
            email,
            password: body.password,
            email_confirm: true,
            user_metadata: { full_name: fullName },
          });
          if (createError || !created.user) {
            return Response.json({ error: "Could not create the admin account. Please request a new invitation." }, { status: 500 });
          }
          userId = created.user.id;
        } else {
          const { error: pwError } = await admin.auth.admin.updateUserById(userId, {
            password: body.password,
            ban_duration: "none",
          });
          if (pwError) return Response.json({ error: "Could not set your password. Please request a new invitation." }, { status: 500 });
        }

        // Only a non-owner partner reaches this update. A re-invited partner
        // must be active even if an older account was disabled or removed.
        const { error: profileError } = await admin
          .from("profiles")
          .update({ role: "admin", full_name: fullName, is_active: true })
          .eq("id", userId);
        if (profileError) return Response.json({ error: "Could not finish the admin account. Please request a new invitation." }, { status: 500 });

        const { error: roleError } = await admin
          .from("admin_roles")
          .upsert({ user_id: userId, kind: "partner" }, { onConflict: "user_id", ignoreDuplicates: true });
        if (roleError) return Response.json({ error: "Could not assign the admin role. Please request a new invitation." }, { status: 500 });

        await admin.from("admin_invites").update({ used_at: new Date().toISOString() }).eq("id", invite.id);
        try {
          await logActivity(admin, "admin_invite_accepted", {
            actorId: userId,
            targetType: "auth_user",
            targetId: userId,
            details: { email },
          });
        } catch { /* non-blocking */ }

        return Response.json({ ok: true, message: "Your admin password is set. Please sign in." }, { status: 200 });
      }

      return Response.json({ error: "Unknown auth action." }, { status: 400 });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Request failed";
      if (/SITE_BASE_URL|Email is not configured/i.test(message)) {
        return Response.json({ error: "Email is not configured yet." }, { status: 503 });
      }
      return Response.json({ error: message }, { status: 500 });
    }
  }),
};
