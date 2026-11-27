// AURELIA — manage staff accounts.
//
// Server-side only. The caller's user JWT is verified by the platform and by
// createSupabaseContext; the active admin/owner check runs before any elevated
// Auth or database operation. No secret key is stored in this repository.

import { createSupabaseContext } from 'npm:@supabase/server@1'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const ASSIGNABLE_ROLES = new Set(['customer', 'admin', 'kitchen'])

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

    // Roles come from the database profile, never from the browser or JWT
    // metadata. A disabled admin cannot manage anyone.
    const { data: actor } = await ctx.supabase
      .from('profiles')
      .select('role, is_active')
      .eq('id', actorId)
      .maybeSingle()

    if (!actor || !actor.is_active || !['admin', 'owner'].includes(actor.role)) {
      return json({ ok: false, code: 'NOT_AUTHORIZED', message: 'Only an active admin can manage staff.' }, 403)
    }

    let body: { action?: string; user_id?: string; role?: string; active?: boolean; confirm?: boolean }
    try {
      body = await req.json()
    } catch {
      return json({ ok: false, message: 'Invalid request.' }, 400)
    }

    const action = String(body.action || '')
    const targetId = String(body.user_id || '')

    if (!UUID.test(targetId)) {
      return json({ ok: false, message: 'Invalid staff account.' }, 400)
    }
    if (targetId === actorId) {
      return json({ ok: false, message: 'You cannot change your own role, status or account.' }, 403)
    }

    const { data: target } = await ctx.supabaseAdmin
      .from('profiles')
      .select('id, email, full_name, role, is_active')
      .eq('id', targetId)
      .maybeSingle()

    if (!target) {
      return json({ ok: false, message: 'That staff account no longer exists.' }, 404)
    }
    if (target.role === 'owner') {
      return json({ ok: false, message: 'The owner account can only be managed in the Supabase SQL Editor.' }, 403)
    }

    const label = target.full_name || target.email || 'This person'

    if (action === 'set_active') {
      if (typeof body.active !== 'boolean') {
        return json({ ok: false, message: 'Choose active or disabled.' }, 400)
      }
      if (target.is_active === body.active) {
        return json({ ok: true, message: label + ' is already ' + (body.active ? 'active.' : 'disabled.') })
      }

      const { error } = await ctx.supabaseAdmin
        .from('profiles')
        .update({ is_active: body.active, updated_at: new Date().toISOString() })
        .eq('id', targetId)

      if (error) return json({ ok: false, message: error.message }, 400)

      return json({
        ok: true,
        message: body.active
          ? label + ' can sign in again.'
          : label + ' is disabled. Access is blocked by RLS immediately and the portal signs them out on their next check.',
      })
    }

    if (action === 'set_role') {
      const role = String(body.role || '')
      if (!ASSIGNABLE_ROLES.has(role)) {
        return json({ ok: false, message: 'Choose customer, admin or kitchen.' }, 400)
      }
      if (target.role === role) {
        return json({ ok: true, message: label + ' already has the ' + role + ' role.' })
      }

      const { error } = await ctx.supabaseAdmin
        .from('profiles')
        .update({ role, updated_at: new Date().toISOString() })
        .eq('id', targetId)

      if (error) return json({ ok: false, message: error.message }, 400)

      return json({
        ok: true,
        message: label + ' is now ' + role + '.' + (role === 'customer'
          ? ' Dashboard access is blocked by RLS immediately.'
          : ''),
      })
    }

    if (action === 'remove') {
      if (body.confirm !== true) {
        return json({ ok: false, message: 'Confirm the removal before continuing.' }, 400)
      }

      // Deleting the Auth user removes auth.sessions and cascades to the
      // profile. Orders keep their history because orders.user_id is ON DELETE
      // SET NULL.
      const { error } = await ctx.supabaseAdmin.auth.admin.deleteUser(targetId)
      if (error) return json({ ok: false, message: error.message }, 400)

      return json({ ok: true, message: label + ' was removed and signed out of all devices.' })
    }

    return json({ ok: false, message: 'Unknown staff action.' }, 400)
  },
}
