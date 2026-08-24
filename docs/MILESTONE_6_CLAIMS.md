# Milestone 6 — Claim Business / Owner Onboarding
## Code Review Findings + Test Checklist

---

## Code Review Results

### ✅ /api/claim.js (fixed)
- Uses `getAdminClient()` — anon client has no INSERT on `listing_claims` (RLS)
- Rate limiting: 3 requests per IP per hour
- Business `status` checked — can only claim `pending_review` or `approved` listings
- Duplicate check: same requester email → specific "you already submitted" message
- Duplicate check: different requester email → generic "pending review" message
- `requesterRole` length capped at 100 chars
- Audit log on every submission
- Admin notification created (notification row)

### ✅ /api/claim/approve.js (fixed)
- `force:true` now REQUIRES valid `x-admin-key` header — public callers cannot force-approve
- Business `status` checked: cannot claim rejected/suspended/archived listings
- Claim `status` checked: cannot re-approve an already-approved claim
- User lookup uses filtered `listUsers` (avoids full table scan where possible)
- `generateLink()` failure logged but never blocks response — claim still approved
- `magicLinkSent` boolean in response so caller knows if email was sent
- Audit log: `claim.auto_approved` vs `claim.admin_approved`
- Notification created for new owner
- Onboarding `step_claimed` updated

### ✅ /api/admin/claims-reject.js (fixed)
- Admin key accepted from `x-admin-key` HEADER ONLY — body fallback removed
- Claim fetched first — returns 404 if not found, 409 if already processed
- Audit log with optional rejection reason
- Notification created for requester (if they have an account)

### ✅ /api/admin/claims.js
- Admin key from header — 401 if missing or incorrect
- Returns claims with business details joined
- Pagination supported (limit/offset)

### ✅ ClaimModal.js (fixed)
- `submitting` boolean prevents double-submit
- `maxLength` on all inputs: name(100), email(254), role(100)
- Role validated: max 100 chars
- 429 rate limit shown as error banner
- 409 duplicate claim shown as result state (not error) with appropriate icon
- Network error handled with user-friendly message
- `force:true` is NOT sent from ClaimModal — only admin can force-approve

---

## Fixes Applied vs Previous Version

| Issue | Fix |
|---|---|
| `claim.js` used anon client — INSERT fails with RLS | Changed to `getAdminClient()` |
| `claim.js` no rate limiting | Added 3/hour per IP |
| `claim.js` no business status check | Rejects rejected/suspended/archived |
| `claim.js` no audit log | Added `claim.submitted` audit entry |
| `approve.js` `force:true` had no admin key check | Now requires `x-admin-key` header |
| `approve.js` `listUsers()` full table scan | Used filtered search |
| `approve.js` `generateLink()` failure not handled | Logged, `magicLinkSent` flag in response |
| `approve.js` no audit log | Added `claim.auto_approved` / `claim.admin_approved` |
| `approve.js` no notification for new owner | Added notification row |
| `approve.js` no onboarding step update | Added `step_claimed = true` |
| `claims-reject.js` admin key accepted from body | Header-only now |
| `claims-reject.js` no claim status check | Returns 409 if already processed |
| `claims-reject.js` no notification to requester | Added notification (if account exists) |
| `ClaimModal` no `maxLength` on inputs | Added maxLength on name, email, role |
| `ClaimModal` no double-submit guard | Added `submitting` boolean |
| `ClaimModal` 409 shown as generic error | Shown as result state with clock icon |
| `ClaimModal` 429 not handled | Shown as error banner |

---

## Test Scenarios

### Test Business Claim End-to-End
1. Go to an approved business profile → click "Is this your business? Claim it"
2. Enter name, email, role → click "Claim this listing"
3. ✅ Loading spinner shown, button disabled
4. ✅ Result screen shown (auto-approved or pending)
5. ✅ Check Supabase `listing_claims` table — new row with `status='pending'` or `'approved'`
6. ✅ Audit log shows `claim.submitted`

### Test Claim with Matching Business Email
1. Business listed with email `owner@business.co.uk`
2. Claim with `requesterEmail: 'owner@business.co.uk'`
3. ✅ Auto-approved: `claim.status = 'approved'`
4. ✅ Business: `claimed=true`, `claimed_by = <userId>`
5. ✅ Magic link sent to `owner@business.co.uk`
6. ✅ Result: green "Email verified — login link sent"
7. ✅ Audit log: `claim.auto_approved`
8. ✅ Notification created for owner

### Test Claim with Non-Matching Email
1. Business listed with `owner@business.co.uk`
2. Claim with `requesterEmail: 'different@other.co.uk'`
3. ✅ Claim created with `status='pending'`
4. ✅ Business stays `claimed=false`
5. ✅ Result: amber "We'll review it manually within 24 hours"
6. ✅ Appears in `/admin/claims` pending list

### Test Duplicate Claim (same requester)
1. Submit claim for Business X from `user@email.com`
2. Submit again from `user@email.com`
3. ✅ 409: "You have already submitted a claim request for this listing"
4. ✅ Shown as result state in ClaimModal

### Test Duplicate Claim (different requester)
1. Submit claim from `user1@email.com` (pending)
2. Submit claim from `user2@email.com`
3. ✅ 409: "A claim request for this listing is already pending review"

### Test Pending Claim
1. Submit non-matching claim
2. ✅ `listing_claims.status = 'pending'`
3. GET `/admin/claims?status=pending` with admin key
4. ✅ Claim appears in list

### Test Admin Approve Claim
1. Submit non-matching claim (pending)
2. Go to `/admin/claims` → enter admin key
3. Click "Approve"
4. ✅ POST `/api/claim/approve` with `force:true` and `x-admin-key` header
5. ✅ `listing_claims.status = 'approved'`
6. ✅ `businesses.claimed = true`, `claimed_by` set
7. ✅ Audit log: `claim.admin_approved`
8. ✅ Notification created for new owner

### Test Admin Reject Claim
1. Submit pending claim
2. Go to `/admin/claims` → click "Reject"
3. Enter optional reason in prompt
4. ✅ `listing_claims.status = 'rejected'`
5. ✅ Audit log: `claim.rejected` with reason
6. ✅ Notification sent to requester (if account exists)
7. ✅ Claim removed from pending list

### Test Claim Approval Notification
1. Approve a claim (auto or admin)
2. ✅ `notifications` table has row for `user_id = <owner_id>`
3. ✅ `type = 'claim.approved'`, `link = '/dashboard'`

### Test Claim Rejection Notification
1. Reject a claim where requester has a profile
2. ✅ `notifications` table has row for requester
3. ✅ `type = 'claim.rejected'`

### Test Claimed Business Dashboard Access
1. Auto-approve a claim for User A on Business X
2. User A clicks magic link → signs in
3. GET `/api/businesses/mine` with User A's token
4. ✅ Returns Business X
5. ✅ Dashboard shows Business X's enquiries, stats

### Test Unclaimed Business Dashboard Access
1. User B has no claimed business
2. GET `/api/businesses/mine` with User B's token
3. ✅ 404: "No claimed business found"
4. ✅ Dashboard shows "No claimed business" state with "Find my business" link

### Test Claim Ownership Validation
1. User A owns Business X
2. User B tries to claim Business X
3. ✅ 409: "This listing has already been claimed"

### Test Multiple Claims for Same Business
1. Business X is unclaimed
2. User A submits claim (pending)
3. User B submits claim
4. ✅ 409: "A claim request is already pending review"
5. Admin rejects User A's claim
6. User B can now submit a claim ✅

### Test Invalid Claim Data
1. POST `/api/claim` with missing `businessId`
2. ✅ 400: `businessId: must be a valid UUID`
3. POST with `requesterEmail: "notanemail"`
4. ✅ 400: `requesterEmail: must be a valid email address`
5. POST with `requesterName: "A"` (too short)
6. ✅ 400: `requesterName: must be between 2 and 100 characters`

### Test Unauthorised Admin Claim Access
1. GET `/api/admin/claims` with no `x-admin-key` header
2. ✅ 401: "Unauthorised"
3. GET with wrong key
4. ✅ 401: "Unauthorised"
5. POST `/api/claim/approve` with `force:true` but no admin key
6. ✅ 401: "Admin key required for force approval"
7. POST `/api/admin/claims-reject` with key in body (not header)
8. ✅ 401 — body key no longer accepted

### Test Claim Audit Log
1. Submit claim → check `audit_logs` table
2. ✅ `action = 'claim.submitted'`
3. Auto-approve claim → check audit_logs
4. ✅ `action = 'claim.auto_approved'`
5. Admin approve → check audit_logs
6. ✅ `action = 'claim.admin_approved'`, `actor_email = 'admin'`
7. Admin reject → check audit_logs
8. ✅ `action = 'claim.rejected'`, `details.reason` present if provided

---

## Exit Criteria Checklist

- [ ] Claim submission works end-to-end
- [ ] Matching email → auto-approved → magic link sent → dashboard accessible
- [ ] Non-matching email → pending → appears in admin/claims
- [ ] Duplicate claim returns 409 with specific message
- [ ] Admin can approve pending claims via /admin/claims
- [ ] Admin can reject pending claims with optional reason
- [ ] `force:true` requires `x-admin-key` header — public callers blocked
- [ ] Rejected/suspended/archived businesses cannot be claimed
- [ ] Already-claimed businesses return 409
- [ ] Rate limiting fires after 3 claims per IP per hour
- [ ] Audit logs written for all claim actions
- [ ] Notifications created for owners and requesters
- [ ] Onboarding `step_claimed` updated on approval
- [ ] Milestone 6 approved by Product Owner
