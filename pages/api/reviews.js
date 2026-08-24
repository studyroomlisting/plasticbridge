// pages/api/reviews.js
// POST   — submit a review (public, rate-limited, goes to pending moderation)
// GET    — fetch approved reviews for a business (public)
// PATCH  — moderate a review (admin key required)
//
// SECURITY:
// - POST rate limited: 3 reviews per IP per hour
// - POST validates all fields server-side with max lengths
// - PATCH requires x-admin-key header (not body)
// - PATCH validates reviewId as UUID
// - GET only returns status='approved' reviews

import { supabase, getAdminClient } from '../../lib/supabase'
import { validateUUID, validateRequired } from '../../lib/validate'
import { reviewApprovedEmail, reviewRejectedEmail } from '../../lib/emails'
import { sendTransactionalEmail } from '../../lib/auth'

// Rate limiting: 3 reviews per IP per hour
const reviewRateMap = new Map()
function checkReviewRate(ip) {
  const now = Date.now()
  const entry = reviewRateMap.get(ip) || { count:0, start:now }
  if (now - entry.start > 3600000) { reviewRateMap.set(ip, { count:1, start:now }); return true }
  if (entry.count >= 3) return false
  reviewRateMap.set(ip, { ...entry, count: entry.count+1 }); return true
}

const VALID_MODERATION_STATUSES = ['approved','rejected','flagged']

export default async function handler(req, res) {

  // ── POST — submit review ──────────────────────────────────────
  if (req.method === 'POST') {
    const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || 'unknown'
    if (!checkReviewRate(ip)) {
      return res.status(429).json({ error:'Too many reviews submitted. Please wait before submitting another.' })
    }

    const { businessId, reviewerName, reviewerCompany, rating, body, tags } = req.body || {}

    // Validate
    const errors = []
    if (!validateUUID(businessId))                         errors.push('businessId: must be a valid UUID')
    if (!validateRequired(reviewerName, 2, 100))           errors.push('reviewerName: must be between 2 and 100 characters')
    if (!rating || Number(rating) < 1 || Number(rating) > 5 || !Number.isInteger(Number(rating))) errors.push('rating: must be an integer between 1 and 5')
    if (!validateRequired(body, 10, 5000))                 errors.push('body: must be between 10 and 5000 characters')
    if (reviewerCompany && String(reviewerCompany).trim().length > 200) errors.push('reviewerCompany: must be 200 characters or fewer')
    if (errors.length) return res.status(400).json({ error:'Validation failed', details:errors })

    // Verify business is approved
    const { data: business } = await supabase
      .from('businesses')
      .select('id,name,status')
      .eq('id', businessId)
      .single()

    if (!business) return res.status(404).json({ error:'Business not found' })
    if (business.status !== 'approved') return res.status(400).json({ error:'Reviews can only be submitted for approved businesses' })

    // Sanitise tags — cap individual tag length and total count
    const cleanTags = Array.isArray(tags)
      ? tags.map(t => String(t).trim().slice(0, 50)).filter(Boolean).slice(0, 10)
      : String(tags || '').split(',').map(t => t.trim().slice(0, 50)).filter(Boolean).slice(0, 10)

    const db = getAdminClient()
    const { data: review, error } = await db.from('reviews').insert({
      business_id:      businessId,
      reviewer_name:    String(reviewerName).trim().slice(0, 100),
      reviewer_company: reviewerCompany ? String(reviewerCompany).trim().slice(0, 200) : null,
      rating:           Number(rating),
      body:             String(body).trim().slice(0, 5000),
      tags:             cleanTags,
      status:           'pending'  // never auto-approved
    }).select().single()

    if (error) return res.status(500).json({ error: error.message })

    // Audit log
    await db.from('audit_logs').insert({
      action:      'review.submitted',
      target_type: 'review',
      target_id:   review.id,
      details:     { businessId, businessName: business.name }
    }).catch(() => {})

    return res.status(201).json({
      review,
      message: 'Your review has been submitted and will appear once approved by our moderation team — usually within 24 hours.'
    })
  }

  // ── GET — approved reviews for a business (public) ───────────
  if (req.method === 'GET') {
    const { businessId, limit=20, offset=0 } = req.query
    if (!businessId) return res.status(400).json({ error:'businessId is required' })
    if (!validateUUID(businessId)) return res.status(400).json({ error:'businessId must be a valid UUID' })

    const safeLimit  = Math.min(Math.max(Number(limit) || 20, 1), 50)
    const safeOffset = Math.max(Number(offset) || 0, 0)

    const { data, error, count } = await supabase
      .from('reviews')
      .select('id,reviewer_name,reviewer_company,rating,body,tags,created_at', { count:'exact' })
      .eq('business_id', businessId)
      .eq('status', 'approved')  // only approved reviews shown publicly
      .order('created_at', { ascending:false })
      .range(safeOffset, safeOffset + safeLimit - 1)

    if (error) return res.status(500).json({ error: error.message })
    return res.status(200).json({ reviews: data || [], total: count || 0 })
  }

  // ── PATCH — moderate a review (admin only) ───────────────────
  if (req.method === 'PATCH') {
    // Admin key required — header only (never accept from body)
    const adminKey = req.headers['x-admin-key']
    if (!adminKey || adminKey !== process.env.NEXT_PUBLIC_ADMIN_KEY) {
      return res.status(401).json({ error:'Admin key required to moderate reviews' })
    }

    const { reviewId, status, rejectionReason } = req.body || {}
    if (!reviewId || !status) return res.status(400).json({ error:'reviewId and status are required' })
    if (!validateUUID(reviewId)) return res.status(400).json({ error:'reviewId must be a valid UUID' })
    if (!VALID_MODERATION_STATUSES.includes(status)) {
      return res.status(400).json({ error:`status must be one of: ${VALID_MODERATION_STATUSES.join(', ')}` })
    }

    const db = getAdminClient()

    // Verify review exists
    const { data: existing } = await db.from('reviews').select('id,status,business_id').eq('id', reviewId).single()
    if (!existing) return res.status(404).json({ error:'Review not found' })

    const { data: review, error } = await db
      .from('reviews')
      .update({
        status,
        rejection_reason: rejectionReason || null,
        moderated_at:     new Date().toISOString()
      })
      .eq('id', reviewId)
      .select()
      .single()

    if (error) return res.status(500).json({ error: error.message })

    // Audit log
    await db.from('audit_logs').insert({
      action:      `review.${status}`,
      target_type: 'review',
      target_id:   reviewId,
      actor_email: 'admin',
      details:     { status, rejectionReason: rejectionReason || null, businessId: existing.business_id }
    }).catch(() => {})

    return res.status(200).json({ review, message:`Review ${status}.` })

    // Send email notifications (non-blocking)
    if (status === 'approved') {
      // Notify business owner their listing got a new review
      const { data: biz } = await db.from('businesses').select('name,email,slug').eq('id', review.business_id).single()
      if (biz?.email) {
        sendTransactionalEmail({
          to: biz.email,
          subject: `New ${review.rating}-star review on your PlasticBridge listing`,
          html: reviewApprovedEmail(biz, review)
        }).catch(() => {})
      }
    } else if (status === 'rejected') {
      // Notify the reviewer their review was not published
      if (review.reviewer_email) {
        sendTransactionalEmail({
          to: review.reviewer_email,
          subject: `Update on your review for ${review.businesses?.name || 'a business'} — PlasticBridge`,
          html: reviewRejectedEmail(
            { name: review.businesses?.name || 'the business' },
            review.reviewer_name,
            null
          )
        }).catch(() => {})
      }
    }
  }

  return res.status(405).json({ error:'Method not allowed' })
}
