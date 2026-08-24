// lib/validate.js
// Single source of truth for all validation rules.
// Used by API routes (server-side) and referenced by components (client-side).
// NEVER import from browser code — this file is safe to use anywhere.

// ── Constants ────────────────────────────────────────────────
export const VALID_CATEGORIES = ['recycler','mould','supplier','3dprint','waste','manufacturer']

export const CATEGORY_LABELS = {
  recycler: 'Plastic Recycler',
  mould: 'Mould Maker',
  supplier: 'Raw Material Supplier',
  '3dprint': '3D Printing',
  waste: 'Waste Collector',
  manufacturer: 'Manufacturer'
}

// ── Primitives ───────────────────────────────────────────────
export const validateEmail = e =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e||'').trim()) && String(e||'').trim().length <= 254

export const validateRequired = (v, min=1, max=Infinity) => {
  const s = String(v||'').trim()
  return s.length >= min && s.length <= max
}

export const validateCategory = c => VALID_CATEGORIES.includes(String(c||''))

export const validateUUID = u =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(u||''))

export const validateUrl = u => {
  if (!u) return true // optional
  try { const url = new URL(u.startsWith('http') ? u : `https://${u}`); return ['http:','https:'].includes(url.protocol) }
  catch { return false }
}

export const validatePhone = p => {
  if (!p) return true // optional
  return /^[\d\s\+\-\(\)]{7,20}$/.test(String(p).trim())
}

// ── Business form ────────────────────────────────────────────
export function validateBusinessForm({ name, category, location, email, phone, website, description }) {
  const errors = []
  // Required fields
  if (!validateRequired(name, 2, 150))
    errors.push('name: must be between 2 and 150 characters')
  if (!validateCategory(category))
    errors.push(`category: must be one of ${VALID_CATEGORIES.join(', ')}`)
  if (!validateRequired(location, 3, 200))
    errors.push('location: must be between 3 and 200 characters')
  if (!validateEmail(email))
    errors.push('email: must be a valid email address')
  // Optional fields
  if (phone && !validatePhone(phone))
    errors.push('phone: must be a valid phone number (7-20 digits)')
  if (website && !validateUrl(website))
    errors.push('website: must be a valid URL')
  if (description && String(description).length > 2000)
    errors.push('description: must be 2000 characters or fewer')
  return errors.length ? { valid:false, errors } : { valid:true }
}

// ── Enquiry form ─────────────────────────────────────────────
export function validateEnquiryForm({ businessId, senderName, senderEmail, message }) {
  const errors = []
  if (!validateUUID(businessId))    errors.push('businessId: must be a valid UUID')
  if (!validateRequired(senderName, 2, 100)) errors.push('senderName: must be between 2 and 100 characters')
  if (!validateEmail(senderEmail))  errors.push('senderEmail: must be a valid email address')
  if (!validateRequired(message, 10, 5000)) errors.push('message: must be between 10 and 5000 characters')
  return errors.length ? { valid:false, errors } : { valid:true }
}

// ── Claim form ───────────────────────────────────────────────
export function validateClaimForm({ businessId, requesterName, requesterEmail }) {
  const errors = []
  if (!validateUUID(businessId))        errors.push('businessId: must be a valid UUID')
  if (!validateRequired(requesterName, 2, 100)) errors.push('requesterName: must be between 2 and 100 characters')
  if (!validateEmail(requesterEmail))   errors.push('requesterEmail: must be a valid email address')
  return errors.length ? { valid:false, errors } : { valid:true }
}

// ── Social URL validators ─────────────────────────────────────
// Each validates that the URL is actually for the correct platform.
// All are optional — return true if empty.

export const validateYouTubeUrl = u => {
  if (!u || !String(u).trim()) return true
  try {
    const url = new URL(u.startsWith('http') ? u : `https://${u}`)
    return ['youtube.com','www.youtube.com','youtu.be','m.youtube.com'].includes(url.hostname)
  } catch { return false }
}

export const validateLinkedInUrl = u => {
  if (!u || !String(u).trim()) return true
  try {
    const url = new URL(u.startsWith('http') ? u : `https://${u}`)
    return ['linkedin.com','www.linkedin.com'].includes(url.hostname)
  } catch { return false }
}

export const validateTwitterUrl = u => {
  if (!u || !String(u).trim()) return true
  try {
    const url = new URL(u.startsWith('http') ? u : `https://${u}`)
    return ['twitter.com','www.twitter.com','x.com','www.x.com'].includes(url.hostname)
  } catch { return false }
}

export const validateInstagramUrl = u => {
  if (!u || !String(u).trim()) return true
  try {
    const url = new URL(u.startsWith('http') ? u : `https://${u}`)
    return ['instagram.com','www.instagram.com'].includes(url.hostname)
  } catch { return false }
}

export const validateFacebookUrl = u => {
  if (!u || !String(u).trim()) return true
  try {
    const url = new URL(u.startsWith('http') ? u : `https://${u}`)
    return ['facebook.com','www.facebook.com','fb.com','www.fb.com'].includes(url.hostname)
  } catch { return false }
}

// ── Business social form validation ──────────────────────────
export function validateBusinessSocialFields({ website, youtube_url, linkedin_url, twitter_url, instagram_url, facebook_url }) {
  const errors = []
  if (website       && !validateUrl(website))           errors.push('website: must be a valid URL')
  if (youtube_url   && !validateYouTubeUrl(youtube_url))   errors.push('youtube_url: must be a valid YouTube URL (youtube.com or youtu.be)')
  if (linkedin_url  && !validateLinkedInUrl(linkedin_url))  errors.push('linkedin_url: must be a valid LinkedIn URL (linkedin.com)')
  if (twitter_url   && !validateTwitterUrl(twitter_url))   errors.push('twitter_url: must be a valid Twitter/X URL (twitter.com or x.com)')
  if (instagram_url && !validateInstagramUrl(instagram_url)) errors.push('instagram_url: must be a valid Instagram URL (instagram.com)')
  if (facebook_url  && !validateFacebookUrl(facebook_url))  errors.push('facebook_url: must be a valid Facebook URL (facebook.com)')
  return errors.length ? { valid:false, errors } : { valid:true }
}