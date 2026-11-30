import { withSupabase } from "npm:@supabase/server@1";

// Inlined helpers so this file can be pasted into the Supabase Dashboard editor.
// CORS and preflight are handled by withSupabase.
function normalizeEmail(value: unknown): string { return String(value ?? "").trim().toLowerCase(); }
function validEmail(value: string): boolean { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254; }
function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || "unknown";
}
async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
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

export default {
  fetch: withSupabase({ auth: "publishable" }, async (req: Request, ctx: any) => {
    let body: any = {};
    try { body = await req.json(); } catch { body = {}; }

    // Honeypot and too-fast submissions are silently accepted, never stored.
    const honeypot = String(body.website || "").trim();
    const elapsedSeconds = Number(body.elapsedSeconds || 0);
    if (honeypot || !Number.isFinite(elapsedSeconds) || elapsedSeconds < 2) {
      return Response.json({ ok: true }, { status: 200 });
    }

    const name = String(body.name || "").trim();
    const email = normalizeEmail(body.email);
    const phone = String(body.phone || "").replace(/\D/g, "");
    const rating = Number(body.rating);
    const comment = String(body.comment || "").trim();

    if (
      name.length < 2 || name.length > 80 ||
      (email && !validEmail(email)) ||
      (phone && (phone.length < 10 || phone.length > 15)) ||
      !Number.isInteger(rating) || rating < 1 || rating > 5 ||
      comment.length < 10 || comment.length > 2000
    ) {
      return Response.json({ error: "Please check the form and try again." }, { status: 400 });
    }

    const ip = clientIp(req);
    const admin = ctx.supabaseAdmin;
    const allowed = await allowRequest(admin, "feedback:ip", ip, 5, 1800)
      && (!email || await allowRequest(admin, "feedback:email", sha256(email), 3, 3600));
    if (!allowed) return Response.json({ ok: true }, { status: 200 });

    const { error } = await ctx.supabaseAdmin.from("customer_feedback").insert({
      name,
      email: email || null,
      phone: phone || null,
      rating,
      comment,
    });
    if (error) return Response.json({ error: "Could not save your feedback. Please try again." }, { status: 500 });

    return Response.json({ ok: true }, { status: 200 });
  }),
};
