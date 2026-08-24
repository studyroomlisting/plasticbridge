// pages/api/opportunities.js
// GET  — fetch opportunities (public, filtered by type)
// POST — create opportunity (admin only)
import { supabase, getAdminClient } from '../../lib/supabase'

const VALID_TYPES = ['tender','grant','event','news']

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const { type, limit=20, offset=0 } = req.query

    // Validate type if provided
    if (type && !VALID_TYPES.includes(type)) {
      return res.status(400).json({ error:`Invalid type. Must be one of: ${VALID_TYPES.join(', ')}` })
    }

    // Cap limit
    const safeLimit  = Math.min(Math.max(Number(limit) || 20, 1), 50)
    const safeOffset = Math.max(Number(offset) || 0, 0)

    let q = supabase
      .from('opportunities')
      .select('*', { count:'exact' })
      .order('published_at', { ascending:false })
      .range(safeOffset, safeOffset + safeLimit - 1)

    if (type) q = q.eq('type', type)

    const { data, error, count } = await q
    if (error) return res.status(500).json({ error: error.message })
    return res.status(200).json({ opportunities: data || [], total: count || 0 })
  }

  if (req.method === 'POST') {
    const adminKey = req.headers['x-admin-key']
    if (!adminKey || adminKey !== process.env.NEXT_PUBLIC_ADMIN_KEY) {
      return res.status(401).json({ error:'Unauthorised' })
    }

    const { title, type, body, source, url, region, value, deadline } = req.body || {}

    if (!title?.trim()) return res.status(400).json({ error:'title is required' })
    if (!type || !VALID_TYPES.includes(type)) return res.status(400).json({ error:`type must be one of: ${VALID_TYPES.join(', ')}` })
    if (deadline && isNaN(Date.parse(deadline))) return res.status(400).json({ error:'deadline must be a valid date string' })

    const { data, error } = await getAdminClient().from('opportunities').insert({
      title:       String(title).trim().slice(0, 200),
      type,
      body:        body ? String(body).trim().slice(0, 5000) : null,
      source:      source ? String(source).trim().slice(0, 150) : null,
      url:         url ? String(url).trim().slice(0, 500) : null,
      region:      region ? String(region).trim().slice(0, 100) : null,
      value:       value ? String(value).trim().slice(0, 100) : null,
      deadline:    deadline || null,
      published_at: new Date().toISOString()
    }).select().single()

    if (error) return res.status(500).json({ error: error.message })
    return res.status(201).json({ opportunity: data })
  }

  return res.status(405).json({ error:'Method not allowed' })
}
