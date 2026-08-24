import { supabase, getAdminClient } from '../../../lib/supabase'
import { validateBusinessForm, validateBusinessSocialFields, validateCategory, VALID_CATEGORIES } from '../../../lib/validate'

const postRateMap = new Map()
function checkPostRate(ip) {
  const now = Date.now()
  const entry = postRateMap.get(ip) || { count:0, start:now }
  if (now - entry.start > 3600000) { postRateMap.set(ip,{count:1,start:now}); return true }
  if (entry.count >= 5) return false
  postRateMap.set(ip,{...entry,count:entry.count+1}); return true
}

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const { category, region, featured, verified, limit=48, offset=0 } = req.query
    if (category && !validateCategory(category)) return res.status(400).json({ error:`Invalid category. Must be one of: ${VALID_CATEGORIES.join(', ')}` })
    const safeLimit = Math.min(Math.max(Number(limit)||48,1),100)
    const safeOffset = Math.max(Number(offset)||0,0)
    let q = supabase.from('businesses')
      .select('id,name,slug,category,location,region,tags,description,rating,review_count,featured,verified,claimed,phone,website',{count:'exact'})
      .eq('status','approved').order('featured',{ascending:false}).order('rating',{ascending:false})
      .range(safeOffset,safeOffset+safeLimit-1)
    if (category) q=q.eq('category',category)
    if (region)   q=q.ilike('region',region)
    if (featured==='true') q=q.eq('featured',true)
    if (verified==='true') q=q.eq('verified',true)
    const {data,error,count}=await q
    if (error) return res.status(500).json({error:error.message})
    res.setHeader('Cache-Control','s-maxage=60, stale-while-revalidate=300')
    return res.status(200).json({businesses:data||[],total:count||0})
  }

  if (req.method === 'POST') {
    const ip=(req.headers['x-forwarded-for']||'').split(',')[0].trim()||'unknown'
    if (!checkPostRate(ip)) return res.status(429).json({error:'Too many submissions. Please wait before trying again.'})
    const {name,category,location,email,phone,website,tags,description,youtube_url,linkedin_url,twitter_url,instagram_url,facebook_url}=req.body||{}
    const v=validateBusinessForm({name,category,location,email,phone,website,description})
    if (!v.valid) return res.status(400).json({error:'Validation failed',details:v.errors})
    // Validate social URLs — platform-specific
    const sv=validateBusinessSocialFields({website,youtube_url,linkedin_url,twitter_url,instagram_url,facebook_url})
    if (!sv.valid) return res.status(400).json({error:'Validation failed',details:sv.errors})
    const cleanTags=Array.isArray(tags)?tags.map(t=>String(t).trim()).filter(Boolean).slice(0,20):String(tags||'').split(',').map(t=>t.trim()).filter(Boolean).slice(0,20)
    // Normalise URLs — ensure https:// prefix
    function normaliseUrl(u) { if(!u||!String(u).trim()) return null; const w=String(u).trim(); return w.startsWith('http')?w:`https://${w}` }
    const cleanWebsite=normaliseUrl(website)
    const db=getAdminClient()
    const {data:existing}=await db.from('businesses').select('id,status').ilike('name',String(name).trim()).eq('email',String(email).trim().toLowerCase()).maybeSingle()
    if (existing) {
      if (existing.status==='pending_review') return res.status(409).json({error:'A listing for this business is already pending review.'})
      if (existing.status==='approved') return res.status(409).json({error:'This business already has an approved listing in the directory.'})
    }
    const {data,error}=await db.from('businesses').insert({
      name:String(name).trim().slice(0,150), category,
      location:String(location).trim().slice(0,200),
      email:String(email).trim().toLowerCase(),
      phone:phone?String(phone).trim().slice(0,30):null,
      website:     cleanWebsite,
      youtube_url:   normaliseUrl(youtube_url),
      linkedin_url:  normaliseUrl(linkedin_url),
      twitter_url:   normaliseUrl(twitter_url),
      instagram_url: normaliseUrl(instagram_url),
      facebook_url:  normaliseUrl(facebook_url),
      tags:cleanTags,
      description:description?String(description).trim().slice(0,2000):null,
      status:'pending_review', featured:false, verified:false, claimed:false, rating:0, review_count:0
    }).select('id,name,slug,category,location,status,created_at').single()
    if (error) return res.status(500).json({error:error.message})

    // Mark step_listing done if submitter has a profile (non-blocking)
    db.from('profiles').select('id').eq('email', String(email).trim().toLowerCase()).maybeSingle()
      .then(({ data: profile }) => {
        if (profile?.id) {
          db.from('onboarding_progress')
            .update({ step_listing: true, updated_at: new Date().toISOString() })
            .eq('user_id', profile.id)
            .catch(() => {})
        }
      }).catch(() => {})

    return res.status(201).json({business:data,message:"Your listing has been submitted for review. We'll have it live within 24 hours."})
  }

  return res.status(405).json({error:'Method not allowed'})
}
