import { getAdminClient } from '../../lib/supabase'
export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error:'Method not allowed' })
  const adminKey = req.headers['x-admin-key']
  if (!adminKey || adminKey !== process.env.NEXT_PUBLIC_ADMIN_KEY) return res.status(401).json({ error:'Unauthorised' })
  const { action, targetType, limit=50, offset=0 } = req.query
  const db = getAdminClient()
  let q = db.from('audit_logs').select('*').order('created_at', { ascending:false }).range(Number(offset), Number(offset)+Number(limit)-1)
  if (action) q = q.eq('action', action)
  if (targetType) q = q.eq('target_type', targetType)
  const { data, error } = await q
  if (error) return res.status(500).json({ error: error.message })
  return res.status(200).json({ logs: data || [] })
}
