# Milestone 9 — Admin, Moderation & Audit
## Code Review Findings + Test Checklist

---

## Code Review Results

### ✅ Admin key validation — all pages
- All admin pages require the key to be entered at an unlock screen before any data is fetched
- Key compared against `process.env.NEXT_PUBLIC_ADMIN_KEY` client-side
- Once unlocked, key stored in component state — lost on page refresh (correct behaviour)
- All API calls pass `'x-admin-key': key` in request header — not in body
- API routes validate header against `process.env.NEXT_PUBLIC_ADMIN_KEY` server-side
- Mismatch or missing key returns 401

### ✅ /pages/admin/claims.js
- Fetches pending claims via `GET /api/admin/claims?status=pending` with `x-admin-key` header
- Approve: POST `/api/claim/approve` with `force:true` and `x-admin-key` header
- Reject: POST `/api/admin/claims-reject` with `x-admin-key` header and optional reason
- Email match indicator shown: green "safe to approve" / amber "verify before approving"
- Action error shown as dismissible banner (not alert)
- Refresh button present

### ✅ /pages/admin/reviews.js (fixed)
- **Bug fixed**: `tryUnlock()` was calling browser `fetch('pending')` — a broken URL fetch. Now calls `fetchReviews('pending')` correctly
- **Bug fixed**: `moderate()` was sending PATCH with no `x-admin-key` header → all moderation returned 401. Now passes `'x-admin-key': key`
- Status filter tabs: pending, approved, rejected, flagged
- Approve/flag/reject actions available on pending reviews
- Re-approve/re-reject available on non-pending reviews
- Action error shown as dismissible banner
- Uses `key` state consistently (not `process.env` which may be undefined)

### ✅ /pages/admin/listings.js (fixed)
- **Bug fixed**: `fetchListings()` failure was silently swallowed (empty catch block). Now shows `loadError` banner
- **Bug fixed**: `updateStatus()` used `alert()` for errors — now shows `actionError` banner
- Status filter tabs: pending_review, approved, rejected, suspended, archived
- Approve with optional rejection reason field
- Suspend approved listings, reinstate suspended listings, archive suspended listings
- All actions use `x-admin-key: key` header

### ✅ /pages/admin/audit-logs.js (fixed)
- **Bug fixed**: Action colour map had wrong keys (`listing.approve` → should be `listing.approved`, `claim.approve` → `claim.admin_approved` etc.)
- **Bug fixed**: `fetchLogs()` failure was silently swallowed. Now shows `loadError` banner
- Added action filter buttons: All, Claims, Reviews, Listings
- Shows entry count and active filter
- Refresh button present
- Colour-coded action badges match actual API-written action strings

### ✅ Admin API routes — all protected
- `GET /api/admin/claims` — x-admin-key header required
- `POST /api/admin/claims-reject` — x-admin-key header required (body fallback removed in M6)
- `GET /api/admin/reviews` — x-admin-key header required
- `PATCH /api/reviews` (moderation) — x-admin-key header required (added in M7)
- `GET /api/admin/listings` — x-admin-key header required
- `PATCH /api/admin/listings/[id]` — x-admin-key header required
- `GET /api/audit-logs` — x-admin-key header required
- `POST /api/claim/approve` with `force:true` — x-admin-key header required (added in M6)

### ✅ Audit log completeness
All admin actions write to `audit_logs` table:

| Action | Written by |
|---|---|
| `claim.submitted` | `/api/claim.js` |
| `claim.auto_approved` | `/api/claim/approve.js` |
| `claim.admin_approved` | `/api/claim/approve.js` |
| `claim.rejected` | `/api/admin/claims-reject.js` |
| `review.submitted` | `/api/reviews.js` POST |
| `review.approved` | `/api/reviews.js` PATCH |
| `review.rejected` | `/api/reviews.js` PATCH |
| `review.flagged` | `/api/reviews.js` PATCH |
| `listing.approved` | `/api/admin/listings/[id].js` |
| `listing.rejected` | `/api/admin/listings/[id].js` |
| `listing.suspended` | `/api/admin/listings/[id].js` |
| `listing.archived` | `/api/admin/listings/[id].js` |

---

## Fixes Applied vs Previous Version

| Issue | Fix |
|---|---|
| `admin/reviews.js`: `tryUnlock()` called `fetch('pending')` — broken URL | Changed to `fetchReviews('pending')` |
| `admin/reviews.js`: `moderate()` sent no `x-admin-key` header → 401 | Added `'x-admin-key': key` to PATCH headers |
| `admin/reviews.js`: used `process.env` in fetch calls — inconsistent | Uses `key` state consistently |
| `admin/listings.js`: `fetchListings()` failure silently swallowed | Added `loadError` state with banner |
| `admin/listings.js`: `updateStatus()` used `alert()` for errors | Changed to `actionError` banner |
| `admin/audit-logs.js`: action colour keys wrong (`listing.approve` etc.) | Fixed to match actual API strings |
| `admin/audit-logs.js`: `fetchLogs()` failure silently swallowed | Added `loadError` state with banner |
| `admin/audit-logs.js`: no action filtering | Added All / Claims / Reviews / Listings filter tabs |
| All admin pages: `autoFocus` missing on unlock input | Added `autoFocus` to password fields |

---

## Test Scenarios

### Test Admin Access End-to-End
1. Go to `/admin/claims`, `/admin/reviews`, `/admin/listings`, `/admin/audit-logs`
2. ✅ Each shows unlock screen with password field
3. Enter correct admin key → ✅ data loads
4. Refresh page → ✅ unlock screen shown again (session not persisted)

### Test Invalid Admin Key
1. Enter wrong key on any admin page
2. ✅ Alert: "Incorrect admin key." — page not unlocked
3. POST `/api/admin/claims` with wrong `x-admin-key`
4. ✅ 401: "Unauthorised"
5. POST with no `x-admin-key` header
6. ✅ 401: "Unauthorised"

### Test Admin Claims Review
1. Submit a non-matching claim (pending)
2. Go to `/admin/claims` → unlock → ✅ claim appears
3. ✅ Email match indicator shown correctly
4. ✅ Requester name, email, role shown
5. ✅ Business name, location, category shown

### Test Admin Approve Claim
1. See pending claim → click "Approve"
2. ✅ Loading state on button
3. ✅ Alert shows approval message (magic link sent or not)
4. ✅ Claim removed from pending list
5. ✅ Check Supabase: `listing_claims.status = 'approved'`
6. ✅ Check Supabase: `businesses.claimed = true`, `claimed_by` set
7. ✅ Audit log: `claim.admin_approved`

### Test Admin Reject Claim
1. See pending claim → click "Reject"
2. ✅ Prompt appears for optional reason
3. Enter reason or leave blank → confirm
4. ✅ Claim removed from pending list
5. ✅ Check Supabase: `listing_claims.status = 'rejected'`
6. ✅ Audit log: `claim.rejected` with reason in details

### Test Admin Review Moderation
1. Submit a review → go to `/admin/reviews` → unlock
2. ✅ Review appears in "Pending" tab
3. ✅ Star rating, reviewer name, company, body, tags shown
4. ✅ Business name shown
5. ✅ Approve / Flag / Reject buttons visible

### Test Admin Approve Review
1. Click "Approve" on a pending review
2. ✅ Review disappears from pending list (status changed)
3. ✅ Check `/admin/reviews?status=approved` — review appears there
4. ✅ Business profile shows approved review
5. ✅ Business rating recalculated by DB trigger
6. ✅ Audit log: `review.approved`

### Test Admin Reject Review
1. Click "Reject" on a pending review
2. ✅ Review disappears from pending list
3. ✅ Check `/admin/reviews?status=rejected` — appears there
4. ✅ Review NOT shown on business profile
5. ✅ Business rating NOT affected
6. ✅ Audit log: `review.rejected`

### Test Admin Flag Review
1. Click "Flag" on a pending review
2. ✅ Disappears from pending list
3. ✅ Check `/admin/reviews?status=flagged` — appears there
4. ✅ Not shown publicly
5. ✅ Audit log: `review.flagged`

### Test Audit Log Display
1. Go to `/admin/audit-logs` → unlock
2. ✅ Table shows action, target, actor, date, details
3. ✅ Action badges are colour-coded correctly
4. ✅ Details expandable via `<details>` element
5. Click "Claims" filter
6. ✅ Only claim.* actions shown
7. Click "Reviews"
8. ✅ Only review.* actions shown

### Test Audit Log Creation
1. Approve a listing → check audit_logs
2. ✅ `action = 'listing.approved'`, `target_type = 'business'`
3. Reject a claim → check audit_logs
4. ✅ `action = 'claim.rejected'`, `details.reason` present
5. Approve a review → check audit_logs
6. ✅ `action = 'review.approved'`, `actor_email = 'admin'`

### Test Non-Admin Admin Page Access
1. Go to `/admin/claims` without entering key
2. ✅ Unlock screen shown — no data loaded
3. Submit the form without a key
4. ✅ Alert: "NEXT_PUBLIC_ADMIN_KEY is not set" or "Incorrect admin key"

### Test Admin API Unauthorised Access
1. `GET /api/admin/claims` — no header → ✅ 401
2. `GET /api/admin/reviews` — wrong key → ✅ 401
3. `GET /api/admin/listings` — no header → ✅ 401
4. `GET /api/audit-logs` — no header → ✅ 401
5. `PATCH /api/reviews` — no x-admin-key → ✅ 401
6. `POST /api/admin/claims-reject` — no x-admin-key → ✅ 401
7. `POST /api/claim/approve` with `force:true` — no x-admin-key → ✅ 401

### Test Admin Rejection Reason
1. Reject a listing with reason "Insufficient business information"
2. ✅ Check Supabase: `businesses.rejection_reason = 'Insufficient business information'`
3. ✅ Audit log `details.rejection_reason` matches
4. Listing appears in `/admin/listings?status=rejected`
5. ✅ Rejection reason shown on listing card

### Test Admin Action Traceability
1. Approve claim → audit_logs shows `actor_email = 'admin'`, `target_id = <claim_uuid>`
2. Reject review → audit_logs shows `review.rejected`, `details.businessId` present
3. Approve listing → audit_logs shows `listing.approved`, `target_type = 'business'`
4. ✅ All actions have `created_at` timestamp
5. ✅ All actions have `target_id` for cross-referencing

---

## Exit Criteria Checklist

- [ ] All admin pages require correct admin key to unlock
- [ ] Wrong/missing key returns 401 on all admin API routes
- [ ] Admin can view pending claims and approve/reject with optional reason
- [ ] Admin can moderate reviews: approve, reject, flag
- [ ] Admin can approve/reject/suspend/reinstate/archive listings
- [ ] All admin actions write to `audit_logs` table with correct action strings
- [ ] Audit log page displays colour-coded actions with correct colours
- [ ] Audit log action filter (Claims/Reviews/Listings) works correctly
- [ ] API failures shown as error banners (not silent, not alert())
- [ ] `x-admin-key` header required on all admin API routes — body fallback removed
- [ ] Milestone 9 approved by Product Owner
