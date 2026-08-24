// lib/emails.js
// Shared branded HTML email templates for all transactional emails.
// All emails use the same PlasticBridge design system.
// SECURITY: All user content passed through escHtml() before insertion.

export function escHtml(str) {
  return String(str||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;')
}

export function emailWrapper(content) {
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

// ── Reusable blocks ───────────────────────────────────────────
export function greenBox(heading, body) {
  return `<table width="100%" cellpadding="0" cellspacing="0" style="background:#EAF3DE;border-radius:10px;padding:20px;margin-bottom:24px"><tr><td>
    <p style="margin:0 0 6px;font-size:13px;font-weight:600;color:#1B4332">✓ ${escHtml(heading)}</p>
    <p style="margin:0;font-size:13px;color:#27500A;line-height:1.6">${body}</p>
  </td></tr></table>`
}

export function redBox(heading, body) {
  return `<table width="100%" cellpadding="0" cellspacing="0" style="background:#FCEBEB;border-radius:10px;padding:20px;margin-bottom:24px"><tr><td>
    <p style="margin:0 0 6px;font-size:13px;font-weight:600;color:#A32D2D">✗ ${escHtml(heading)}</p>
    <p style="margin:0;font-size:13px;color:#A32D2D;line-height:1.6">${body}</p>
  </td></tr></table>`
}

export function amberBox(heading, body) {
  return `<table width="100%" cellpadding="0" cellspacing="0" style="background:#FAEEDA;border-radius:10px;padding:20px;margin-bottom:24px"><tr><td>
    <p style="margin:0 0 6px;font-size:13px;font-weight:600;color:#854F0B">ℹ ${escHtml(heading)}</p>
    <p style="margin:0;font-size:13px;color:#854F0B;line-height:1.6">${body}</p>
  </td></tr></table>`
}

export function ctaButton(label, href) {
  return `<table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px"><tr><td>
    <a href="${href}" style="display:inline-block;background:#1B4332;color:#ffffff;font-size:14px;font-weight:600;padding:13px 28px;border-radius:8px;text-decoration:none">${escHtml(label)}</a>
  </td></tr></table>`
}

// ── Claim submitted — confirmation to claimant ────────────────
export function claimSubmittedEmail(business, requesterName) {
  return emailWrapper(`
    <h2 style="margin:0 0 6px;font-size:22px;font-weight:800;color:#1A1A1A">Claim request received</h2>
    <p style="margin:0 0 24px;font-size:14px;color:#888">Your ownership claim for <strong>${escHtml(business.name)}</strong> is being reviewed</p>
    ${greenBox('Claim submitted successfully', `Hi <strong>${escHtml(requesterName)}</strong>, we've received your claim for <strong>${escHtml(business.name)}</strong> and our team will verify it within 1 business day.`)}
    <p style="margin:0 0 12px;font-size:12px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:0.8px">WHAT HAPPENS NEXT</p>
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px">
      ${['Our team verifies your ownership claim (within 1 business day)','You receive a confirmation email when approved','Sign in to manage your listing, respond to enquiries, and access AI insights'].map((s,i)=>`
      <tr><td width="28" valign="top" style="padding:4px 8px 4px 0"><div style="width:20px;height:20px;background:#1B4332;border-radius:50%;text-align:center;line-height:20px;font-size:11px;font-weight:700;color:#fff">${i+1}</div></td>
      <td style="font-size:13.5px;color:#3A4A3A;padding:4px 0;line-height:1.5">${s}</td></tr>`).join('')}
    </table>
    ${ctaButton('Browse PlasticBridge →', 'https://plasticbridge.co.uk/directory')}
    <p style="margin:0;font-size:13px;color:#888;line-height:1.6">If you have questions, contact us at <a href="mailto:hello@plasticbridge.co.uk" style="color:#1B4332">hello@plasticbridge.co.uk</a></p>
  `)
}

// ── Claim approved — magic link to new owner ─────────────────
export function claimApprovedEmail(business, ownerName) {
  return emailWrapper(`
    <h2 style="margin:0 0 6px;font-size:22px;font-weight:800;color:#1A1A1A">Your claim has been approved!</h2>
    <p style="margin:0 0 24px;font-size:14px;color:#888">You now own <strong>${escHtml(business.name)}</strong> on PlasticBridge</p>
    ${greenBox('Ownership confirmed', `Hi <strong>${escHtml(ownerName)}</strong>, you've been verified as the owner of <strong>${escHtml(business.name)}</strong>. Click the button below to sign in to your dashboard.`)}
    <p style="margin:0 0 8px;font-size:14px;color:#3A4A3A;line-height:1.7">From your dashboard you can:</p>
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px">
      ${['Respond to buyer enquiries','Upload photos of your facility','Edit your listing details and social links','Access AI-powered market intelligence'].map(s=>`
      <tr><td style="padding:5px 0"><span style="font-size:13.5px;color:#3A4A3A">✓ ${s}</span></td></tr>`).join('')}
    </table>
    ${ctaButton('Go to my dashboard →', 'https://plasticbridge.co.uk/dashboard')}
    <p style="margin:0;font-size:13px;color:#888;line-height:1.6">A login link will be sent to your email address. It expires in 1 hour.</p>
  `)
}

// ── Claim rejected ────────────────────────────────────────────
export function claimRejectedEmail(business, requesterName, reason) {
  return emailWrapper(`
    <h2 style="margin:0 0 6px;font-size:22px;font-weight:800;color:#1A1A1A">Claim request not approved</h2>
    <p style="margin:0 0 24px;font-size:14px;color:#888">Your ownership claim for <strong>${escHtml(business.name)}</strong></p>
    ${redBox('Claim not approved', `Hi <strong>${escHtml(requesterName)}</strong>, unfortunately we were unable to verify your ownership of <strong>${escHtml(business.name)}</strong>.`)}
    ${reason ? `<p style="margin:0 0 8px;font-size:12px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:0.8px">REASON</p>
    <div style="background:#f4f7f4;border-radius:8px;padding:14px 18px;margin-bottom:24px"><p style="margin:0;font-size:13.5px;color:#3A4A3A;line-height:1.7">${escHtml(reason)}</p></div>` : ''}
    <p style="margin:0 0 16px;font-size:13.5px;color:#3A4A3A;line-height:1.7">If you believe this is incorrect, please contact us with proof of ownership (company registration, business email address, or other documentation).</p>
    ${ctaButton('Contact support →', 'https://plasticbridge.co.uk/contact')}
    <p style="margin:0;font-size:13px;color:#888;line-height:1.6">Email us at <a href="mailto:verify@plasticbridge.co.uk" style="color:#1B4332">verify@plasticbridge.co.uk</a></p>
  `)
}

// ── Listing approved ──────────────────────────────────────────
export function listingApprovedEmail(business, ownerEmail) {
  return emailWrapper(`
    <h2 style="margin:0 0 6px;font-size:22px;font-weight:800;color:#1A1A1A">Your listing is live!</h2>
    <p style="margin:0 0 24px;font-size:14px;color:#888"><strong>${escHtml(business.name)}</strong> is now visible to buyers across the UK plastic industry</p>
    ${greenBox('Listing approved and live', `<strong>${escHtml(business.name)}</strong> has been reviewed and approved. Buyers can now find and contact you through PlasticBridge.`)}
    <p style="margin:0 0 12px;font-size:12px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:0.8px">NEXT STEPS TO MAXIMISE VISIBILITY</p>
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px">
      ${['Claim your listing to access the owner dashboard','Add photos of your facility and equipment','Complete your profile with social links and detailed description','Respond to enquiries quickly to improve your ranking'].map((s,i)=>`
      <tr><td width="28" valign="top" style="padding:4px 8px 4px 0"><div style="width:20px;height:20px;background:#1B4332;border-radius:50%;text-align:center;line-height:20px;font-size:11px;font-weight:700;color:#fff">${i+1}</div></td>
      <td style="font-size:13.5px;color:#3A4A3A;padding:4px 0;line-height:1.5">${s}</td></tr>`).join('')}
    </table>
    ${ctaButton('View my listing →', `https://plasticbridge.co.uk/business/${escHtml(business.slug||business.id)}`)}
    <p style="margin:0;font-size:13px;color:#888;line-height:1.6">To claim ownership and access your dashboard, find your listing and click "Is this your business? Claim it."</p>
  `)
}

// ── Listing rejected ──────────────────────────────────────────
export function listingRejectedEmail(business, reason) {
  return emailWrapper(`
    <h2 style="margin:0 0 6px;font-size:22px;font-weight:800;color:#1A1A1A">Listing not approved</h2>
    <p style="margin:0 0 24px;font-size:14px;color:#888">Your submission for <strong>${escHtml(business.name)}</strong></p>
    ${redBox('Listing not approved', `Your listing for <strong>${escHtml(business.name)}</strong> could not be approved at this time.`)}
    ${reason ? `<p style="margin:0 0 8px;font-size:12px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:0.8px">REASON</p>
    <div style="background:#f4f7f4;border-radius:8px;padding:14px 18px;margin-bottom:24px"><p style="margin:0;font-size:13.5px;color:#3A4A3A;line-height:1.7">${escHtml(reason)}</p></div>` : ''}
    <p style="margin:0 0 16px;font-size:13.5px;color:#3A4A3A;line-height:1.7">You can resubmit your listing after addressing the reason above, or contact our team if you have questions.</p>
    ${ctaButton('Submit again →', 'https://plasticbridge.co.uk/auth/register')}
    ${ctaButton('Contact support →', 'https://plasticbridge.co.uk/contact')}
  `)
}

// ── Review approved — notify business owner ───────────────────
export function reviewApprovedEmail(business, review) {
  const stars = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating)
  return emailWrapper(`
    <h2 style="margin:0 0 6px;font-size:22px;font-weight:800;color:#1A1A1A">New review published</h2>
    <p style="margin:0 0 24px;font-size:14px;color:#888">A review for <strong>${escHtml(business.name)}</strong> has been approved</p>
    ${greenBox('Review published', `A ${review.rating}-star review has been approved and is now visible on your listing.`)}
    <div style="background:#f4f7f4;border-radius:10px;padding:20px;margin-bottom:24px">
      <div style="font-size:22px;color:#D4A843;margin-bottom:8px;letter-spacing:2px">${stars}</div>
      <div style="font-size:13px;font-weight:600;color:#1A1A1A;margin-bottom:4px">${escHtml(review.reviewer_name)}</div>
      <p style="margin:0;font-size:13.5px;color:#3A4A3A;line-height:1.7;white-space:pre-wrap">${escHtml(review.body)}</p>
      ${(review.tags||[]).length ? `<div style="margin-top:10px">${review.tags.map(t=>`<span style="display:inline-block;font-size:11px;background:#fff;color:#3A4A3A;padding:2px 8px;border-radius:6px;margin:2px;border:1px solid #E2EAE2">${escHtml(t)}</span>`).join('')}</div>` : ''}
    </div>
    ${ctaButton('View my listing →', `https://plasticbridge.co.uk/business/${escHtml(business.slug||business.id)}`)}
    <p style="margin:0;font-size:13px;color:#888;line-height:1.6">View all reviews and manage your listing in your <a href="https://plasticbridge.co.uk/dashboard" style="color:#1B4332">dashboard</a>.</p>
  `)
}

// ── Review rejected — notify reviewer ────────────────────────
export function reviewRejectedEmail(business, reviewerName, reason) {
  return emailWrapper(`
    <h2 style="margin:0 0 6px;font-size:22px;font-weight:800;color:#1A1A1A">Review not published</h2>
    <p style="margin:0 0 24px;font-size:14px;color:#888">Your review for <strong>${escHtml(business.name)}</strong></p>
    ${redBox('Review not published', `Hi <strong>${escHtml(reviewerName)}</strong>, unfortunately your review for <strong>${escHtml(business.name)}</strong> did not meet our community guidelines and has not been published.`)}
    ${reason ? `<p style="margin:0 0 8px;font-size:12px;font-weight:600;color:#888;text-transform:uppercase;letter-spacing:0.8px">REASON</p>
    <div style="background:#f4f7f4;border-radius:8px;padding:14px 18px;margin-bottom:24px"><p style="margin:0;font-size:13.5px;color:#3A4A3A;line-height:1.7">${escHtml(reason)}</p></div>` : ''}
    <p style="margin:0 0 16px;font-size:13.5px;color:#3A4A3A;line-height:1.7">If you believe this is an error, please contact our support team.</p>
    ${ctaButton('Contact support →', 'https://plasticbridge.co.uk/contact')}
  `)
}
