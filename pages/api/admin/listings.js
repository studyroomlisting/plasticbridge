import { getAdminClient } from '../../../lib/supabase'
export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error:'Method not allowed' })
  const adminKey = req.headers['x-admin-key']
  if (!adminKey || adminKey !== process.env.NEXT_PUBLIC_ADMIN_KEY) return res.status(401).json({ error:'Unauthorised' })
  const { status='pending_review', limit=50, offset=0 } = req.query
  const db = getAdminClient()
  const { data, error } = await db.from('businesses').select('id,name,slug,category,location,email,phone,description,tags,status,featured,verified,claimed,rejection_reason,created_at').eq('status', status).order('created_at', { ascending:false }).range(Number(offset), Number(offset)+Number(limit)-1)
  if (error) return res.status(500).json({ error: error.message })
  return res.status(200).json({ businesses: data || [] })
}
