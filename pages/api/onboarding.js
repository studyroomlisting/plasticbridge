// pages/api/onboarding.js
// GET  — fetch onboarding progress for the authenticated user
// PATCH — mark one or more steps as complete
//
// SECURITY:
// - Requires Bearer token
// - user_id always set from JWT — user cannot update another user's progress
// - Steps can only be set to true (never rolled back via this API)

import { supabase, getAdminClient } from '../../lib/supabase'

const VALID_STEPS = ['step_listing', 'step_claimed', 'step_profile', 'step_images', 'step_enquiry']

async function getAuthUser(req) {
  const token = (req.headers.authorization || '').replace('Bearer ', '').trim()
  if (!token) return { user: null, error: 'Not authenticated' }
  const { data: { user }, error } = await supabase.auth.getUser(token)
  if (error || !user) return { user: null, error: 'Invalid or expired session' }
  return { user, error: null }
}

export default async function handler(req, res) {
  const { user, error: authError } = await getAuthUser(req)
  if (authError) return res.status(401).json({ error: authError })

  const db = getAdminClient()

  if (req.method === 'GET') {
    let { data, error } = await db
      .from('onboarding_progress')
      .select('*')
      .eq('user_id', user.id)
      .single()

    if (error && error.code === 'PGRST116') {
      // Create if missing (trigger may not have fired)
      const { data: created, error: createErr } = await db
        .from('onboarding_progress')
        .upsert({ user_id: user.id, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
        .select().single()
      if (createErr) return res.status(500).json({ error: createErr.message })
      return res.status(200).json({ onboarding: created })
    }
    if (error) return res.status(500).json({ error: error.message })

    // Calculate overall completion
    const steps = VALID_STEPS.map(s => data[s])
    const completed = steps.filter(Boolean).length
    const total = steps.length
    const allDone = completed === total

    return res.status(200).json({ onboarding: data, progress: { completed, total, allDone } })
  }

  if (req.method === 'PATCH') {
    const body = req.body || {}
    const updates = { updated_at: new Date().toISOString() }

    // Only allow setting steps to true — never false
    VALID_STEPS.forEach(step => {
      if (body[step] === true) updates[step] = true
    })

    if (Object.keys(updates).length === 1) {
      return res.status(400).json({ error: `No valid steps provided. Valid steps: ${VALID_STEPS.join(', ')}` })
    }

    // Ownership enforced: eq('user_id', user.id)
    const { data, error } = await db
      .from('onboarding_progress')
      .update(updates)
      .eq('user_id', user.id)
      .select()
      .single()

    if (error && error.code === 'PGRST116') {
      // Row doesn't exist — upsert
      const { data: upserted, error: upsertErr } = await db
        .from('onboarding_progress')
        .upsert({ user_id: user.id, ...updates }, { onConflict: 'user_id' })
        .select().single()
      if (upsertErr) return res.status(500).json({ error: upsertErr.message })
      return res.status(200).json({ onboarding: upserted })
    }
    if (error) return res.status(500).json({ error: error.message })

    // If all steps done, mark completed_at
    const allDone = VALID_STEPS.every(s => data[s])
    if (allDone && !data.completed_at) {
      await db.from('onboarding_progress').update({ completed_at: new Date().toISOString() }).eq('user_id', user.id).catch(() => {})
      await db.from('profiles').update({ onboarding_done: true, updated_at: new Date().toISOString() }).eq('id', user.id).catch(() => {})
    }

    return res.status(200).json({ onboarding: data })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
