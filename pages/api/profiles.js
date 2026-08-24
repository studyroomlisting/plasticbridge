// pages/api/profiles.js
// GET    — fetch own profile (auth required)
// POST   — upsert profile on first sign-in (fallback if DB trigger hasn't fired)
// PATCH  — update profile fields (auth required, server-side validation)
//
// SECURITY:
// - All methods require valid Bearer token
// - user.id from token is used for all DB queries — user cannot access other profiles
// - getAdminClient() bypasses RLS safely since we enforce ownership via user.id from JWT
// - email field is read-only after creation (cannot be changed via this API)

import { supabase, getAdminClient } from '../../lib/supabase'
import { validateEmail } from '../../lib/validate'

// Verify Bearer token and return the authenticated user
async function getAuthUser(req) {
  const token = (req.headers.authorization || '').replace('Bearer ', '').trim()
  if (!token) return { user: null, error: 'Not authenticated — Bearer token required' }
  const { data: { user }, error } = await supabase.auth.getUser(token)
  if (error || !user) return { user: null, error: 'Invalid or expired session. Please sign in again.' }
  return { user, error: null }
}

// Server-side validation for profile fields
function validateProfileFields(body) {
  const errors = []
  if (body.full_name !== undefined) {
    const v = String(body.full_name || '').trim()
    if (v.length > 0 && v.length < 2) errors.push('full_name: must be at least 2 characters')
    if (v.length > 100) errors.push('full_name: must be 100 characters or fewer')
  }
  if (body.phone !== undefined && body.phone) {
    const v = String(body.phone).trim()
    if (v.length > 0 && !/^[\d\s\+\-\(\)]{7,20}$/.test(v)) errors.push('phone: please enter a valid phone number')
  }
  if (body.company_name !== undefined && body.company_name) {
    const v = String(body.company_name).trim()
    if (v.length > 200) errors.push('company_name: must be 200 characters or fewer')
  }
  if (body.avatar_url !== undefined && body.avatar_url) {
    const v = String(body.avatar_url).trim()
    if (v.length > 500) errors.push('avatar_url: must be 500 characters or fewer')
    if (v && !v.startsWith('https://')) errors.push('avatar_url: must be a valid HTTPS URL')
  }
  return errors
}

export default async function handler(req, res) {
  // All methods require authentication
  const { user, error: authError } = await getAuthUser(req)
  if (authError) return res.status(401).json({ error: authError })

  const db = getAdminClient()

  // ── GET ───────────────────────────────────────────────────────
  if (req.method === 'GET') {
    const { data, error } = await db
      .from('profiles')
      .select('id, email, full_name, phone, company_name, avatar_url, onboarding_done, created_at, updated_at')
      .eq('id', user.id) // ownership enforced via JWT user.id
      .single()

    if (error && error.code === 'PGRST116') {
      // Profile doesn't exist yet — trigger may not have fired (e.g. social login race).
      // Try to get name from OAuth provider metadata (Google/GitHub/LinkedIn set this)
      const providerName = user.user_metadata?.full_name
        || user.user_metadata?.name
        || user.user_metadata?.login  // GitHub username
        || null

      const { data: created, error: createErr } = await db.from('profiles').upsert({
        id: user.id,
        email: user.email,
        full_name: providerName,
        avatar_url: user.user_metadata?.avatar_url || user.user_metadata?.picture || null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }, { onConflict: 'id' }).select().single()
      if (createErr) return res.status(500).json({ error: createErr.message })
      // Also ensure onboarding_progress exists
      await db.from('onboarding_progress').upsert({ user_id: user.id, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
      return res.status(200).json({ profile: created, created: true })
    }
    if (error) return res.status(500).json({ error: error.message })
    return res.status(200).json({ profile: data })
  }

  // ── POST (upsert — safe fallback) ────────────────────────────
  if (req.method === 'POST') {
    const { full_name, phone, company_name } = req.body

    const validationErrors = validateProfileFields({ full_name, phone, company_name })
    if (validationErrors.length) return res.status(400).json({ error: 'Validation failed', details: validationErrors })

    const { data, error } = await db.from('profiles').upsert({
      id: user.id,
      email: user.email, // always set from JWT — cannot be spoofed
      full_name: full_name ? String(full_name).trim() : null,
      phone: phone ? String(phone).trim() : null,
      company_name: company_name ? String(company_name).trim() : null,
      updated_at: new Date().toISOString()
    }, { onConflict: 'id' }).select().single()

    if (error) return res.status(500).json({ error: error.message })

    // Also ensure onboarding_progress exists
    await db.from('onboarding_progress').upsert(
      { user_id: user.id, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' }
    ).catch(() => {})

    return res.status(201).json({ profile: data })
  }

  // ── PATCH (update specific fields) ───────────────────────────
  if (req.method === 'PATCH') {
    // Whitelist — email is intentionally excluded (read-only after creation)
    const ALLOWED = ['full_name', 'phone', 'company_name', 'avatar_url', 'website_url', 'linkedin_url', 'youtube_url', 'twitter_url']
    const body = req.body || {}

    // Server-side validation
    const validationErrors = validateProfileFields(body)
    if (validationErrors.length) return res.status(400).json({ error: 'Validation failed', details: validationErrors })

    // Build update object — only include allowed fields that were sent
    const updates = { updated_at: new Date().toISOString() }
    ALLOWED.forEach(k => {
      if (body[k] !== undefined) {
        updates[k] = body[k] === '' ? null : String(body[k]).trim()
      }
    })

    if (Object.keys(updates).length === 1) {
      return res.status(400).json({ error: 'No valid fields provided for update' })
    }

    // Ownership enforced: .eq('id', user.id) — user can only update their own profile
    const { data, error } = await db
      .from('profiles')
      .update(updates)
      .eq('id', user.id)
      .select('id, email, full_name, phone, company_name, avatar_url, onboarding_done, created_at, updated_at')
      .single()

    if (error && error.code === 'PGRST116') return res.status(404).json({ error: 'Profile not found' })
    if (error) return res.status(500).json({ error: error.message })

    // Mark step_profile complete in onboarding if full_name is set
    if (data.full_name) {
      await db.from('onboarding_progress')
        .update({ step_profile: true, updated_at: new Date().toISOString() })
        .eq('user_id', user.id)
        .catch(() => {})
    }

    return res.status(200).json({ profile: data })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
