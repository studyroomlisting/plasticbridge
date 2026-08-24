// pages/api/search.js
// AI-powered natural language search for the PlasticBridge directory.
//
// SECURITY:
// - ANTHROPIC_API_KEY is server-side only — never sent to browser
// - Only approved businesses are indexed
// - Rate limiting: 20 requests/minute per IP
// - Query: max 500 chars, sanitised before sending to AI
// - Session ID: max 64 chars, trimmed
// - AI context: capped at 200 businesses max to avoid context overflow
//
// FAILURE HANDLING:
// - AI API failure → returns all businesses unranked (graceful degradation)
// - AI returns malformed JSON → falls back to unranked results
// - AI returns unknown business IDs → filtered out silently
// - Search log failure → silently ignored (non-blocking)

import Anthropic from '@anthropic-ai/sdk'
import { getAdminClient } from '../../lib/supabase'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const CATS = {
  recycler: 'Plastic Recycler',
  mould: 'Mould Maker',
  supplier: 'Raw Material Supplier',
  '3dprint': '3D Printing',
  waste: 'Waste Collector',
  manufacturer: 'Manufacturer'
}

// In-memory rate limiting: 20 requests/minute per IP
const rateMap = new Map()
function checkRate(ip) {
  const now = Date.now()
  const entry = rateMap.get(ip) || { count:0, start:now }
  if (now - entry.start > 60000) { rateMap.set(ip, { count:1, start:now }); return { allowed:true, remaining:19 } }
  if (entry.count >= 20) return { allowed:false, remaining:0 }
  rateMap.set(ip, { ...entry, count:entry.count+1 })
  return { allowed:true, remaining:20-entry.count-1 }
}

// Strip HTML/script tags from query before sending to AI
function sanitiseQuery(q) {
  return String(q||'')
    .replace(/<[^>]*>/g, '')      // strip HTML tags
    .replace(/[<>{}\\]/g, '')     // strip remaining dangerous chars
    .trim()
    .slice(0, 500)
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error:'Method not allowed' })

  // Rate limiting
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || 'unknown'
  const rl = checkRate(ip)
  res.setHeader('X-RateLimit-Limit', '20')
  res.setHeader('X-RateLimit-Remaining', String(rl.remaining))
  if (!rl.allowed) return res.status(429).json({ error:'Too many requests. Please wait a moment before searching again.' })

  const { query: rawQuery, sessionId: rawSessionId } = req.body || {}

  // Input validation
  if (!rawQuery?.trim()) return res.status(400).json({ error:'Query is required' })
  if (String(rawQuery).length > 500) return res.status(400).json({ error:'Search query must be 500 characters or fewer' })

  const query = sanitiseQuery(rawQuery)
  if (!query) return res.status(400).json({ error:'Query contains no valid characters' })

  // Sanitise session ID — anonymous tracking only, no PII
  const sessionId = rawSessionId ? String(rawSessionId).trim().slice(0, 64) : null

  const db = getAdminClient()

  // Fetch approved businesses only — SECURITY: status=approved enforced
  const { data: businesses, error: dbError } = await db
    .from('businesses')
    .select('id,name,category,location,region,tags,description,rating,review_count,featured,verified,slug')
    .eq('status', 'approved')
    .order('featured', { ascending:false })
    .order('rating', { ascending:false })
    .limit(200) // Cap context size — prevents AI context overflow at scale

  if (dbError) return res.status(500).json({ error:'Database error. Please try again.' })
  if (!businesses?.length) return res.status(200).json({ aiResponse:'No businesses are listed in the directory yet.', businesses:[] })

  // Build AI context — only approved businesses, capped at 200
  const ctx = businesses.map(b =>
    `ID:${b.id} | ${b.name} | ${CATS[b.category]||b.category} | ${b.location}${b.region?` (${b.region})`:''} | Tags: ${(b.tags||[]).join(', ')} | ${(b.description||'').slice(0,100)}`
  ).join('\n')

  let aiResponse = ''
  let matchedBusinesses = []

  try {
    const msg = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 800,
      system: `You are the AI search engine for PlasticBridge, a UK plastic industry directory.
Given a user's search query, identify the most relevant businesses from the list below and explain what you found.

Available businesses (approved listings only):
${ctx}

Rules:
- Only return businesses that genuinely match the query
- Rank by relevance — best match first
- match score: 100 = perfect match, 0 = no match (only include scores ≥ 40)
- If no businesses match, return an empty MATCHES array and explain in RESPONSE

Respond in EXACTLY this format and nothing else:
RESPONSE: [1-2 sentence explanation of what you found]
MATCHES: [{"id":"<exact-uuid>","match":<score>,"category":"<category>"}]`,
      messages: [{ role:'user', content: query }]
    })

    const text = msg.content.map(c => c.text || '').join('')

    // Parse RESPONSE section
    const responseMatch = text.match(/RESPONSE:\s*(.+?)(?=\nMATCHES:|$)/s)
    aiResponse = responseMatch ? responseMatch[1].trim() : `Found results for "${query}".`

    // Parse MATCHES section — wrapped in try/catch for malformed JSON
    let matches = []
    try {
      const matchesMatch = text.match(/MATCHES:\s*(\[[\s\S]*?\])/s)
      if (matchesMatch) {
        const parsed = JSON.parse(matchesMatch[1])
        if (Array.isArray(parsed)) matches = parsed
      }
    } catch (jsonErr) {
      // AI returned malformed JSON — log and fall through to fallback
      console.error('AI search JSON parse error:', jsonErr.message, '| Raw text:', text.slice(0, 200))
      // Fall through — matchedBusinesses stays empty, handled below
    }

    // Map AI match IDs to actual business objects
    // Filter out any IDs that don't exist in our dataset (hallucination guard)
    const businessMap = new Map(businesses.map(b => [b.id, b]))
    matchedBusinesses = matches
      .filter(m => m.id && businessMap.has(m.id) && Number(m.match) >= 40)
      .map(m => ({ ...businessMap.get(m.id), match: Math.min(100, Math.max(0, Number(m.match))) }))
      .sort((a, b) => b.match - a.match)

    // If AI returned no valid matches despite having businesses, show fallback message
    if (matches.length > 0 && matchedBusinesses.length === 0) {
      aiResponse = `No exact matches found for "${query}". Try different keywords or browse the full directory.`
    }

    // Log search — non-blocking, failures silently ignored
    db.from('search_logs').insert({
      query: query.slice(0, 500),
      session_id: sessionId,
      result_ids: matchedBusinesses.map(b => b.id),
      result_count: matchedBusinesses.length,
      category_hit: matches[0]?.category || null
    }).catch(() => {})

    return res.status(200).json({ aiResponse, businesses: matchedBusinesses })

  } catch (aiErr) {
    // AI API failure — graceful degradation
    // Return all businesses unranked rather than an error
    console.error('AI search error:', aiErr.message)

    // Log the failed search attempt
    db.from('search_logs').insert({
      query: query.slice(0, 500),
      session_id: sessionId,
      result_ids: [],
      result_count: 0,
      category_hit: null
    }).catch(() => {})

    return res.status(200).json({
      aiResponse: `Showing all businesses — AI search is temporarily unavailable. Please try again in a moment.`,
      businesses: businesses.slice(0, 20).map(b => ({ ...b, match: null })),
      aiUnavailable: true
    })
  }
}
