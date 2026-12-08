import { withSupabase } from "npm:@supabase/server@1";

// Inlined helpers so this file can be pasted into the Supabase Dashboard editor.
// CORS and preflight are handled by withSupabase.
function normalizeEmail(value: unknown): string { return String(value ?? "").trim().toLowerCase(); }
function validEmail(value: string): boolean { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254; }
function validPassword(value: unknown): boolean { return typeof value === "string" && value.length >= 8 && value.length <= 128; }
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const BAN_DURATION = "876000h";
const PARTNER_ACTIONS: Record<string, string> = {
  disable_partner: "disable",
  enable_partner: "enable",
  remove_partner: "remove",
};
function karachiNow(): string {
  return new Intl.DateTimeFormat("en-PK", {
    timeZone: "Asia/Karachi",
    hour12: true,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date());
}
function friendlyDbError(message: unknown): string {
  const text = String(message || "").trim();
  if (/at most 3|at most 3 admins|at most 3 owners|enforce_owner_limit/i.test(text)) {
    return "All three admin places are already used or invited. Remove or demote an existing admin first.";
  }
  if (/duplicate key|unique constraint/i.test(text)) return "That email or account already exists.";
  if (/Only an admin can change roles/i.test(text)) return "The database role policy blocked this change. Ask the owner to retry.";
  return text || "Request failed.";
}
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
  if (!userId || !UUID_RE.test(userId)) return false;
  const { data, error } = await admin
    .from("profiles")
    .select("role,is_active")
    .eq("id", userId)
    .maybeSingle();
  // A disabled partner is not an admin, even if they still hold a JWT.
  return !error && data?.role === "admin" && data?.is_active !== false;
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
    // withSupabase exposes the verified JWT subject as jwtClaims.sub.
    const actorId = String(ctx.jwtClaims?.sub || "");

    try {
      const isAdmin = await userIsAdmin(admin, actorId);
      if (!isAdmin) {
        return Response.json({ error: "Only admin accounts can use this service." }, { status: 403 });
      }

      // ----------------------------------------------------------------
      // Owner-only admin list, partner invitations/direct creation, and
      // partner disable / enable / remove.
      // ----------------------------------------------------------------
      const partnerOp = PARTNER_ACTIONS[action] || null;
      if (action === "list_admins" || action === "invite" || action === "add_partner" || partnerOp) {
        const { data: role, error: roleError } = await ctx.supabase
          .from("admin_roles")
          .select("kind")
          .eq("user_id", actorId)
          .maybeSingle();
        if (roleError || role?.kind !== "owner") {
          return Response.json({ error: "Only the owner can manage admin accounts." }, { status: 403 });
        }

        if (action === "list_admins") {
          const { data, error } = await admin.rpc("list_admin_accounts");
          if (error) return Response.json({ error: "Could not load admin accounts." }, { status: 500 });
          const rows: any[] = data || [];
          // Only partner ids are looked up; the owner row is never touched here.
          const partnerIds = rows.filter(r => r && r.kind !== "owner").map(r => r.user_id);
          const states = partnerIds.length
            ? (await admin.from("profiles").select("id,is_active").in("id", partnerIds)).data || []
            : [];
          const activeById = new Map<string, boolean>(
            states.map((s: any) => [String(s.id), s.is_active !== false])
          );
          const admins = rows.map(r => ({
            ...r,
            is_active: r.kind === "owner" ? true : activeById.get(String(r.user_id)) !== false,
          }));
          return Response.json({ admins }, { status: 200 });
        }

        if (partnerOp) {
          const targetId = String(body.userId || body.targetId || "").trim();
          if (!UUID_RE.test(targetId)) {
            return Response.json({ error: "Choose a partner account from the list." }, { status: 400 });
          }
          if (targetId === actorId) {
            return Response.json({ error: "You cannot manage your own owner account here." }, { status: 403 });
          }
          if (!(await allowRequest(admin, `admin_${partnerOp}_partner`, actorId, 20, 3600))) {
            return Response.json({ error: "Too many account changes. Please try again later." }, { status: 429 });
          }

          // Read-only database validation happens BEFORE any Auth ban/unban,
          // so even a direct malicious call can never ban or target the owner.
          const { data: target, error: validateError } = await admin.rpc("validate_partner_target", {
            p_target: targetId,
            p_actor: actorId,
          });
          if (validateError || !target) {
            return Response.json({
              error: friendlyDbError(validateError?.message || "That account cannot be managed here."),
            }, { status: 403 });
          }

          // Ban blocks new logins. enable lifts the ban so the partner can sign in again.
          const nextBan = partnerOp === "enable" ? "none" : BAN_DURATION;
          const { error: banError } = await admin.auth.admin.updateUserById(targetId, {
            ban_duration: nextBan,
          });
          if (banError) {
            return Response.json({ error: "Could not update login access. No account was changed." }, { status: 500 });
          }

          const { data: result, error: lifecycleError } = await admin.rpc("manage_partner_lifecycle", {
            p_action: partnerOp,
            p_target: targetId,
            p_actor: actorId,
          });
          if (lifecycleError || !result) {
            // Compensate the Auth change so the account is not left half-updated.
            await admin.auth.admin.updateUserById(targetId, {
              ban_duration: partnerOp === "enable" ? BAN_DURATION : "none",
            });
            return Response.json({
              error: friendlyDbError(lifecycleError?.message || "The partner account was not changed."),
            }, { status: 500 });
          }

          const email = String(target.email || "");
          const actionName = partnerOp === "disable"
            ? "partner_disabled"
            : partnerOp === "enable" ? "partner_enabled" : "partner_removed";
          try {
            await logActivity(admin, actionName, {
              actorId,
              targetType: "auth_user",
              targetId: targetId,
              oldValue: { is_active: target.is_active, role: "admin" },
              newValue: { is_active: result.is_active, role: result.role },
              details: {
                email,
                when_karachi: karachiNow(),
                sessions_revoked: true,
              },
            });
          } catch { /* non-blocking: the account change already succeeded */ }

          return Response.json({
            ok: true,
            email,
            is_active: result.is_active,
            message: partnerOp === "disable"
              ? `${email} is disabled. Their sessions were ended and they cannot sign in.`
              : partnerOp === "enable"
                ? `${email} is enabled again and can sign in.`
                : `${email} was removed as a partner. Their login access is gone; past activity is kept.`,
          }, { status: 200 });
        }

        const email = normalizeEmail(body.email);
        if (!validEmail(email)) return Response.json({ error: "Enter a valid email address." }, { status: 400 });

        // The existing owner account is never invited or modified here.
        const { data: existingId } = await admin.rpc("find_auth_user_by_email", { p_email: email });
        if (existingId) {
          const { data: targetRole } = await admin
            .from("admin_roles")
            .select("kind")
            .eq("user_id", existingId)
            .maybeSingle();
          if (targetRole?.kind === "owner") {
            return Response.json({ error: "The owner account cannot be managed here." }, { status: 403 });
          }
        }

        if (action === "add_partner") {
          const fullName = String(body.fullName || "").trim();
          const password = body.password;
          if (fullName.length < 2 || fullName.length > 80) {
            return Response.json({ error: "Enter a name of at least 2 characters." }, { status: 400 });
          }
          if (!validPassword(password)) {
            return Response.json({ error: "Use a temporary password of at least 8 characters." }, { status: 400 });
          }
          if (email === normalizeEmail(OWNER_EMAIL)) {
            return Response.json({ error: "The owner account cannot be managed here." }, { status: 403 });
          }
          if (!(await allowRequest(admin, "admin_add_partner", actorId, 10, 3600))) {
            return Response.json({ error: "Too many partner accounts. Please try again later." }, { status: 429 });
          }

          // Check the three-place limit before any write, including a promotion
          // of an existing customer account.
          const [{ count: activeCount, error: activeError }, { count: pendingCount, error: pendingError }] = await Promise.all([
            admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "admin"),
            admin.from("admin_invites").select("id", { count: "exact", head: true })
              .is("used_at", null).gt("expires_at", new Date().toISOString()),
          ]);
          if (activeError || pendingError) {
            return Response.json({ error: "Could not verify the admin places right now." }, { status: 500 });
          }
          if ((Number(activeCount) || 0) + (Number(pendingCount) || 0) >= 3) {
            return Response.json({ error: "All three admin places are already used or invited. Remove or demote an existing admin first." }, { status: 409 });
          }

          let userId = existingId || "";
          let previousRole: string | null = null;
          let previousActive: boolean | null = null;
          let createdNewUser = false;

          if (existingId) {
            // A partner may already have a customer account on the public site.
            // Promote it instead of forcing them through the email invite flow.
            const { data: targetProfile } = await admin
              .from("profiles")
              .select("role,is_active")
              .eq("id", existingId)
              .maybeSingle();
            previousRole = targetProfile?.role ?? null;
            previousActive = targetProfile?.is_active ?? null;
            if (previousRole === "admin") {
              return Response.json({ error: "That email already has admin access." }, { status: 409 });
            }
            const { error: passwordError } = await admin.auth.admin.updateUserById(existingId, {
              password,
              email_confirm: true,
              user_metadata: { full_name: fullName },
            });
            if (passwordError) {
              return Response.json({ error: friendlyDbError(passwordError.message) }, { status: 500 });
            }
          } else {
            const { data: created, error: createError } = await admin.auth.admin.createUser({
              email,
              password,
              email_confirm: true,
              user_metadata: { full_name: fullName },
            });
            if (createError || !created?.user) {
              return Response.json({ error: friendlyDbError(createError?.message) === "Request failed."
                ? "Could not create the partner account." : friendlyDbError(createError?.message) }, { status: 500 });
            }
            userId = created.user.id;
            createdNewUser = true;
          }

          const rollback = async () => {
            if (!createdNewUser) return;
            try { await admin.auth.admin.deleteUser(userId); } catch { /* non-blocking */ }
          };
          const restoreRole = async () => {
            if (createdNewUser) return;
            try {
              await admin.from("profiles").update({
                role: previousRole ?? "customer",
                is_active: previousActive,
              }).eq("id", userId);
              await admin.from("admin_roles").delete().eq("user_id", userId).eq("kind", "partner");
            } catch { /* non-blocking */ }
          };

          // A re-added partner must start active even if their old profile was
          // disabled or removed before. The owner account never reaches here.
          const { error: profileError } = await admin
            .from("profiles")
            .upsert({ id: userId, full_name: fullName, role: "admin", is_active: true }, { onConflict: "id" });
          if (profileError) {
            await rollback();
            await restoreRole();
            return Response.json({ error: friendlyDbError(profileError.message) }, { status: 500 });
          }

          const { error: roleError } = await admin
            .from("admin_roles")
            .upsert({ user_id: userId, kind: "partner" }, { onConflict: "user_id", ignoreDuplicates: true });
          if (roleError) {
            await rollback();
            await restoreRole();
            return Response.json({ error: friendlyDbError(roleError.message) }, { status: 500 });
          }

          // A removed partner keeps a long ban until they are explicitly added
          // again. This happens only for a non-owner target chosen here.
          if (existingId) {
            const { error: unbanError } = await admin.auth.admin.updateUserById(existingId, {
              ban_duration: "none",
            });
            if (unbanError) {
              await restoreRole();
              return Response.json({ error: "Could not enable login access for this partner." }, { status: 500 });
            }
          }

          try {
            await logActivity(admin, createdNewUser ? "admin_partner_created" : "admin_partner_promoted", {
              actorId,
              targetType: "auth_user",
              targetId: userId,
              details: { email, method: "temporary_password", existing_account: !createdNewUser },
            });
          } catch { /* non-blocking */ }

          return Response.json({
            ok: true,
            message: createdNewUser
              ? "Partner account created. Share the temporary password securely; it is not shown again."
              : "Existing account promoted to partner with the new password. Share it securely; it is not shown again.",
          }, { status: 200 });
        }

        if (!(await allowRequest(admin, "admin_invite", actorId, 10, 3600))) {
          return Response.json({ error: "Too many invitations. Please try again later." }, { status: 429 });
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
          return Response.json({ error: "All three admin places are already used or invited." }, { status: 409 });
        }

        let html: string;
        try {
          html = inviteEmail(token, email);
        } catch {
          await admin.from("admin_invites").delete().eq("token_hash", tokenHash);
          return Response.json({ error: "Email is not configured. Set SITE_BASE_URL in Supabase Edge Function secrets, or use Add partner instead." }, { status: 503 });
        }
        try {
          await sendEmail(email, "AURELIA admin invitation", html);
        } catch (error) {
          await admin.from("admin_invites").delete().eq("token_hash", tokenHash);
          const detail = String(error instanceof Error ? error.message : "");
          return Response.json({ error: /not configured/i.test(detail)
            ? "Email is not configured. Add RESEND_API_KEY, EMAIL_FROM and SITE_BASE_URL to Supabase Edge Function secrets, or use Add partner instead."
            : "The invitation email was rejected by the email provider. Check the Resend key and sender domain, or use Add partner instead." }, { status: 503 });
        }

        try {
          await logActivity(admin, "admin_invite_sent", {
            actorId,
            targetType: "email",
            targetId: email,
            details: { role: "partner" },
          });
        } catch { /* non-blocking */ }

        return Response.json({ ok: true, message: "Invitation sent. It expires in 30 minutes." }, { status: 200 });
      }

      // ----------------------------------------------------------------
      // Each admin can change only their own password.
      //
      // ctx.supabase is a stateless request client: it has the caller's JWT
      // in a header but no stored session, so auth.updateUser() would throw
      // AuthSessionMissingError before checking the current password. Sign in
      // again with the signed-in email + entered password to create a real
      // session, prove the password belongs to this account, then update it.
      // ----------------------------------------------------------------
      if (action === "change_password") {
        const currentPassword = body.currentPassword;
        const newPassword = body.newPassword;
        if (typeof currentPassword !== "string" || !currentPassword || !validPassword(newPassword)) {
          return Response.json({ error: "Enter your current password and a new password of at least 8 characters." }, { status: 400 });
        }
        if (!(await allowRequest(admin, "admin_change_password", actorId, 10, 3600))) {
          return Response.json({ error: "Too many attempts. Please wait a few minutes and try again." }, { status: 429 });
        }

        let email = normalizeEmail(ctx.userClaims?.email || "");
        if (!email) {
          const { data: authUser, error: userError } = await admin.auth.admin.getUserById(actorId);
          if (userError || !authUser?.user?.email) {
            return Response.json({ error: "Could not read the signed-in account. Please sign out and sign in again." }, { status: 400 });
          }
          email = normalizeEmail(authUser.user.email);
        }

        // Re-authenticate the same account. This creates an in-memory session
        // on ctx.supabase, so updateUser() below has a real access token.
        const { data: reauth, error: reauthError } = await ctx.supabase.auth.signInWithPassword({
          email,
          password: currentPassword,
        });
        if (reauthError) {
          const code = String(reauthError.code || "");
          const detail = String(reauthError.message || "");
          if (code === "invalid_credentials" || /invalid login credentials/i.test(detail)) {
            return Response.json({ error: "Your current password is incorrect." }, { status: 400 });
          }
          if (code === "email_not_confirmed") {
            return Response.json({ error: "Your email address is not confirmed. Confirm it before changing your password." }, { status: 400 });
          }
          if (code === "mfa_required" || code === "insufficient_aal") {
            return Response.json({ error: "Two-factor authentication is required. Sign in to the portal again and retry." }, { status: 400 });
          }
          if (code === "over_request_rate_limit" || reauthError.status === 429) {
            return Response.json({ error: "Too many attempts. Please wait a few minutes and try again." }, { status: 429 });
          }
          return Response.json({ error: detail || "Could not verify your current password." }, { status: 400 });
        }
        if (!reauth.session || !reauth.user) {
          return Response.json({ error: "Could not create a verified session. Sign in to the portal again and retry." }, { status: 400 });
        }
        if (reauth.user.id !== actorId) {
          return Response.json({ error: "The password did not match the signed-in account. Please sign out and sign in again." }, { status: 403 });
        }

        const { error: updateError } = await ctx.supabase.auth.updateUser({
          password: newPassword,
          // Cover projects that enable REQUIRE_CURRENT_PASSWORD. The password
          // was already verified by signInWithPassword above.
          current_password: currentPassword,
        });
        if (updateError) {
          const code = String(updateError.code || "");
          const detail = String(updateError.message || "");
          if (code === "current_password_mismatch") {
            return Response.json({ error: "Your current password is incorrect." }, { status: 400 });
          }
          if (code === "current_password_required") {
            return Response.json({ error: "Enter your current password again, then retry." }, { status: 400 });
          }
          if (code === "weak_password") {
            return Response.json({ error: detail || "Choose a stronger password." }, { status: 400 });
          }
          if (code === "same_password") {
            return Response.json({ error: "The new password must be different from your current password." }, { status: 400 });
          }
          if (code === "reauthentication_needed") {
            return Response.json({ error: "Please sign in to the portal again, then change your password." }, { status: 400 });
          }
          if (code === "session_not_found" || code === "session_expired" || code === "refresh_token_not_found") {
            return Response.json({ error: "Your session expired. Please sign in again." }, { status: 401 });
          }
          return Response.json({ error: detail || "Could not update the password." }, { status: 400 });
        }

        try {
          await logActivity(admin, "password_changed", {
            actorId,
            targetType: "auth_user",
            targetId: actorId,
            details: { method: "owner_portal" },
          });
        } catch { /* non-blocking */ }

        return Response.json({ ok: true, message: "Password changed. Use your new password next time you sign in." }, { status: 200 });
      }

      // ----------------------------------------------------------------
      // Owner-only feedback moderation. Partners can read feedback in the
      // portal, but only the owner may hide, show, or permanently delete it.
      // ----------------------------------------------------------------
      if (action === "feedback_hide" || action === "feedback_show" || action === "feedback_delete") {
        const { data: actorRole, error: actorRoleError } = await admin
          .from("admin_roles")
          .select("kind")
          .eq("user_id", actorId)
          .maybeSingle();
        if (actorRoleError || actorRole?.kind !== "owner") {
          return Response.json({ error: "Only the owner can moderate feedback." }, { status: 403 });
        }

        const id = String(body.id || "").trim();
        if (!id) {
          return Response.json({ error: "Feedback id is required." }, { status: 400 });
        }

        if (action === "feedback_delete") {
          const { data: deleted, error } = await admin
            .from("customer_feedback")
            .delete()
            .eq("id", id)
            .select("id")
            .maybeSingle();
          if (error) return Response.json({ error: "Could not delete feedback." }, { status: 500 });
          if (!deleted) return Response.json({ error: "Feedback not found." }, { status: 404 });

          try {
            await logActivity(admin, "feedback deleted", {
              actorId,
              targetType: "customer_feedback",
              targetId: id,
              details: {},
            });
          } catch { /* non-blocking */ }

          return Response.json({ ok: true }, { status: 200 });
        }

        const visible = action === "feedback_show";
        const { data: updated, error } = await admin
          .from("customer_feedback")
          .update({ visible })
          .eq("id", id)
          .select("id, visible")
          .maybeSingle();
        if (error) return Response.json({ error: "Could not update feedback." }, { status: 500 });
        if (!updated) return Response.json({ error: "Feedback not found." }, { status: 404 });

        try {
          await logActivity(admin, visible ? "feedback shown" : "feedback hidden", {
            actorId,
            targetType: "customer_feedback",
            targetId: id,
            details: { visible },
          });
        } catch { /* non-blocking */ }

        return Response.json({ ok: true, visible: Boolean(updated.visible) }, { status: 200 });
      }

      return Response.json({ error: "Unknown admin action." }, { status: 400 });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Request failed";
      if (/SITE_BASE_URL|Email is not configured/i.test(message)) {
        return Response.json({ error: "Email is not configured yet." }, { status: 503 });
      }
      return Response.json({ error: message }, { status: 500 });
    }
  }),
};
