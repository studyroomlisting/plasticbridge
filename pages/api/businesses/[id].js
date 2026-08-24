// pages/api/businesses/[id].js
// GET   — public profile by UUID or slug (approved only)
// PATCH — owner update (auth required, ownership verified, uses admin client)
import { supabase, getAdminClient } from '../../../lib/supabase'
import { validateBusinessSocialFields } from '../../../lib/validate'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SLUG_RE = /^[a-z0-9-]{1,100}$/

export default async function handler(req, res) {
  const { id } = req.query

  // Basic param validation — prevent very long or malicious IDs hitting the DB
  if (!id || String(id).length > 150) return res.status(400).json({ error:'Invalid business identifier' })

  if (req.method === 'GET') {
    const db = getAdminClient()
    const isUUID = UUID_RE.test(id)
    const isSlug = !isUUID && SLUG_RE.test(id)

    if (!isUUID && !isSlug) return res.status(404).json({ error:'Business not found' })

    const { data: business, error } = await (
      isUUID
        ? db.from('businesses').select('*').eq('id', id)
        : db.from('businesses').select('*').eq('slug', id)
    ).single()

    if (error || !business) return res.status(404).json({ error:'Business not found' })

    // SECURITY: only approved listings are publicly visible
    // pending_review, rejected, suspended, archived all return 404
    if (business.status !== 'approved') return res.status(404).json({ error:'Business not found' })

    // Parallel queries — approved reviews, similar businesses, search match count
    const [rr, sr, sm] = await Promise.all([
      db.from('reviews')
        .select('id,reviewer_name,reviewer_company,rating,body,tags,created_at')
        .eq('business_id', business.id)
        .eq('status', 'approved')
        .order('created_at', { ascending:false })
        .limit(20),
      db.from('businesses')
        .select('id,name,slug,category,location,rating,review_count,tags')
        .eq('category', business.category)
        .neq('id', business.id)
        .eq('status', 'approved')
        .order('rating', { ascending:false })
        .limit(4),
      db.from('search_logs')
        .select('id', { count:'exact', head:true })
        .contains('result_ids', [business.id])
        .gte('created_at', new Date(Date.now() - 30*24*60*60*1000).toISOString())
    ])

    return res.status(200).json({
      business,
      reviews:       rr.data || [],
      similar:       sr.data || [],
      searchMatches: sm.count || 0
    })
  }

  if (req.method === 'PATCH') {
    // Step 1: verify Bearer token
    const token = (req.headers.authorization || '').replace('Bearer ', '').trim()
    if (!token) return res.status(401).json({ error:'Not authenticated' })

    const { data:{ user }, error: authErr } = await supabase.auth.getUser(token)
    if (authErr || !user) return res.status(401).json({ error:'Invalid or expired session' })

    if (!UUID_RE.test(id)) return res.status(400).json({ error:'Invalid business ID format' })

    // Step 2: fetch business and verify ownership
    const db = getAdminClient()
    const { data: existing, error: fetchErr } = await db
      .from('businesses')
      .select('id,claimed_by,status')
      .eq('id', id)
      .single()

    if (fetchErr || !existing) return res.status(404).json({ error:'Business not found' })
    if (!existing.claimed_by) return res.status(403).json({ error:'This listing has not been claimed yet' })
    if (existing.claimed_by !== user.id) return res.status(403).json({ error:'You are not authorised to edit this listing' })

    // Step 3: whitelist — status/featured/verified/claimed never allowed
    const ALLOWED = ['description','phone','website','tags','location','employees','founded','capacity','certifications','youtube_url','linkedin_url','twitter_url','instagram_url','facebook_url']
    const updates = { updated_at: new Date().toISOString() }
    ALLOWED.forEach(k => { if (req.body[k] !== undefined) updates[k] = req.body[k] })

    if (Object.keys(updates).length === 1) {
      return res.status(400).json({ error:'No valid fields provided for update' })
    }

    // Validate social URLs if provided
    const sv = validateBusinessSocialFields({
      website:       updates.website,
      youtube_url:   updates.youtube_url,
      linkedin_url:  updates.linkedin_url,
      twitter_url:   updates.twitter_url,
      instagram_url: updates.instagram_url,
      facebook_url:  updates.facebook_url,
    })
    if (!sv.valid) return res.status(400).json({ error:'Validation failed', details:sv.errors })

    // Step 4: update using admin client (ownership already verified)
    const { data, error } = await db
      .from('businesses')
      .update(updates)
      .eq('id', id)
      .select('id,name,slug,category,location,description,phone,website,tags,status,updated_at')
      .single()

    if (error) return res.status(500).json({ error: error.message })
    return res.status(200).json({ business: data })
  }

  return res.status(405).json({ error:'Method not allowed' })
}
