import { getAdminClient } from '../../../lib/supabase'
export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error:'Method not allowed' })
  const adminKey = req.headers['x-admin-key']
  if (!adminKey || adminKey !== process.env.NEXT_PUBLIC_ADMIN_KEY) return res.status(401).json({ error:'Unauthorised' })
  const { status='pending', limit=50, offset=0 } = req.query
  const db = getAdminClient()
  const { data, error } = await db.from('listing_claims').select('*, businesses(id,name,category,location,email)').eq('status', status).order('created_at', { ascending:false }).range(Number(offset), Number(offset)+Number(limit)-1)
  if (error) return res.status(500).json({ error: error.message })
  return res.status(200).json({ claims: data || [] })
}
