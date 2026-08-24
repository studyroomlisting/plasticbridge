// pages/api/enquiries.js
// POST — submit enquiry (public, rate-limited)
// GET  — fetch enquiries for a business (auth + owner only)
// Sends professional branded HTML emails to owner + sender via Resend
import { supabase, getAdminClient } from '../../lib/supabase'
import { validateEnquiryForm } from '../../lib/validate'

function escHtml(str) {
  return String(str||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;')
}

const enquiryRateMap = new Map()
function checkEnquiryRate(ip) {
  const now = Date.now()
  const entry = enquiryRateMap.get(ip)||{count:0,start:now}
  if (now-entry.start>3600000) { enquiryRateMap.set(ip,{count:1,start:now}); return true }
  if (entry.count>=5) return false
  enquiryRateMap.set(ip,{...entry,count:entry.count+1}); return true
}

const VALID_SERVICE_TYPES = ['general','quote','partnership','compliance','technical','other']

function emailWrapper(content) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f4f7f4;font-family:'Helvetica Neue',Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f7f4;padding:40px 20px"><tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 20px rgba(0,0,0,0.08)">
  <tr><td style="background:#1B4332;padding:28px 36px">
    <table width="100%"><tr>
      <td><span style="font-size:22px;font-weight:900;color:#ffffff;letter-spacing:-0.5px">Plastic<span style="color:#74C69D">Bridge</span></span></td>
      <td align="right"><span style="font-size:11px;color:rgba(255,255,255,0.6);text-transform:uppercase;letter-spacing:1px">UK Plastic Industry Platform</span></td>
    </tr></table>
  </td></tr>
  <tr><td style="padding:36px">${content}</td></tr>
  <tr><td style="background:#f8faf8;padding:20px 36px;border-top:1px solid #e8ede8">
    <p style="margin:0;font-size:12px;color:#888;line-height:1.6">PlasticBridge Ltd · UK Plastic Circular Economy Platform<br>
    <a href="https://plasticbridge.co.uk" style="color:#1B4332">plasticbridge.co.uk</a> ·
    <a href="https://plasticbridge.co.uk/privacy" style="color:#888">Privacy Policy</a> ·
    <a href="https://plasticbridge.co.uk/terms" style="color:#888">Terms of Service</a></p>
  </td></tr>
</table></td></tr></table></body></html>`
}

async function sendOwnerEmail(resend, fromEmail, business, enquiry) {
  const content = `
    <h2 style="margin:0 0 6px;font-size:22px;font-weight:800;color:#1A1A1A">New enquiry received</h2>
    <p style="margin:0 0 24px;font-size:14px;color:#888">Someone is interested in <strong>${escHtml(business.name)}</strong> via PlasticBridge</p>
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f7f4;border-radius:10px;padding:20px;margin-bottom:24px"><tr><td>
      <table width="100%" cellpadding="0" cellspacing="4">
        <tr><td colspan="2" style="font-size:12px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:0.8px;padding-bottom:12px">ENQUIRY DETAILS</td></tr>
        <tr><td width="120" style="font-size:13px;color:#888;padding:4px 0">From</td><td style="font-size:13px;color:#1A1A1A;font-weight:600">${escHtml(enquiry.sender_name)}</td></tr>
        <tr><td style="font-size:13px;color:#888;padding:4px 0">Email</td><td style="font-size:13px"><a href="mailto:${escHtml(enquiry.sender_email)}" style="color:#1B4332">${escHtml(enquiry.sender_email)}</a></td></tr>
        ${enquiry.sender_company?`<tr><td style="font-size:13px;color:#888;padding:4px 0">Company</td><td style="font-size:13px;color:#1A1A1A">${escHtml(enquiry.sender_company)}</td></tr>`:''}
        ${enquiry.service_type?`<tr><td style="font-size:13px;color:#888;padding:4px 0">Type</td><td style="font-size:13px;color:#1A1A1A;text-transform:capitalize">${escHtml(enquiry.service_type)}</td></tr>`:''}
      </table>
    </td></tr></table>
    <p style="margin:0 0 8px;font-size:12px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:0.8px">MESSAGE</p>
    <div style="background:#fff;border:1px solid #e2eae2;border-left:4px solid #1B4332;border-radius:0 8px 8px 0;padding:16px 20px;margin-bottom:28px">
      <p style="margin:0;font-size:14px;color:#3A4A3A;line-height:1.8;white-space:pre-wrap">${escHtml(enquiry.message)}</p>
    </div>
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px"><tr><td>
      <a href="mailto:${escHtml(enquiry.sender_email)}?subject=Re: Your enquiry about ${encodeURIComponent(business.name)}&body=Hi ${escHtml(enquiry.sender_name)},%0D%0A%0D%0AThank you for your enquiry about ${escHtml(business.name)}.%0D%0A%0D%0A"
        style="display:inline-block;background:#1B4332;color:#ffffff;font-size:14px;font-weight:600;padding:13px 28px;border-radius:8px;text-decoration:none">Reply to this enquiry →</a>
    </td></tr></table>
    <p style="margin:0;font-size:13px;color:#888;line-height:1.6">View all enquiries in your <a href="https://plasticbridge.co.uk/dashboard" style="color:#1B4332">dashboard</a>.</p>`
  await resend.emails.send({ from:fromEmail, to:business.email, subject:`New enquiry from ${enquiry.sender_name} — PlasticBridge`, html:emailWrapper(content), reply_to:enquiry.sender_email })
}

async function sendSenderConfirmation(resend, fromEmail, business, enquiry) {
  const content = `
    <h2 style="margin:0 0 6px;font-size:22px;font-weight:800;color:#1A1A1A">Enquiry sent!</h2>
    <p style="margin:0 0 24px;font-size:14px;color:#888">Your message has been delivered to <strong>${escHtml(business.name)}</strong></p>
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#EAF3DE;border-radius:10px;padding:20px;margin-bottom:24px"><tr><td>
      <p style="margin:0 0 6px;font-size:13px;font-weight:600;color:#1B4332">✓ Your enquiry has been delivered</p>
      <p style="margin:0;font-size:13px;color:#27500A;line-height:1.6">${escHtml(business.name)} has been notified and will reply to <strong>${escHtml(enquiry.sender_email)}</strong></p>
    </td></tr></table>
    <p style="margin:0 0 8px;font-size:12px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:0.8px">YOUR MESSAGE</p>
    <div style="background:#f4f7f4;border-radius:8px;padding:16px 20px;margin-bottom:24px">
      <p style="margin:0;font-size:14px;color:#3A4A3A;line-height:1.8;white-space:pre-wrap">${escHtml(enquiry.message)}</p>
    </div>
    <p style="margin:0 0 12px;font-size:12px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:0.8px">WHAT HAPPENS NEXT</p>
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px">
      ${['The business will reply directly to your email address','Most businesses respond within 1–2 business days','You can also browse similar businesses on PlasticBridge'].map((step,i)=>`
      <tr><td width="28" valign="top" style="padding:4px 8px 4px 0"><div style="width:20px;height:20px;background:#1B4332;border-radius:50%;text-align:center;line-height:20px;font-size:11px;font-weight:700;color:#fff">${i+1}</div></td>
      <td style="font-size:13.5px;color:#3A4A3A;padding:4px 0;line-height:1.5">${step}</td></tr>`).join('')}
    </table>
    <a href="https://plasticbridge.co.uk/directory" style="display:inline-block;background:#1B4332;color:#ffffff;font-size:14px;font-weight:600;padding:13px 28px;border-radius:8px;text-decoration:none;margin-bottom:16px">Browse more businesses →</a>
    <p style="margin:16px 0 0;font-size:13px;color:#888;line-height:1.6">Sent to: <strong>${escHtml(business.name)}</strong><br>Location: ${escHtml(business.location||'')}</p>`
  await resend.emails.send({ from:fromEmail, to:enquiry.sender_email, subject:`Your enquiry to ${business.name} has been sent — PlasticBridge`, html:emailWrapper(content), reply_to:fromEmail })
}

async function sendEnquiryEmails(business, enquiry) {
  if (!process.env.RESEND_API_KEY) return { sent:false, reason:'Resend not configured' }
  if (!business.email) return { sent:false, reason:'Business has no email' }
  try {
    const { Resend } = await import('resend')
    const resend = new Resend(process.env.RESEND_API_KEY)
    const fromEmail = process.env.RESEND_FROM_EMAIL||'enquiries@plasticbridge.co.uk'
    await sendOwnerEmail(resend, fromEmail, business, enquiry)
    try { await sendSenderConfirmation(resend, fromEmail, business, enquiry) } catch(e) { console.error('Sender confirmation failed:',e.message) }
    return { sent:true, bothEmails:true }
  } catch(e) { console.error('Enquiry email failed:',e.message); return { sent:false, reason:e.message } }
}

export default async function handler(req, res) {
  if (req.method === 'POST') {
    const ip = (req.headers['x-forwarded-for']||'').split(',')[0].trim()||req.socket?.remoteAddress||'unknown'
    if (!checkEnquiryRate(ip)) return res.status(429).json({ error:'Too many enquiries. Please wait before sending another.' })
    const { businessId, senderName, senderEmail, senderCompany, message, serviceType } = req.body||{}
    const v = validateEnquiryForm({ businessId, senderName, senderEmail, message })
    if (!v.valid) return res.status(400).json({ error:'Validation failed', details:v.errors })
    if (serviceType && !VALID_SERVICE_TYPES.includes(serviceType)) return res.status(400).json({ error:`serviceType must be one of: ${VALID_SERVICE_TYPES.join(', ')}` })
    const { data: business } = await supabase.from('businesses').select('id,name,email,location,status').eq('id',businessId).single()
    if (!business) return res.status(404).json({ error:'Business not found' })
    if (business.status!=='approved') return res.status(400).json({ error:'Enquiries can only be sent to approved listings' })
    const db = getAdminClient()
    const { data: enquiry, error } = await db.from('enquiries').insert({
      business_id: businessId,
      sender_name: String(senderName).trim().slice(0,100),
      sender_email: String(senderEmail).trim().toLowerCase().slice(0,254),
      sender_company: senderCompany?String(senderCompany).trim().slice(0,200):null,
      message: String(message).trim().slice(0,5000),
      service_type: serviceType||null,
      status: 'new'
    }).select().single()
    if (error) return res.status(500).json({ error:error.message })
    // Mark step_enquiry (non-blocking)
    db.from('profiles').select('id').eq('email',enquiry.sender_email).maybeSingle()
      .then(({ data:profile }) => { if (profile?.id) db.from('onboarding_progress').update({ step_enquiry:true, updated_at:new Date().toISOString() }).eq('user_id',profile.id).catch(()=>{}) }).catch(()=>{})
    const emailResult = await sendEnquiryEmails(business, enquiry)
    return res.status(201).json({ enquiry, emailSent:emailResult.sent, bothEmails:emailResult.bothEmails||false, message:'Enquiry sent successfully.' })
  }

  if (req.method === 'GET') {
    const token = (req.headers.authorization||'').replace('Bearer ','').trim()
    if (!token) return res.status(401).json({ error:'Not authenticated' })
    const { data:{ user }, error:authErr } = await supabase.auth.getUser(token)
    if (authErr||!user) return res.status(401).json({ error:'Invalid or expired session' })
    const { businessId } = req.query
    if (!businessId) return res.status(400).json({ error:'businessId is required' })
    const db = getAdminClient()
    const { data:business } = await db.from('businesses').select('id,claimed_by').eq('id',businessId).single()
    if (!business) return res.status(404).json({ error:'Business not found' })
    if (business.claimed_by!==user.id) return res.status(403).json({ error:'Not authorised to view these enquiries' })
    const { data, error } = await db.from('enquiries').select('*').eq('business_id',businessId).order('created_at',{ ascending:false })
    if (error) return res.status(500).json({ error:error.message })
    return res.status(200).json({ enquiries:data||[] })
  }

  return res.status(405).json({ error:'Method not allowed' })
}
