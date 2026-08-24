// pages/api/collection-points.js
// GET  — fetch collection points (public, filtered by material/type)
// POST — create collection point (admin only)
import { supabase, getAdminClient } from '../../lib/supabase'

const VALID_TYPES = ['recycling_centre','retail_dropoff','commercial','specialist']
const VALID_STATUSES = ['active','paused','closed']

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const { material, type, limit=50, offset=0 } = req.query

    // Validate type if provided
    if (type && !VALID_TYPES.includes(type)) {
      return res.status(400).json({ error:`Invalid type. Must be one of: ${VALID_TYPES.join(', ')}` })
    }

    // Cap limit
    const safeLimit  = Math.min(Math.max(Number(limit) || 50, 1), 100)
    const safeOffset = Math.max(Number(offset) || 0, 0)

    let q = supabase
      .from('collection_points')
      .select('*', { count:'exact' })
      .order('created_at', { ascending:false })
      .range(safeOffset, safeOffset + safeLimit - 1)

    if (type) q = q.eq('type', type)
    if (material && String(material).trim().length <= 50) q = q.contains('materials', [String(material).trim()])

    const { data, error, count } = await q
    if (error) return res.status(500).json({ error: error.message })
    return res.status(200).json({ points: data || [], total: count || 0 })
  }

  if (req.method === 'POST') {
    const adminKey = req.headers['x-admin-key']
    if (!adminKey || adminKey !== process.env.NEXT_PUBLIC_ADMIN_KEY) {
      return res.status(401).json({ error:'Unauthorised' })
    }

    const { name, type, operator, location, postcode, lat, lng, materials, opening_hours, status } = req.body || {}

    // Validation
    if (!name?.trim()) return res.status(400).json({ error:'name is required' })
    if (!type || !VALID_TYPES.includes(type)) return res.status(400).json({ error:`type must be one of: ${VALID_TYPES.join(', ')}` })
    if (status && !VALID_STATUSES.includes(status)) return res.status(400).json({ error:`status must be one of: ${VALID_STATUSES.join(', ')}` })
    if (lat !== undefined && (isNaN(Number(lat)) || Number(lat) < -90 || Number(lat) > 90)) return res.status(400).json({ error:'lat must be between -90 and 90' })
    if (lng !== undefined && (isNaN(Number(lng)) || Number(lng) < -180 || Number(lng) > 180)) return res.status(400).json({ error:'lng must be between -180 and 180' })

    const { data, error } = await getAdminClient().from('collection_points').insert({
      name:          String(name).trim().slice(0, 150),
      type,
      operator:      operator ? String(operator).trim().slice(0, 150) : null,
      location:      location ? String(location).trim().slice(0, 200) : null,
      postcode:      postcode ? String(postcode).trim().slice(0, 10) : null,
      lat:           lat !== undefined ? Number(lat) : null,
      lng:           lng !== undefined ? Number(lng) : null,
      materials:     Array.isArray(materials) ? materials.map(m => String(m).trim().slice(0,50)).filter(Boolean).slice(0, 20) : [],
      opening_hours: opening_hours ? String(opening_hours).trim().slice(0, 200) : null,
      status:        status || 'active'
    }).select().single()

    if (error) return res.status(500).json({ error: error.message })
    return res.status(201).json({ point: data })
  }

  return res.status(405).json({ error:'Method not allowed' })
}
