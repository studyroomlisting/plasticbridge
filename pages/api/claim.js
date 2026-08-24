// pages/api/claim.js
// POST — submit a business ownership claim request
//
// SECURITY:
// - Uses getAdminClient() for all DB operations (anon client has no INSERT on listing_claims)
// - Validates businessId UUID, requesterName, requesterEmail
// - Prevents duplicate claims: 409 if pending claim already exists
// - Prevents claiming already-claimed businesses: 409
// - Rate limiting: 3 claim requests per IP per hour
// - Audit log written on every claim submission

import { supabase, getAdminClient } from '../../lib/supabase'
import { validateClaimForm, validateUUID } from '../../lib/validate'
import { claimSubmittedEmail } from '../../lib/emails'
import { sendTransactionalEmail } from '../../lib/auth'

// Rate limiting: 3 claim requests per IP per hour
const claimRateMap = new Map()
function checkClaimRate(ip) {
  const now = Date.now()
  const entry = claimRateMap.get(ip) || { count:0, start:now }
  if (now - entry.start > 3600000) { claimRateMap.set(ip, { count:1, start:now }); return true }
  if (entry.count >= 3) return false
  claimRateMap.set(ip, { ...entry, count: entry.count+1 }); return true
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error:'Method not allowed' })

  // Rate limiting
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || 'unknown'
  if (!checkClaimRate(ip)) return res.status(429).json({ error:'Too many claim requests. Please wait before trying again.' })

  const { businessId, requesterName, requesterEmail, requesterRole } = req.body || {}

  // Validate
  const v = validateClaimForm({ businessId, requesterName, requesterEmail })
  if (!v.valid) return res.status(400).json({ error:'Validation failed', details:v.errors })

  // Optional field validation
  if (requesterRole && String(requesterRole).trim().length > 100) {
    return res.status(400).json({ error:'Role must be 100 characters or fewer' })
  }

  const db = getAdminClient() // must use admin client — anon has no INSERT on listing_claims

  // Check business exists and is not already claimed
  const { data: business, error: bizErr } = await db
    .from('businesses')
    .select('id,name,email,claimed,status')
    .eq('id', businessId)
    .single()

  if (bizErr || !business) return res.status(404).json({ error:'Business not found' })
  if (business.claimed) return res.status(409).json({ error:'This listing has already been claimed.' })
  if (!['pending_review','approved'].includes(business.status)) {
    return res.status(400).json({ error:'Claims can only be submitted for active or pending listings.' })
  }

  // Prevent duplicate pending claim for same business
  const { data: existingClaim } = await db
    .from('listing_claims')
    .select('id,requester_email')
    .eq('business_id', businessId)
    .eq('status', 'pending')
    .maybeSingle()

  if (existingClaim) {
    // If same requester, give specific message
    if (existingClaim.requester_email === String(requesterEmail).trim().toLowerCase()) {
      return res.status(409).json({ error:'You have already submitted a claim request for this listing. We\'ll review it within 24 hours.' })
    }
    return res.status(409).json({ error:'A claim request for this listing is already pending review.' })
  }

  // Insert claim
  const { data: claim, error: insertErr } = await db
    .from('listing_claims')
    .insert({
      business_id:    businessId,
      requester_name: String(requesterName).trim().slice(0, 100),
      requester_email: String(requesterEmail).trim().toLowerCase(),
      requester_role: requesterRole ? String(requesterRole).trim().slice(0, 100) : null,
      status: 'pending'
    })
    .select()
    .single()

  if (insertErr) return res.status(500).json({ error: insertErr.message })

  // Audit log
  await db.from('audit_logs').insert({
    action: 'claim.submitted',
    target_type: 'claim',
    target_id: claim.id,
    actor_email: claim.requester_email,
    details: { businessId, businessName: business.name, requesterEmail: claim.requester_email }
  }).catch(() => {})

  // Notify admin (create notification for any admin users)
  await db.from('notifications').insert({
    user_id: null, // admin-wide notification — handled differently in production
    type: 'claim.new',
    title: 'New claim request',
    body: `${claim.requester_name} has claimed "${business.name}"`,
    link: '/admin/claims'
  }).catch(() => {})

  return res.status(201).json({
    claim,
    message: 'Claim request submitted successfully.'
  })

  // Send confirmation email to claimant (non-blocking — fire after response)
  sendTransactionalEmail({
    to: claim.requester_email,
    subject: `Your claim for ${business.name} is being reviewed — PlasticBridge`,
    html: claimSubmittedEmail(business, claim.requester_name)
  }).catch(() => {})
}
