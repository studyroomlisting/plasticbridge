// pages/api/mapper.js
// POST — AI project mapper: break a requirement into stages, match businesses to each.
//
// SECURITY:
// - ANTHROPIC_API_KEY server-side only
// - requirement sanitised and length-capped at 2000 chars
// - Context capped at 100 businesses
// - JSON parse wrapped in try/catch with graceful degradation
// - Hallucination guard: AI business IDs filtered against actual DB results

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

function sanitise(str, maxLen = 2000) {
  return String(str || '').replace(/<[^>]*>/g, '').replace(/[<>{}\\]/g, '').trim().slice(0, maxLen)
}

function safeParseJson(text) {
  try {
    const match = text.match(/\{[\s\S]*\}/)
    if (!match) return null
    return JSON.parse(match[0])
  } catch(e) {
    return null
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error:'Method not allowed' })

  const { requirement: rawRequirement } = req.body || {}
  if (!rawRequirement?.trim()) return res.status(400).json({ error:'requirement is required' })

  const requirement = sanitise(rawRequirement, 2000)
  if (!requirement) return res.status(400).json({ error:'Requirement contains no valid characters' })

  const db = getAdminClient()

  // Fetch approved businesses — cap at 100 to control context size
  const { data: businesses } = await db
    .from('businesses')
    .select('id,name,category,location,tags,description,rating')
    .eq('status', 'approved')
    .order('featured', { ascending:false })
    .order('rating', { ascending:false })
    .limit(100)

  if (!businesses?.length) {
    return res.status(200).json({
      plan: {
        summary: 'No businesses are currently listed in the directory.',
        stages: []
      }
    })
  }

  // Build context — truncate description to keep prompt manageable
  const ctx = businesses.map(b =>
    `ID ${b.id}: ${b.name} | ${CATS[b.category]||b.category} | ${b.location} | Tags: ${(b.tags||[]).join(', ')} | ${(b.description||'').slice(0, 100)}`
  ).join('\n')

  try {
    const msg = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 1500,
      system: `You are the AI Project Mapper for PlasticBridge.

Break the project requirement into 2-4 logical supply chain stages. For each stage, match the most relevant businesses from the directory below. Only include businesses that genuinely fit — do not force a match if none exists.

Available businesses:
${ctx}

Respond ONLY with valid JSON — no preamble, no markdown:
{"summary":"1-2 sentence overview of the project approach","stages":[{"title":"Stage name","category":"recycler|mould|supplier|3dprint|waste|manufacturer","description":"What happens at this stage","matches":[{"id":"exact-uuid-from-directory","reason":"Why this business fits this stage"}]}]}`,
      messages:[{ role:'user', content: requirement }]
    })

    const text = msg.content.map(c => c.text||'').join('')
    const plan = safeParseJson(text)

    if (!plan) {
      console.error('Mapper: AI returned no valid JSON. Raw:', text.slice(0, 200))
      return res.status(200).json({
        plan: {
          summary: 'Unable to map this project right now. Please try rephrasing your requirement.',
          stages: []
        },
        warning: 'AI returned an unexpected format.'
      })
    }

    // Hallucination guard: filter out any IDs not in our business list
    const businessMap = new Map(businesses.map(b => [b.id, b]))
    plan.stages = (plan.stages || []).map(stage => ({
      ...stage,
      matches: (stage.matches || [])
        .map(m => {
          const b = businessMap.get(m.id)
          return b ? { ...m, business: b } : null
        })
        .filter(Boolean)
    }))

    return res.status(200).json({ plan })

  } catch(e) {
    console.error('Mapper error:', e.message)
    return res.status(200).json({
      plan: {
        summary: 'Project mapping is temporarily unavailable. Please try again in a moment.',
        stages: []
      },
      error: 'Mapper temporarily unavailable.'
    })
  }
}
