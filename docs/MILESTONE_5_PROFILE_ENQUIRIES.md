# Milestone 5 — Business Profile & Enquiries
## Code Review Findings + Test Checklist

---

## Code Review Results

### ✅ /api/businesses/[id].js — GET
- `id` param validated: UUID regex OR slug regex (a-z0-9-, max 100 chars)
- IDs longer than 150 chars rejected with 400 before hitting DB
- Non-UUID non-slug patterns return 404 (not 500)
- `status !== 'approved'` returns 404 — all non-approved statuses hidden
- Parallel queries: reviews, similar, search matches — no sequential await
- Reviews: only `status='approved'` shown publicly
- Similar: only `status='approved'` businesses shown
- Search matches: last 30 days only

### ✅ /api/businesses/[id].js — PATCH
- Bearer token required — 401 if missing
- `user.id` from JWT verified against `claimed_by` in DB
- UUID format required for PATCH (slug not accepted)
- `getAdminClient()` used AFTER ownership verified
- Whitelist: `status`, `featured`, `verified`, `claimed`, `claimed_by` not in allowed fields
- Returns only safe fields (not the full row with internal data)

### ✅ /api/enquiries.js — POST (fixed)
- Rate limiting: 5 enquiries per IP per hour
- Server-side validation via `validateEnquiryForm()`
- Business existence verified AND `status='approved'` checked — can't enquire on non-approved
- `senderCompany` length capped at 200 chars
- `serviceType` validated against whitelist
- `message` sliced to 5000 chars
- Email body HTML-escaped: `escHtml()` applied to all user-provided values
- Resend missing → `sent:false, reason:'Resend not configured'` — submission still succeeds
- Non-blocking: email failure never returns 500

### ✅ /api/enquiries.js — GET (fixed — critical security fix)
- **Previously: no auth — anyone could read any business's enquiries**
- Now requires Bearer token
- `user.id` from JWT verified against `business.claimed_by`
- Returns 403 if user doesn't own the business
- Returns 401 if no token provided

### ✅ /pages/business/[id].js
- Loads by UUID or slug via `encodeURIComponent(id)` in fetch
- 404 response shows friendly "not found" state (not crash)
- `enquirySubmitting` ref prevents double-submit on button
- `maxLength` on all enquiry form fields: name(100), email(254), company(200), message(5000)
- 429 rate limit shown as user-visible error
- Server field errors mapped back to form fields
- Company field now has `maxLength={200}`
- Character counter on message field
- Website link rendered as `<a>` with `rel="noreferrer noopener"`
- Review modal wired in: "Write a review" button present
- Claim modal wired in: "Is this your business?" button present

---

## Fixes Applied vs Previous Version

| Issue | Fix |
|---|---|
| GET /api/enquiries had NO auth — anyone could read enquiries | Added Bearer token + ownership check |
| Email body not HTML-escaped — injection possible | Added `escHtml()` to all user-provided fields |
| POST /api/enquiries had no rate limiting | Added 5/hour per IP |
| `senderCompany` not length-capped (could be 10k chars) | Sliced to 200 chars server + client `maxLength` |
| `serviceType` not validated | Added whitelist validation |
| `id` param not validated — long values hit DB | UUID/slug regex + 150 char length guard |
| Business profile could crash on network error | try/catch with notFound state |
| Double submit possible (button clicked twice) | `enquirySubmitting` boolean guard |
| Company field missing `maxLength` | Added `maxLength={200}` |
| 429 response not handled on profile page | Shown as `fErrors._g` error banner |
| No character counter on message | Added `/5000` counter |
| Website not clickable | Added `<a>` with noreferrer |
| Resend missing config could cause unclear error | Returns `{ sent:false, reason }` — never 500 |

---

## Test Scenarios

### Test Business Profile End-to-End
1. Create a listing → approve it in admin
2. Go to `/business/<slug>`
3. ✅ Profile loads with name, category, location, tags, description
4. ✅ Rating and review count shown
5. ✅ "Send enquiry" and "Write a review" buttons present
6. ✅ If unclaimed: "Is this your business? Claim it" shown

### Test Business Profile Load
1. GET `/api/businesses/<uuid>` — ✅ returns approved business
2. GET `/api/businesses/<slug>` — ✅ same business by slug
3. GET `/api/businesses/<uuid>` with 200 char ID — ✅ 400: "Invalid business identifier"
4. GET `/api/businesses/<sql-injection>` — ✅ rejected by regex validation

### Test Business Profile Not Found
1. GET `/api/businesses/nonexistent-slug` — ✅ 404: "Business not found"
2. GET `/api/businesses/00000000-0000-0000-0000-000000000000` — ✅ 404
3. Go to `/business/nonexistent` — ✅ friendly not found page shown
4. Go to `/business/<pending-review-uuid>` — ✅ 404 (not approved)
5. Go to `/business/<rejected-uuid>` — ✅ 404

### Test Business Profile Review Display
1. Submit 2 reviews via API → approve both in admin
2. Load business profile
3. ✅ Both reviews shown with name, rating, body, date
4. Submit a 3rd review — leave pending
5. ✅ Pending review NOT shown on profile

### Test Business Profile Similar Businesses
1. Create 5 approved businesses in same category
2. Load one of their profiles
3. ✅ Up to 4 similar businesses shown
4. ✅ All shown businesses are approved
5. ✅ The current business not shown in similar list

### Test Submit Enquiry End-to-End
1. Go to business profile → click "Send enquiry"
2. Fill name, email, message → Submit
3. ✅ Loading state shown (button disabled)
4. ✅ Success message shown: "Enquiry sent successfully!"
5. ✅ Modal closes after 2.2 seconds
6. ✅ Check Supabase `enquiries` table — new row with `status='new'`
7. ✅ Dashboard enquiries tab shows new enquiry (for business owner)

### Test Enquiry Email Notification
1. Configure `RESEND_API_KEY` and `RESEND_FROM_EMAIL` in .env.local
2. Submit enquiry
3. ✅ Email received at business email address
4. ✅ Email shows sender name, email, company, message (all HTML-escaped)
5. ✅ Reply-to is set to sender's email

### Test Enquiry Without Resend Configuration
1. Remove `RESEND_API_KEY` from .env.local
2. Submit enquiry
3. ✅ Enquiry saved to DB successfully (201 response)
4. ✅ Response: `{ emailSent: false, reason: 'Resend not configured' }`
5. ✅ No 500 error — submission still works

### Test Invalid Enquiry Email
1. Submit with `senderEmail: "notanemail"`
2. ✅ Client error shown: "Please enter a valid email address"
3. ✅ No API request made
4. POST directly with invalid email
5. ✅ 400: `senderEmail: must be a valid email address`

### Test Empty Enquiry Message
1. Submit with empty message field
2. ✅ Client error: "Message must be at least 10 characters"
3. POST directly with `message: ""`
4. ✅ 400: `message: must be between 10 and 5000 characters`

### Test Enquiry Validation
1. POST with `message: "x".repeat(5001)` (too long)
2. ✅ 400: `message: must be between 10 and 5000 characters`
3. POST with `senderCompany: "x".repeat(201)`
4. ✅ 400: `Company name must be 200 characters or fewer`
5. POST with `serviceType: "badtype"`
6. ✅ 400: `serviceType must be one of: ...`

### Test Enquiry Status Update (dashboard)
1. Submit enquiry as buyer
2. ✅ Enquiry in Supabase has `status='new'`
3. (Future: mark as read — status='read')

### Test Business Owner Enquiry Access
1. Create listing → claim it → get auth token
2. GET `/api/enquiries?businessId=<id>` with owner's Bearer token
3. ✅ Returns enquiries for that business

### Test Unauthorised Enquiry Access
1. GET `/api/enquiries?businessId=<id>` with NO token
2. ✅ 401: "Not authenticated — Bearer token required"
3. GET with a different user's valid token
4. ✅ 403: "You are not authorised to view enquiries for this business"

### Test Cross-Business Enquiry Data Isolation
1. User A owns Business X, User B owns Business Y
2. User A's token used to GET enquiries for Business Y
3. ✅ 403 — User A cannot see Business Y's enquiries

### Test Duplicate Enquiry Submission
1. Click "Send enquiry" button rapidly 5 times
2. ✅ `enquirySubmitting` prevents double submit — only 1 API call made
3. Submit same enquiry from different sessions
4. ✅ Multiple enquiries accepted (no dedup — by design, user may have multiple needs)
5. Same IP submits 6 enquiries in 1 hour
6. ✅ 6th returns 429: "Too many enquiries submitted"

---

## Exit Criteria Checklist

- [ ] Business profiles load by UUID and by slug
- [ ] Non-approved businesses return 404 on all non-approved statuses
- [ ] Only approved reviews shown on profile
- [ ] Enquiry submission works end-to-end
- [ ] Enquiry saved to DB with correct fields
- [ ] Business owners can view their enquiries (auth required)
- [ ] Non-owners get 403 on GET /api/enquiries
- [ ] Unauthenticated GET /api/enquiries gets 401
- [ ] Email sends when Resend configured
- [ ] Enquiry submission succeeds even without Resend
- [ ] Rate limiting fires after 5 submissions per hour per IP
- [ ] HTML injection in email body prevented by escHtml()
- [ ] Double submit prevented by enquirySubmitting guard
- [ ] maxLength enforced client-side on all enquiry form fields
- [ ] Milestone 5 approved by Product Owner
