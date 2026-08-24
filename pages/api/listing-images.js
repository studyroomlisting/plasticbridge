import { supabase, getAdminClient } from '../../lib/supabase'
async function getUser(req) {
  const token = (req.headers.authorization||'').replace('Bearer ','').trim()
  if (!token) return { user:null }
  const { data:{ user } } = await supabase.auth.getUser(token)
  return { user }
}
export default async function handler(req, res) {
  if (req.method === 'GET') {
    const { businessId } = req.query
    if (!businessId) return res.status(400).json({ error:'businessId required' })
    const { data, error } = await getAdminClient().from('listing_images').select('*').eq('business_id', businessId).order('is_primary', { ascending:false }).order('created_at')
    if (error) return res.status(500).json({ error: error.message })
    return res.status(200).json({ images: data || [] })
  }
  const { user } = await getUser(req)
  if (!user) return res.status(401).json({ error:'Not authenticated' })
  const db = getAdminClient()
  if (req.method === 'POST') {
    const { businessId, storagePath, altText, isPrimary, fileSize, mimeType } = req.body
    if (!businessId || !storagePath) return res.status(400).json({ error:'businessId and storagePath required' })
    const { data:biz } = await db.from('businesses').select('id,claimed_by').eq('id', businessId).single()
    if (!biz) return res.status(404).json({ error:'Business not found' })
    if (biz.claimed_by !== user.id) return res.status(403).json({ error:'Not authorised' })
    const { data, error } = await db.from('listing_images').insert({ business_id:businessId, storage_path:storagePath, alt_text:altText||null, is_primary:isPrimary||false, file_size:fileSize||null, mime_type:mimeType||null }).select().single()
    if (error) return res.status(500).json({ error: error.message })
    await db.from('onboarding_progress').update({ step_images:true, updated_at:new Date().toISOString() }).eq('user_id', user.id).catch(() => {})
    return res.status(201).json({ image: data })
  }
  if (req.method === 'DELETE') {
    const { imageId } = req.body
    if (!imageId) return res.status(400).json({ error:'imageId required' })
    const { data:img } = await db.from('listing_images').select('id,business_id').eq('id', imageId).single()
    if (!img) return res.status(404).json({ error:'Image not found' })
    const { data:biz } = await db.from('businesses').select('claimed_by').eq('id', img.business_id).single()
    if (!biz || biz.claimed_by !== user.id) return res.status(403).json({ error:'Not authorised' })
    const { error } = await db.from('listing_images').delete().eq('id', imageId)
    if (error) return res.status(500).json({ error: error.message })
    return res.status(200).json({ deleted: true })
  }
  return res.status(405).json({ error:'Method not allowed' })
}
