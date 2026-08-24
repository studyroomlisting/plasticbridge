// pages/api/admin/claims-reject.js
// POST — admin rejects a pending claim
//
// SECURITY:
// - Admin key must be in x-admin-key HEADER only — never accepted from request body
// - Audit log written on rejection
// - Notification created for requester
import { getAdminClient } from '../../../lib/supabase'
import { validateUUID } from '../../../lib/validate'
import { claimRejectedEmail } from '../../../lib/emails'
import { sendTransactionalEmail } from '../../../lib/auth'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error:'Method not allowed' })

  // Admin key from HEADER only — never from body (prevents body logging exposure)
  const adminKey = req.headers['x-admin-key']
  if (!adminKey || adminKey !== process.env.NEXT_PUBLIC_ADMIN_KEY) {
    return res.status(401).json({ error:'Unauthorised' })
  }

  const { claimId, reason } = req.body || {}
  if (!claimId) return res.status(400).json({ error:'claimId is required' })
  if (!validateUUID(claimId)) return res.status(400).json({ error:'claimId must be a valid UUID' })

  const db = getAdminClient()

  // Fetch claim to get requester info and business name for notifications
  const { data: claim, error: fetchErr } = await db
    .from('listing_claims')
    .select('id,status,requester_email,requester_name,business_id,businesses(name)')
    .eq('id', claimId)
    .single()

  if (fetchErr || !claim) return res.status(404).json({ error:'Claim not found' })
  if (claim.status !== 'pending') return res.status(409).json({ error:`Claim is already ${claim.status}` })

  // Reject the claim
  const { error } = await db
    .from('listing_claims')
    .update({ status:'rejected', reviewed_at:new Date().toISOString() })
    .eq('id', claimId)

  if (error) return res.status(500).json({ error: error.message })

  // Audit log
  await db.from('audit_logs').insert({
    action: 'claim.rejected',
    target_type: 'claim',
    target_id: claimId,
    actor_email: 'admin',
    details: {
      businessId: claim.business_id,
      businessName: claim.businesses?.name,
      requesterEmail: claim.requester_email,
      reason: reason || null
    }
  }).catch(() => {})

  // Notify requester if they have an account
  const { data: profile } = await db
    .from('profiles')
    .select('id')
    .eq('email', claim.requester_email)
    .maybeSingle()
    .catch(() => ({ data: null }))

  if (profile?.id) {
    await db.from('notifications').insert({
      user_id: profile.id,
      type: 'claim.rejected',
      title: 'Claim request not approved',
      body: `Your claim for "${claim.businesses?.name}" was not approved. ${reason ? `Reason: ${reason}` : 'Please contact us if you believe this is an error.'}`,
      link: '/directory'
    }).catch(() => {})
  }

  return res.status(200).json({ message:'Claim rejected.' })

  // Send rejection email to claimant (non-blocking)
  sendTransactionalEmail({
    to: claim.requester_email,
    subject: `Update on your claim for ${claim.businesses?.name || 'your business'} — PlasticBridge`,
    html: claimRejectedEmail(
      { name: claim.businesses?.name || 'the business', slug: null },
      claim.requester_name,
      reason || null
    )
  }).catch(() => {})
}
