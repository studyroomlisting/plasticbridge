// pages/api/businesses/mine.js
// GET — returns the business claimed by the authenticated user
// Uses getAdminClient() — RLS would block this query with anon key
import { supabase, getAdminClient } from '../../../lib/supabase'

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error:'Method not allowed' })

  const token = (req.headers.authorization || '').replace('Bearer ', '').trim()
  if (!token) return res.status(401).json({ error:'Not authenticated' })

  const { data:{ user }, error: authErr } = await supabase.auth.getUser(token)
  if (authErr || !user) return res.status(401).json({ error:'Invalid or expired session' })

  const db = getAdminClient()

  const { data: business, error } = await db
    .from('businesses')
    .select('*')
    .eq('claimed_by', user.id)
    .single()

  if (error || !business) {
    return res.status(404).json({
      error:'No claimed business found',
      userId: user.id,
      userEmail: user.email
    })
  }

  // Search appearances in last 30 days
  const { count: searchAppearances } = await db
    .from('search_logs')
    .select('id', { count:'exact', head:true })
    .contains('result_ids', [business.id])
    .gte('created_at', new Date(Date.now()-30*24*60*60*1000).toISOString())

  return res.status(200).json({ business, searchAppearances: searchAppearances || 0 })
}
