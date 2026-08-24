# Milestone 7 — Reviews, Shortlists & Notifications
## Code Review Findings + Test Checklist

---

## Code Review Results

### ✅ /api/reviews.js — POST (fixed)
- Rate limiting: 3 reviews per IP per hour
- `reviewerName` max 100 chars (server + client)
- `reviewerCompany` max 200 chars (server + client)
- `body` max 5000 chars (server + client — now consistent)
- `tags`: each tag sliced to 50 chars, max 10 tags, total input capped
- `rating` validated as integer 1–5 (`Number.isInteger` check)
- Uses `getAdminClient()` for insert (bypasses RLS cleanly)
- Audit log on every review submission
- Always sets `status='pending'` — never auto-approved

### ✅ /api/reviews.js — GET (fixed)
- `businessId` validated as UUID — returns 400 on invalid
- `limit` capped at 50, minimum 1
- `offset` sanitised to non-negative integer
- Only `status='approved'` reviews returned publicly

### ✅ /api/reviews.js — PATCH (fixed — critical)
- **Previously: no auth check — anyone could approve/reject reviews**
- Now requires `x-admin-key` header (header only, not body)
- `reviewId` validated as UUID — returns 400 on invalid format
- Verifies review exists before updating (returns 404 if not)
- Audit log on every moderation action with `actor_email='admin'`
- Returns 400 on invalid status value

### ✅ /api/shortlists.js (fixed)
- `sessionId` validated: alphanumeric+hyphen, 1-128 chars — rejects garbage
- `businessId` validated as UUID on POST and DELETE
- Uses `getAdminClient()` — anon client has no RLS access to `saved_listings`
- Business existence + approval verified before saving
- Shortlist capped at 50 entries per session (GET limit)
- Upsert with `ignoreDuplicates:true` — clean duplicate prevention

### ✅ /api/notifications.js
- GET: scoped to `user.id` from JWT — user cannot see other users' notifications ✅
- PATCH single: `.eq('user_id', user.id)` ownership enforced ✅
- PATCH readAll: `.eq('user_id', user.id)` scoped correctly ✅
- No issues found — no changes needed

### ✅ ReviewModal.js (fixed)
- `submitting` boolean prevents double-submit on rapid clicks
- `body` max now 5000 chars (was 2000 — inconsistency with API fixed)
- `maxLength` on name (100), company (200), body (5000), tags input (500)
- Character counter turns amber when body > 90% of limit
- 429 rate limit shown as error banner
- Server field errors mapped to form fields
- Tags capped client-side: max 10, each trimmed to 50 chars before sending

### ✅ Business rating calculation
- `update_business_rating()` trigger in `schema.sql` fires `AFTER INSERT OR UPDATE OF status ON reviews`
- Calculates `AVG(rating)` and `COUNT(*)` for all `status='approved'` reviews
- Updates `businesses.rating` and `businesses.review_count` atomically
- Trigger uses `COALESCE(..., 0)` — rating resets to 0 if all reviews are un-approved
- Trigger fires on moderation approval and rejection — both directions correct

---

## Fixes Applied vs Previous Version

| Issue | Fix |
|---|---|
| PATCH /api/reviews had NO auth — anyone could moderate | Added `x-admin-key` header requirement |
| `reviewId` not validated as UUID in PATCH | Added `validateUUID()` check |
| POST /api/reviews had no rate limiting | Added 3/hour per IP |
| `reviewer_name` had no max length server-side | Sliced to 100 chars |
| `reviewer_company` had no max length | Sliced to 200 chars |
| `tags` array items not trimmed or length-capped | Each tag trimmed + sliced to 50 chars, max 10 |
| `rating` not validated as integer | Added `Number.isInteger()` check |
| GET /api/reviews `businessId` not validated | Added `validateUUID()` — 400 on invalid |
| `shortlists.js` used anon client — RLS blocks access | Changed to `getAdminClient()` |
| `sessionId` not validated — any string accepted | Regex validation: alphanumeric+hyphen, max 128 |
| `businessId` not validated as UUID in shortlists | Added `validateUUID()` on POST and DELETE |
| Non-approved business could be shortlisted | Added business status check |
| ReviewModal body cap was 2000 (API accepts 5000) | Both now 5000 |
| ReviewModal no double-submit guard | Added `submitting` boolean |
| ReviewModal no `maxLength` on name/company | Added `maxLength` on all inputs |
| ReviewModal 429 not handled | Shown as error banner |
| ReviewModal tags not capped before send | Trimmed + sliced to 50 chars, max 10 tags |

---

## Test Scenarios

### Test Submit Review End-to-End
1. Go to an approved business profile → click "Write a review"
2. Select 4 stars, enter name, review text → Submit
3. ✅ Loading spinner shown, button disabled (double-submit prevented)
4. ✅ Success screen: "Thank you! Your review will appear once approved"
5. ✅ Check Supabase `reviews` table — row with `status='pending'`
6. ✅ Business `rating` and `review_count` NOT changed (still pending)
7. ✅ Audit log: `review.submitted`

### Test Review Moderation End-to-End
1. Submit a review (pending)
2. Go to `/admin/reviews` → enter admin key → approve it
3. ✅ Review `status = 'approved'`
4. ✅ Business `rating` recalculated by trigger
5. ✅ Business `review_count` incremented
6. ✅ Review now visible on public profile
7. ✅ Audit log: `review.approved`

### Test Approve Review
1. PATCH `/api/reviews` with `{ reviewId, status:'approved' }` and valid `x-admin-key` header
2. ✅ 200: `{ review: { status:'approved' }, message:'Review approved.' }`
3. ✅ Review visible on GET `/api/reviews?businessId=<id>`

### Test Reject Review
1. PATCH with `{ reviewId, status:'rejected', rejectionReason:'Contains false claims' }`
2. ✅ 200: `{ review: { status:'rejected' } }`
3. ✅ Review NOT visible on public GET
4. ✅ `rejection_reason` set in DB

### Test Flag Review
1. PATCH with `{ reviewId, status:'flagged' }`
2. ✅ 200: review flagged
3. ✅ Not visible publicly
4. ✅ Visible in `/admin/reviews?status=flagged`

### Test Invalid Review Rating
1. Submit with `rating: 0`
2. ✅ Client error: "Please select a star rating"
3. POST directly with `rating: 6`
4. ✅ 400: `rating: must be an integer between 1 and 5`
5. POST with `rating: 2.5`
6. ✅ 400: rating must be integer
7. POST with `rating: "five"`
8. ✅ 400: validation error

### Test Empty Review Body
1. Submit with empty body
2. ✅ Client error: "Review must be at least 10 characters"
3. POST directly with `body: "short"`
4. ✅ 400: `body: must be between 10 and 5000 characters`

### Test Business Rating Calculation
1. Approve 3 reviews with ratings 4, 5, 3
2. ✅ Business `rating = 4.00` (AVG)
3. ✅ Business `review_count = 3`
4. Reject one of the reviews
5. ✅ Rating recalculated: AVG(4, 5) = 4.50, count = 2

### Test Review Count Calculation
1. Approve 5 reviews for Business X
2. ✅ `review_count = 5`
3. Flag 2 of them
4. ✅ `review_count = 3` (only approved count)

### Test Save Business to Shortlist
1. GET `/api/shortlists` with `x-session-id: test-session-1`
2. ✅ Empty shortlist initially
3. POST `/api/shortlists` with `businessId: <approved-business-id>`
4. ✅ 201: business added
5. GET again
6. ✅ Business appears in shortlist with full details

### Test Remove Business from Shortlist
1. Add business to shortlist
2. DELETE with same `businessId`
3. ✅ 200: `{ removed: true }`
4. GET shortlist
5. ✅ Business no longer present

### Test Duplicate Shortlist
1. POST same `businessId` twice with same session
2. ✅ Both return 201 (upsert — no error)
3. GET shortlist
4. ✅ Business appears only once (UNIQUE constraint + ignoreDuplicates)

### Test Anonymous Shortlist
1. Use `x-session-id: anon-test-abc123`
2. Add 3 businesses
3. ✅ All 3 in shortlist
4. Use different session ID
5. ✅ Completely separate shortlist — no data shared between sessions

### Test Notification Creation
1. Approve a claim → check `notifications` table
2. ✅ Row with `user_id = <owner_id>`, `type = 'claim.approved'`
3. GET `/api/notifications` with owner's Bearer token
4. ✅ Notification appears with `read: false`

### Test Notification Read Status
1. GET notifications — one unread
2. PATCH `{ id: <notif-id> }` with owner's token
3. ✅ 200: notification `read: true`
4. GET again
5. ✅ Notification shows `read: true`
6. PATCH `{ readAll: true }`
7. ✅ All notifications marked read

### Test Notification Data Isolation
1. User A has 3 notifications
2. User B GET `/api/notifications` with their token
3. ✅ User B sees only their own notifications (0 if none)
4. User B PATCH with User A's notification ID
5. ✅ PATCH returns error or no-op — `eq('user_id', user.id)` prevents cross-user update

### Test Unauthenticated Review Moderation
1. PATCH `/api/reviews` with no `x-admin-key` header
2. ✅ 401: "Admin key required to moderate reviews"
3. PATCH with wrong admin key
4. ✅ 401: "Admin key required to moderate reviews"

### Test Review Rate Limiting
1. Submit 3 reviews from same IP in quick succession
2. ✅ All 3 accepted (201)
3. 4th submission
4. ✅ 429: "Too many reviews submitted. Please wait before submitting another."
5. ✅ Red banner shown in ReviewModal

---

## Exit Criteria Checklist

- [ ] Reviews submit successfully and enter `status='pending'`
- [ ] Admin can approve reviews via `/admin/reviews`
- [ ] Approved reviews appear on business profile
- [ ] Business `rating` and `review_count` update correctly after moderation
- [ ] Rejected reviews not visible publicly
- [ ] PATCH /api/reviews requires `x-admin-key` — unauthenticated returns 401
- [ ] Rate limiting fires after 3 reviews per IP per hour
- [ ] Shortlist works with anonymous session ID
- [ ] Duplicate shortlist entries prevented
- [ ] Only approved businesses can be shortlisted
- [ ] Session IDs validated — garbage rejected with 400
- [ ] Notifications visible only to correct user
- [ ] Notification read/unread state updates correctly
- [ ] Milestone 7 approved by Product Owner
