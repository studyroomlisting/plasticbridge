import { supabase, getAdminClient } from '../../lib/supabase'
async function getUser(req) {
  const token = (req.headers.authorization||'').replace('Bearer ','').trim()
  if (!token) return { user:null }
  const { data:{ user } } = await supabase.auth.getUser(token)
  return { user }
}
export default async function handler(req, res) {
  const { user } = await getUser(req)
  if (!user) return res.status(401).json({ error:'Not authenticated' })
  const db = getAdminClient()
  if (req.method === 'GET') {
    const { data, error } = await db.from('notifications').select('*').eq('user_id', user.id).order('created_at', { ascending:false }).limit(50)
    if (error) return res.status(500).json({ error: error.message })
    return res.status(200).json({ notifications: data || [] })
  }
  if (req.method === 'PATCH') {
    const { id, readAll } = req.body
    if (readAll) {
      const { error } = await db.from('notifications').update({ read:true }).eq('user_id', user.id).eq('read', false)
      if (error) return res.status(500).json({ error: error.message })
      return res.status(200).json({ message:'All notifications marked as read.' })
    }
    if (!id) return res.status(400).json({ error:'id or readAll required' })
    const { data, error } = await db.from('notifications').update({ read:true }).eq('id', id).eq('user_id', user.id).select().single()
    if (error) return res.status(500).json({ error: error.message })
    return res.status(200).json({ notification: data })
  }
  return res.status(405).json({ error:'Method not allowed' })
}
