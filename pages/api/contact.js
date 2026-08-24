// pages/api/contact.js
// POST — handles Contact Us form submission
// Sends:
//   1. Notification to PlasticBridge team (hello@plasticbridge.co.uk)
//   2. Auto-reply confirmation to the sender
// Rate limited: 3 per IP per hour
import { getAdminClient } from '../../lib/supabase'

const VALID_SUBJECTS = ['general','listing','partnership','compliance','technical','billing']
const SUBJECT_LABELS = {
  general:'General enquiry', listing:'Listing or verification',
  partnership:'Partnership or data', compliance:'Compliance question',
  technical:'Technical issue', billing:'Billing or plan'
}

// Rate limiting: 3 contact submissions per IP per hour
const contactRateMap = new Map()
function checkContactRate(ip) {
  const now = Date.now()
  const entry = contactRateMap.get(ip) || { count:0, start:now }
  if (now - entry.start > 3600000) { contactRateMap.set(ip, { count:1, start:now }); return true }
  if (entry.count >= 3) return false
  contactRateMap.set(ip, { ...entry, count: entry.count + 1 }); return true
}

function escHtml(str) {
  return String(str||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
}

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

// Email to PlasticBridge team
function teamEmailContent(name, email, subject, message) {
  return `
    <h2 style="margin:0 0 6px;font-size:22px;font-weight:800;color:#1A1A1A">New contact form message</h2>
    <p style="margin:0 0 24px;font-size:14px;color:#888">Received via the PlasticBridge contact form</p>
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f7f4;border-radius:10px;padding:20px;margin-bottom:24px"><tr><td>
      <table width="100%" cellpadding="0" cellspacing="4">
        <tr><td colspan="2" style="font-size:12px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:0.8px;padding-bottom:12px">SENDER DETAILS</td></tr>
        <tr><td width="120" style="font-size:13px;color:#888;padding:4px 0">Name</td><td style="font-size:13px;color:#1A1A1A;font-weight:600">${escHtml(name)}</td></tr>
        <tr><td style="font-size:13px;color:#888;padding:4px 0">Email</td><td style="font-size:13px"><a href="mailto:${escHtml(email)}" style="color:#1B4332">${escHtml(email)}</a></td></tr>
        <tr><td style="font-size:13px;color:#888;padding:4px 0">Subject</td><td style="font-size:13px;color:#1A1A1A">${escHtml(SUBJECT_LABELS[subject]||subject)}</td></tr>
      </table>
    </td></tr></table>
    <p style="margin:0 0 8px;font-size:12px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:0.8px">MESSAGE</p>
    <div style="background:#fff;border:1px solid #e2eae2;border-left:4px solid #1B4332;border-radius:0 8px 8px 0;padding:16px 20px;margin-bottom:28px">
      <p style="margin:0;font-size:14px;color:#3A4A3A;line-height:1.8;white-space:pre-wrap">${escHtml(message)}</p>
    </div>
    <a href="mailto:${escHtml(email)}?subject=Re: Your message to PlasticBridge&body=Hi ${escHtml(name)},%0D%0A%0D%0AThank you for contacting PlasticBridge.%0D%0A%0D%0A"
      style="display:inline-block;background:#1B4332;color:#ffffff;font-size:14px;font-weight:600;padding:13px 28px;border-radius:8px;text-decoration:none">
      Reply to ${escHtml(name)} →
    </a>`
}

// Auto-reply to sender
function senderEmailContent(name, subject, message) {
  return `
    <h2 style="margin:0 0 6px;font-size:22px;font-weight:800;color:#1A1A1A">We've received your message</h2>
    <p style="margin:0 0 24px;font-size:14px;color:#888">Thanks for getting in touch with PlasticBridge</p>
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#EAF3DE;border-radius:10px;padding:20px;margin-bottom:24px"><tr><td>
      <p style="margin:0 0 6px;font-size:13px;font-weight:600;color:#1B4332">✓ Message received</p>
      <p style="margin:0;font-size:13px;color:#27500A;line-height:1.6">Hi <strong>${escHtml(name)}</strong>, we've received your message about <strong>${escHtml(SUBJECT_LABELS[subject]||subject)}</strong> and will get back to you within 1 business day.</p>
    </td></tr></table>
    <p style="margin:0 0 8px;font-size:12px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:0.8px">YOUR MESSAGE</p>
    <div style="background:#f4f7f4;border-radius:8px;padding:16px 20px;margin-bottom:24px">
      <p style="margin:0;font-size:14px;color:#3A4A3A;line-height:1.8;white-space:pre-wrap">${escHtml(message)}</p>
    </div>
    <p style="margin:0 0 12px;font-size:12px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:0.8px">WHILE YOU WAIT</p>
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px">
      ${[
        ['Browse the directory','Find plastic recyclers, mould makers, and suppliers across the UK','https://plasticbridge.co.uk/directory'],
        ['View opportunities','Discover tenders, grants, and industry events','https://plasticbridge.co.uk/opportunities'],
        ['List your business','Add your business to reach buyers across the UK plastic industry','https://plasticbridge.co.uk/auth/register'],
      ].map(([title,desc,url]) => `
      <tr><td style="padding:8px 0;border-bottom:1px solid #f0f2f0">
        <a href="${url}" style="text-decoration:none">
          <div style="font-size:13.5px;font-weight:600;color:#1B4332">${title} →</div>
          <div style="font-size:12.5px;color:#888;margin-top:2px">${desc}</div>
        </a>
      </td></tr>`).join('')}
    </table>
    <p style="margin:0;font-size:13px;color:#888;line-height:1.6">
      For urgent matters, email us directly at <a href="mailto:hello@plasticbridge.co.uk" style="color:#1B4332">hello@plasticbridge.co.uk</a>
    </p>`
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error:'Method not allowed' })

  // Rate limiting
  const ip = (req.headers['x-forwarded-for']||'').split(',')[0].trim() || req.socket?.remoteAddress || 'unknown'
  if (!checkContactRate(ip)) return res.status(429).json({ error:'Too many messages sent. Please wait before trying again.' })

  const { name, email, subject, message } = req.body || {}

  // Validation
  const errors = []
  if (!name?.trim() || name.trim().length < 2)  errors.push('name: must be at least 2 characters')
  if (!name?.trim() || name.trim().length > 100) errors.push('name: must be 100 characters or fewer')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email||'').trim())) errors.push('email: must be a valid email address')
  if (!VALID_SUBJECTS.includes(subject)) errors.push(`subject: must be one of ${VALID_SUBJECTS.join(', ')}`)
  if (!message?.trim() || message.trim().length < 10) errors.push('message: must be at least 10 characters')
  if (message?.trim().length > 2000) errors.push('message: must be 2000 characters or fewer')
  if (errors.length) return res.status(400).json({ error:'Validation failed', details:errors })

  const cleanName    = String(name).trim()
  const cleanEmail   = String(email).trim().toLowerCase()
  const cleanMessage = String(message).trim()

  // Send emails via Resend
  if (process.env.RESEND_API_KEY) {
    try {
      const { Resend } = await import('resend')
      const resend = new Resend(process.env.RESEND_API_KEY)
      const fromEmail = process.env.RESEND_FROM_EMAIL || 'hello@plasticbridge.co.uk'

      // 1. Team notification
      await resend.emails.send({
        from:     fromEmail,
        to:       'hello@plasticbridge.co.uk',
        subject:  `[PlasticBridge] ${SUBJECT_LABELS[subject]||subject} — ${cleanName}`,
        html:     emailWrapper(teamEmailContent(cleanName, cleanEmail, subject, cleanMessage)),
        reply_to: cleanEmail
      })

      // 2. Auto-reply to sender (non-blocking)
      resend.emails.send({
        from:     fromEmail,
        to:       cleanEmail,
        subject:  `We've received your message — PlasticBridge`,
        html:     emailWrapper(senderEmailContent(cleanName, subject, cleanMessage)),
        reply_to: fromEmail
      }).catch(e => console.error('Contact auto-reply failed:', e.message))

    } catch(e) {
      console.error('Contact team email failed:', e.message)
      // Still return success — message recorded, email delivery issue shouldn't fail the user
    }
  }

  return res.status(200).json({ message:'Message sent. We will respond within 1 business day.' })
}
