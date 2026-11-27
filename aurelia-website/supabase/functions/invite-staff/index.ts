// AURELIA — invite a staff member.
//
// Runs server-side only. The caller's Supabase user JWT is verified by the
// platform and by createSupabaseContext; the active admin/owner check happens
// before any Auth admin call. The service/secret key is injected by Supabase
// and is never present in this repository or in browser code.

import { createSupabaseContext } from 'npm:@supabase/server@1'

const STAFF_ROLES = new Set(['admin', 'kitchen'])

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  })
}

function isEmailConfigError(message: string): boolean {
  return /error sending|could not send|failed to send|smtp|mail provider|email is not configured|no email|rate limit/i.test(message)
}

function actorIdFromContext(ctx: any): string | undefined {
  return ctx.userClaims?.id || ctx.jwtClaims?.sub || ctx.user?.id
}

export default {
  async fetch(req: Request): Promise<Response> {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
    if (req.method !== 'POST') return json({ ok: false, message: 'Use POST.' }, 405)

    const { data: ctx, error: authError } = await createSupabaseContext(req, { auth: 'user' })
    if (authError || !ctx) {
      return json({ ok: false, code: 'SIGN_IN_REQUIRED', message: 'Please sign in again.' }, 401)
    }

    const actorId = actorIdFromContext(ctx)
    if (!actorId) {
      return json({ ok: false, code: 'SIGN_IN_REQUIRED', message: 'Please sign in again.' }, 401)
    }

    // Authorization is based on the database profile, never on client data
    // or user_metadata. A disabled admin cannot invite anyone.
    const { data: actor } = await ctx.supabase
      .from('profiles')
      .select('role, is_active')
      .eq('id', actorId)
      .maybeSingle()

    if (!actor || !actor.is_active || !['admin', 'owner'].includes(actor.role)) {
      return json({ ok: false, code: 'NOT_AUTHORIZED', message: 'Only an active admin can invite staff.' }, 403)
    }

    let body: { full_name?: string; email?: string; role?: string }
    try {
      body = await req.json()
    } catch {
      return json({ ok: false, message: 'Invalid request.' }, 400)
    }

    const fullName = String(body.full_name || '').trim().slice(0, 120)
    const email = String(body.email || '').trim().toLowerCase()
    const role = String(body.role || '')

    if (!fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({ ok: false, message: 'Enter a name and a valid email address.' }, 400)
    }
    if (!STAFF_ROLES.has(role)) {
      return json({ ok: false, message: 'Choose admin or kitchen as the role.' }, 400)
    }

    const base = Deno.env.get('SITE_BASE_URL') || req.headers.get('origin') || 'http://localhost:3000'
    let redirectTo: string
    try {
      redirectTo = new URL('/owners-portal/reset-password.html', base).toString()
    } catch {
      return json({ ok: false, message: 'SITE_BASE_URL is not a valid URL.' }, 500)
    }

    // Supabase Auth sends the invitation email; the partner chooses their own
    // password through the link. No password is generated or shared here.
    const { data: invited, error: inviteError } = await ctx.supabaseAdmin.auth.admin.inviteUserByEmail(email, {
      redirectTo,
      data: { full_name: fullName },
    })

    if (inviteError) {
      const message = inviteError.message || 'Invitation could not be sent.'
      if (isEmailConfigError(message)) {
        return json({
          ok: false,
          code: 'EMAIL_NOT_CONFIGURED',
          message: 'Invitation email could not be sent. Configure Email/SMTP in Supabase, or create the user manually: Supabase Dashboard → Authentication → Users → Add user, then open the Staff page and set this person’s role. Ask them to use “Forgot password?” to choose their own password.',
        })
      }
      if (/already exists|registered/i.test(message)) {
        return json({ ok: false, code: 'USER_EXISTS', message: 'An account with this email already exists. Open the Staff page and set its role instead.' })
      }
      return json({ ok: false, message }, 400)
    }

    const userId = invited?.user?.id
    if (!userId) {
      return json({ ok: false, message: 'The invitation was created but the staff record could not be identified. Check Supabase → Authentication → Users.' }, 500)
    }

    // The new account is not trusted for roles: we set the role directly in
    // the database with the server-side client, after the admin check above.
    const { error: profileError } = await ctx.supabaseAdmin
      .from('profiles')
      .upsert({
        id: userId,
        email,
        full_name: fullName,
        role,
        is_active: true,
        must_set_password: true,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'id' })

    if (profileError) {
      return json({
        ok: false,
        message: 'Invitation sent, but the staff role could not be saved: ' + profileError.message,
      }, 500)
    }

    return json({
      ok: true,
      user_id: userId,
      message: 'Invitation sent. ' + email + ' will choose their own password through the email link.',
    })
  },
}
