# Milestone 3 — Business Listing & Business Onboarding
## Code Review Findings + Test Checklist

---

## Code Review Results

### ✅ ListingModal.js
- Category list imported from `lib/validate.js` (`VALID_CATEGORIES`) — single source of truth, no drift possible
- Client-side validation matches server rules exactly: name 2–150, location 3–200, email format, category enum, phone format, URL format, description ≤2000
- Field-level error messages shown inline under each field
- Loading state disables submit button — prevents double submit
- Success screen shows 4-step onboarding guidance

### ✅ /api/businesses — GET
- `status = 'approved'` enforced on every query — non-approved listings never returned
- Category param validated against `VALID_CATEGORIES` — invalid category returns 400
- `limit` capped at 100, minimum 1 — prevents abuse
- `offset` sanitised to non-negative integer
- Cache-Control header set: `s-maxage=60` — reduces DB load at scale

### ✅ /api/businesses — POST
- Rate limiting: 5 submissions per IP per hour — prevents listing spam
- Server-side validation via `validateBusinessForm()` — all fields checked
- Duplicate check: same name (case-insensitive) + email returns 409
- `status`, `featured`, `verified`, `claimed` hardcoded in insert — cannot be set from request body
- Uses `getAdminClient()` for insert — bypasses RLS but security enforced by hardcoded values
- Tags sanitised: max 20 tags, each trimmed
- Website normalised to include `https://` prefix
- Returns only safe fields: `id, name, slug, category, location, status, created_at`

### ✅ /api/businesses/[id].js — GET
- Uses `getAdminClient()` to fetch (needed to check status)
- Returns 404 for ANY non-approved status: pending_review, rejected, suspended, archived
- Parallel queries for reviews, similar businesses, search match count

### ✅ /api/businesses/[id].js — PATCH
- Requires Bearer token — 401 if missing
- Fetches business and checks `claimed_by === user.id` — 403 if mismatch
- Uses `getAdminClient()` AFTER ownership verified — correct pattern
- Whitelist: only `description, phone, website, tags, location, employees, founded, capacity, certifications` allowed
- `status`, `featured`, `verified`, `claimed`, `claimed_by` not in whitelist — cannot be changed by owner

### ✅ /api/businesses/mine.js
- Fixed: now uses `getAdminClient()` — anon client with RLS would block this query
- Requires Bearer token — 401 if missing
- Returns only business where `claimed_by = user.id`

### ✅ Slug generation (supabase/schema.sql)
- `generate_business_slug()` trigger fires BEFORE INSERT
- Lowercases, strips special chars, replaces spaces with hyphens
- Truncates to 60 characters
- Appends `-1`, `-2` etc. for duplicates
- UNIQUE constraint on `businesses.slug` ensures no duplicates

### ✅ Status workflow
- Valid statuses: `draft → pending_review → approved → rejected → suspended → archived`
- Enforced by DB CHECK constraint: `CHECK (status IN (...))`
- New listings always enter `pending_review` — hardcoded in API
- Admin approval required before `approved` status

### ✅ Businesses RLS (migration: 20260721_fix_businesses_rls.sql)
- `businesses_select_approved` — SELECT only where `status = 'approved'`
- `businesses_insert_public` — INSERT only where `status = 'pending_review'` AND `featured = false` AND `verified = false` AND `claimed = false`
- `businesses_update_owner` — UPDATE only where `auth.uid() = claimed_by`
- `businesses_service_role_all` — service role bypass for admin operations

---

## Fixes Applied vs Previous Version

| Issue | Fix |
|---|---|
| `businesses` RLS "Service role full access" missing `FOR ALL` | Recreated with explicit `FOR ALL` in migration |
| `businesses` missing INSERT policy | Added `businesses_insert_public` with security constraints |
| PATCH used anon `supabase` client after JWT verify | Fixed: uses `getAdminClient()` after ownership check |
| `mine.js` used anon client — RLS blocked query | Fixed: uses `getAdminClient()` |
| `validateCategory` hardcoded separately from `VALID_CATEGORIES` | Exported `VALID_CATEGORIES` constant from validate.js |
| `validate.js` no max lengths on name/description | Added: name 2–150, description ≤2000, location 3–200 |
| `validate.js` no URL or phone validation | Added `validateUrl()` and `validatePhone()` |
| `validate.js` email max length not checked | Added: ≤254 characters |
| ListingModal hardcoded category list | Now imports from `lib/validate.js` |
| ListingModal no URL or phone client validation | Added — matches server rules |
| No duplicate listing check | Added: same name + email returns 409 |
| No rate limiting on listing creation POST | Added: 5/hour per IP |
| Website not normalised | Added https:// prefix normalisation |

---

## Test Scenarios

### Test Business Listing Creation End-to-End
1. Click "List your business" in Nav
2. Fill all required fields → Submit
3. ✅ Success screen shown with next steps
4. ✅ Check Supabase `businesses` table — row with `status='pending_review'`
5. ✅ `featured=false`, `verified=false`, `claimed=false`
6. ✅ Slug auto-generated from business name

### Test Valid Business Listing
1. POST `/api/businesses` with all valid fields
2. ✅ 201 returned with business object
3. ✅ `status = 'pending_review'` in response
4. ✅ Slug present in response

### Test Missing Business Name
1. Submit form with empty name
2. ✅ Client error: "Business name must be 2–150 characters"
3. ✅ No API request made
4. POST directly with `name: ""`
5. ✅ 400: `name: must be between 2 and 150 characters`

### Test Missing Business Category
1. POST with no category field
2. ✅ 400: `category: must be one of recycler, mould, supplier, 3dprint, waste, manufacturer`

### Test Invalid Business Category
1. POST with `category: "badvalue"`
2. ✅ 400: `category: must be one of recycler, mould, supplier, 3dprint, waste, manufacturer`
3. GET `/api/businesses?category=badvalue`
4. ✅ 400: `Invalid category. Must be one of: ...`

### Test Invalid Email
1. Submit with `email: "notanemail"`
2. ✅ Client + server both reject with email validation error
3. Submit with `email: "user@"` → ✅ same result
4. Submit with `email: ""` → ✅ required field error

### Test Duplicate Business Listing
1. Create listing for "Acme Recycling Ltd" with email "info@acme.co.uk"
2. Submit again with same name + email
3. ✅ 409: "A listing for this business is already pending review."
4. After approval, submit again
5. ✅ 409: "This business already has an approved listing in the directory."

### Test Business Slug Generation
1. Create listing with name "Greenline Recycling Ltd"
2. ✅ `slug = "greenline-recycling-ltd"`
3. Create second listing with same name
4. ✅ `slug = "greenline-recycling-ltd-1"`
5. Create listing with special chars: "O'Brien & Sons Recycling!"
6. ✅ `slug = "obrien-sons-recycling"`

### Test New Listing Pending Review
1. Create a listing
2. GET `/api/businesses` (public directory)
3. ✅ New listing NOT in results (status=pending_review)
4. GET `/api/businesses/<id>` directly
5. ✅ 404 returned (not approved)

### Test Rejected Listing Visibility
1. Admin rejects a listing (sets status='rejected')
2. GET `/api/businesses` → ✅ not in results
3. GET `/api/businesses/<id>` → ✅ 404

### Test Suspended Listing Visibility
1. Admin suspends a listing (status='suspended')
2. GET `/api/businesses` → ✅ not in results
3. GET `/api/businesses/<id>` → ✅ 404

### Test Archived Listing Visibility
1. Admin archives a listing (status='archived')
2. GET `/api/businesses` → ✅ not in results
3. GET `/api/businesses/<id>` → ✅ 404

### Test Business Owner Data Isolation
1. User A claims listing X
2. User B tries PATCH `/api/businesses/<listing-X-id>` with User B's token
3. ✅ 403: "You are not authorised to edit this listing"

### Test Unauthenticated Business Creation
1. POST `/api/businesses` with valid data but no auth
2. ✅ 201 — listing creation is public (no auth required to list a business)
3. POST with `status: "approved"` in body
4. ✅ Listing created but `status = 'pending_review'` — body value ignored

### Test Status Cannot Be Bypassed
1. POST with body `{ "status": "approved", "featured": true, "verified": true, ... }`
2. ✅ 201 but `status='pending_review'`, `featured=false`, `verified=false` in DB

### Test Rate Limiting
1. Submit 5 listings in quick succession from same IP
2. ✅ 6th submission returns 429: "Too many submissions"

---

## Exit Criteria Checklist

- [ ] Business listing creation works end-to-end
- [ ] New listings always enter `pending_review` — confirmed in DB
- [ ] `status`, `featured`, `verified` cannot be set from request body
- [ ] Invalid category rejected both client and server side
- [ ] Non-approved listings return 404 on public profile route
- [ ] Non-approved listings absent from directory GET
- [ ] Duplicate listing rejected with 409
- [ ] Slug auto-generated correctly including collision handling
- [ ] PATCH blocked for non-owner (403)
- [ ] Rate limiting fires after 5 submissions per hour per IP
- [ ] RLS migration applied: `20260721_fix_businesses_rls.sql`
- [ ] Milestone 3 approved by Product Owner
