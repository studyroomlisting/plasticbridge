// pages/api/intelligence.js
// POST — AI intelligence scan, question answering, and business recommendations.
// Actions: scan | ask | business-recommendations
//
// SECURITY:
// - ANTHROPIC_API_KEY server-side only
// - question sanitised and length-capped
// - businessId validated as UUID
// - Context size capped: max 150 businesses, max 50 recent searches
// - JSON parse wrapped in try/catch with graceful degradation

import Anthropic from '@anthropic-ai/sdk'
import { getAdminClient } from '../../lib/supabase'
import { validateUUID } from '../../lib/validate'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const CATS = {
  recycler: 'Plastic Recycler',
  mould: 'Mould Maker',
  supplier: 'Raw Material Supplier',
  '3dprint': '3D Printing',
  waste: 'Waste Collector',
  manufacturer: 'Manufacturer'
}

// Sanitise text before sending to AI — strip dangerous chars
function sanitise(str, maxLen = 1000) {
  return String(str || '').replace(/<[^>]*>/g, '').replace(/[<>{}\\]/g, '').trim().slice(0, maxLen)
}

// Safe JSON parse — returns null on failure instead of throwing
function safeParseJson(text) {
  try {
    const match = text.match(/\{[\s\S]*\}/)
    if (!match) return null
    return JSON.parse(match[0])
  } catch(e) {
    return null
  }
}

async function buildCtx(db) {
  // Cap at 150 businesses to keep context manageable
  const { data: businesses } = await db
    .from('businesses')
    .select('name,category,location,region,tags,description,rating')
    .eq('status', 'approved')
    .order('rating', { ascending:false })
    .limit(150)

  // Cap at 50 recent searches
  const { data: searches } = await db
    .from('search_logs')
    .select('query,category_hit')
    .gte('created_at', new Date(Date.now() - 30*24*60*60*1000).toISOString())
    .order('created_at', { ascending:false })
    .limit(50)

  const bizSummary = (businesses||[]).map(b =>
    `- ${b.name} | ${CATS[b.category]||b.category} | ${b.location} | ${(b.tags||[]).join(', ')}`
  ).join('\n')

  const searchSummary = (searches||[]).length
    ? '\nRecent buyer searches:\n' + (searches||[]).map(s => `- "${s.query}"`).join('\n')
    : ''

  return { bizSummary, searchSummary, businesses: businesses||[] }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error:'Method not allowed' })

  const { action, question, businessId } = req.body || {}

  if (!action) return res.status(400).json({ error:'action is required. Use: scan, ask, or business-recommendations' })

  const db = getAdminClient()

  // ── SCAN ──────────────────────────────────────────────────────
  if (action === 'scan') {
    const { bizSummary, searchSummary, businesses } = await buildCtx(db)
    if (!businesses.length) return res.status(200).json({ insights:{ matches:[], gaps:[], opportunities:[] }, businessCount:0 })

    try {
      const msg = await anthropic.messages.create({
        model: 'claude-sonnet-4-6',
        max_tokens: 2000,
        system: `You are the intelligence engine for PlasticBridge, a UK plastic circular economy platform.
Analyse the directory and recent buyer searches to produce:
1. "matches" — connections between businesses where one output meets another's input need
2. "gaps" — missing categories, regions, or materials in the UK market
3. "opportunities" — UK plastic industry trends relevant to listed businesses

Produce 2-4 items per category. Keep descriptions factual and specific.
Respond ONLY with valid JSON — no preamble, no markdown:
{"matches":[{"title":"...","body":"...","tags":["..."]}],"gaps":[{"title":"...","body":"...","tags":["..."]}],"opportunities":[{"title":"...","body":"...","tags":["..."]}]}`,
        messages:[{ role:'user', content:`Directory:\n${bizSummary}${searchSummary}\n\nGenerate intelligence report.` }]
      })

      const text = msg.content.map(c => c.text||'').join('')
      const insights = safeParseJson(text)

      if (!insights) {
        console.error('Intelligence scan: AI returned no valid JSON. Raw:', text.slice(0,200))
        return res.status(200).json({
          insights: { matches:[], gaps:[], opportunities:[] },
          businessCount: businesses.length,
          warning: 'AI returned an unexpected format. Please try again.'
        })
      }

      return res.status(200).json({ insights, businessCount: businesses.length })
    } catch(e) {
      console.error('Intelligence scan error:', e.message)
      return res.status(200).json({
        insights: { matches:[], gaps:[], opportunities:[] },
        businessCount: businesses.length,
        error: 'Intelligence scan temporarily unavailable. Please try again.'
      })
    }
  }

  // ── ASK ───────────────────────────────────────────────────────
  if (action === 'ask') {
    if (!question?.trim()) return res.status(400).json({ error:'question is required' })
    const cleanQuestion = sanitise(question, 500)
    if (!cleanQuestion) return res.status(400).json({ error:'Question contains no valid characters' })

    const { bizSummary, searchSummary } = await buildCtx(db)

    try {
      const msg = await anthropic.messages.create({
        model: 'claude-sonnet-4-6',
        max_tokens: 400,
        system: `You are the intelligence assistant for PlasticBridge. Answer questions about the UK plastic industry directory concisely (2-4 sentences). Only use information from the directory below.

Directory:
${bizSummary}${searchSummary}`,
        messages:[{ role:'user', content: cleanQuestion }]
      })

      return res.status(200).json({ answer: msg.content.map(c => c.text||'').join('') })
    } catch(e) {
      console.error('Intelligence ask error:', e.message)
      return res.status(200).json({ answer:'Unable to answer right now. Please try again in a moment.' })
    }
  }

  // ── BUSINESS RECOMMENDATIONS ───────────────────────────────────
  if (action === 'business-recommendations') {
    if (!businessId) return res.status(400).json({ error:'businessId is required' })
    if (!validateUUID(businessId)) return res.status(400).json({ error:'businessId must be a valid UUID' })

    const { data: business } = await db
      .from('businesses')
      .select('name,category,location,tags,description')
      .eq('id', businessId)
      .single()

    if (!business) return res.status(404).json({ error:'Business not found' })

    const { data: searches } = await db
      .from('search_logs')
      .select('query')
      .gte('created_at', new Date(Date.now() - 30*24*60*60*1000).toISOString())
      .order('created_at', { ascending:false })
      .limit(100)

    if (!searches?.length) {
      return res.status(200).json({ recommendations:[], summary:'No buyer searches in the last 30 days.', searchMatches:0 })
    }

    try {
      const msg = await anthropic.messages.create({
        model: 'claude-sonnet-4-6',
        max_tokens: 600,
        system: `Identify which recent buyer searches this business could fulfil. Be specific and realistic — only include searches that are a genuine match.

Business: ${business.name} | ${CATS[business.category]||business.category} | ${business.location} | Tags: ${(business.tags||[]).join(', ')}

Recent buyer searches:
${searches.map(s => `- "${s.query}"`).join('\n')}

Respond ONLY with valid JSON:
{"matches":[{"query":"...","reason":"..."}],"summary":"1 sentence summary"}`,
        messages:[{ role:'user', content:'Find matching searches.' }]
      })

      const text = msg.content.map(c => c.text||'').join('')
      const result = safeParseJson(text)

      if (!result) {
        return res.status(200).json({
          recommendations: [],
          summary: 'No matching searches found in the last 30 days.',
          searchMatches: 0
        })
      }

      return res.status(200).json({
        recommendations: result.matches || [],
        summary: result.summary || '',
        searchMatches: result.matches?.length || 0
      })
    } catch(e) {
      console.error('Business recommendations error:', e.message)
      return res.status(200).json({
        recommendations: [],
        summary: 'Recommendations temporarily unavailable. Please try again.',
        searchMatches: 0
      })
    }
  }

  return res.status(400).json({ error:'Invalid action. Use: scan, ask, or business-recommendations' })
}
