// pages/api/shortlists.js
// GET    — fetch shortlisted businesses for an anonymous session
// POST   — add a business to the shortlist (upsert — prevents duplicates)
// DELETE — remove a business from the shortlist
//
// SECURITY:
// - sessionId validated: alphanumeric+hyphen, 1-128 chars
// - businessId validated as UUID on POST/DELETE
// - No auth required — anonymous sessions only
// - RLS on saved_listings uses service role (anon key has no access — use admin client)

import { getAdminClient } from '../../lib/supabase'
import { validateUUID } from '../../lib/validate'

const SESSION_RE = /^[a-zA-Z0-9_\-]{1,128}$/

function validateSessionId(sid) {
  return sid && SESSION_RE.test(String(sid))
}

export default async function handler(req, res) {
  const sessionId = req.headers['x-session-id']

  if (!sessionId) return res.status(400).json({ error:'x-session-id header is required' })
  if (!validateSessionId(sessionId)) {
    return res.status(400).json({ error:'Invalid session ID format' })
  }

  const db = getAdminClient()

  // ── GET ─────────────────────────────────────────────────────
  if (req.method === 'GET') {
    const { data, error } = await db
      .from('saved_listings')
      .select('business_id,created_at,businesses(id,name,slug,category,location,rating,review_count,tags,featured,verified,description)')
      .eq('session_id', sessionId)
      .order('created_at', { ascending:false })
      .limit(50) // cap shortlist size per session

    if (error) return res.status(500).json({ error: error.message })
    return res.status(200).json({ shortlist: data || [] })
  }

  // ── POST — add to shortlist ──────────────────────────────────
  if (req.method === 'POST') {
    const { businessId } = req.body || {}
    if (!businessId) return res.status(400).json({ error:'businessId is required' })
    if (!validateUUID(businessId)) return res.status(400).json({ error:'businessId must be a valid UUID' })

    // Verify business is approved before saving
    const { data: business } = await db
      .from('businesses')
      .select('id,status')
      .eq('id', businessId)
      .single()

    if (!business) return res.status(404).json({ error:'Business not found' })
    if (business.status !== 'approved') return res.status(400).json({ error:'Only approved businesses can be shortlisted' })

    // Upsert — silently prevents duplicates via UNIQUE constraint
    const { data, error } = await db
      .from('saved_listings')
      .upsert(
        { session_id:sessionId, business_id:businessId },
        { onConflict:'session_id,business_id', ignoreDuplicates:true }
      )
      .select()
      .single()

    if (error) return res.status(500).json({ error: error.message })
    return res.status(201).json({ item: data, message:'Business added to shortlist.' })
  }

  // ── DELETE — remove from shortlist ──────────────────────────
  if (req.method === 'DELETE') {
    const { businessId } = req.body || {}
    if (!businessId) return res.status(400).json({ error:'businessId is required' })
    if (!validateUUID(businessId)) return res.status(400).json({ error:'businessId must be a valid UUID' })

    const { error } = await db
      .from('saved_listings')
      .delete()
      .eq('session_id', sessionId)
      .eq('business_id', businessId)

    if (error) return res.status(500).json({ error: error.message })
    return res.status(200).json({ removed:true })
  }

  return res.status(405).json({ error:'Method not allowed' })
}
