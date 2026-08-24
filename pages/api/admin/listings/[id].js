import { getAdminClient } from '../../../../lib/supabase'
import { listingApprovedEmail, listingRejectedEmail } from '../../../../lib/emails'
import { sendTransactionalEmail } from '../../../../lib/auth'
const VALID_STATUSES = ['draft','pending_review','approved','rejected','suspended','archived']
export default async function handler(req, res) {
  if (req.method !== 'PATCH') return res.status(405).json({ error:'Method not allowed' })
  const adminKey = req.headers['x-admin-key']
  if (!adminKey || adminKey !== process.env.NEXT_PUBLIC_ADMIN_KEY) return res.status(401).json({ error:'Unauthorised' })
  const { id } = req.query
  const { status, rejection_reason } = req.body || {}
  if (!status) return res.status(400).json({ error:'status is required' })
  if (!VALID_STATUSES.includes(status)) return res.status(400).json({ error:`Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}` })
  const db = getAdminClient()
  const updates = { status, updated_at:new Date().toISOString() }
  if (rejection_reason !== undefined) updates.rejection_reason = rejection_reason
  const { data, error } = await db.from('businesses').update(updates).eq('id', id).select('id,name,email,slug,status,updated_at').single()
  if (error) return res.status(500).json({ error: error.message })
  await db.from('audit_logs').insert({ action:`listing.${status}`, target_type:'business', target_id:id, details:{ status, rejection_reason } }).catch(() => {})

  // Send email notification to business owner (non-blocking)
  if (data?.email) {
    if (status === 'approved') {
      sendTransactionalEmail({
        to: data.email,
        subject: `Your PlasticBridge listing is live — ${data.name}`,
        html: listingApprovedEmail(data, data.email)
      }).catch(() => {})
    } else if (status === 'rejected') {
      sendTransactionalEmail({
        to: data.email,
        subject: `Update on your PlasticBridge listing — ${data.name}`,
        html: listingRejectedEmail(data, rejection_reason || null)
      }).catch(() => {})
    }
  }

  return res.status(200).json({ business: data, message:`Listing ${status}.` })
}
