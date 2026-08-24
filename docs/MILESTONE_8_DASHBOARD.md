# Milestone 8 — Dashboard & Business Owner Operations
## Code Review Findings + Test Checklist

---

## Code Review Results

### ✅ /pages/dashboard.js — Authentication
- Wrapped in `AuthGuard` component — unauthenticated users redirected to `/auth/signin`
- All API calls pass `Authorization: Bearer ${token}` from session
- `handleSignOut()` calls `signOut()` then `router.replace('/auth/signin')`
- Token obtained from `useSession()` hook which handles all auth state changes

### ✅ /pages/dashboard.js — Business Loading (fixed)
- `loadBusiness()` wrapped in `useCallback([token])` — stable reference, no unnecessary re-runs
- Non-404 API failures show explicit error state with "Try again" button — no silent failures
- 401 response triggers sign-out flow (expired session)
- Enquiries now fetched with `Authorization: Bearer ${token}` header — **was missing previously**
- Enquiry load failure is non-fatal — dashboard still renders without enquiries

### ✅ /pages/dashboard.js — Data Isolation
- Business loaded via `GET /api/businesses/mine` — server enforces `claimed_by = user.id`
- Enquiries loaded via `GET /api/enquiries?businessId=...` — server verifies ownership
- No business ID is passed in from URL params — cannot load another user's business
- Edit PATCH uses `business.id` from server-loaded data — not from URL

### ✅ /pages/dashboard.js — Metrics
- Search appearances: from `/api/businesses/mine` response (`searchAppearances` field)
- Enquiries count: `enquiries.length` from fetched array
- Rating: `business.rating` from DB (recalculated by trigger on review approval)
- Review count: `business.review_count` from DB

### ✅ /pages/dashboard.js — Empty & Error States
- Loading: spinner shown while fetching
- API error (non-404): error message shown with "Try again" button
- Not found (404): helpful message + "Find my business" link + sign out button
- No enquiries: empty state with mail icon and helpful text
- No insights run yet: placeholder text shown
- Insights failure: red error banner with dismiss button (was completely silent before)

### ✅ /pages/dashboard.js — Operations
- Enquiries tab: shows sender name, company, email, service type, date, message
- Enquiries tab: "Reply →" mailto link pre-fills subject line
- Edit listing tab: update description, phone, website
- Edit listing: PATCH uses owner's Bearer token — server verifies ownership again
- Images tab: shows storage bucket setup note
- Insights tab: shows error banner on AI failure (was silent before)
- Refresh button: manually re-runs `loadBusiness()`

---

## Fixes Applied vs Previous Version

| Issue | Fix |
|---|---|
| Enquiries fetched without Bearer token → 401 | Added `Authorization: Bearer ${token}` header |
| Non-404 API errors silently went to notFound state | Added explicit `loadError` state with retry button |
| 401 (expired session) went to notFound state | Added 401 check → sign out flow |
| Insights failure was completely silent | Added `insightsError` banner with dismiss |
| No "Refresh" button | Added refresh icon button in header |
| No edit listing capability | Added "Edit listing" tab with PATCH |
| No "Reply" link on enquiries | Added mailto link with pre-filled subject |
| `loadBusiness` reference unstable (re-ran on render) | Wrapped in `useCallback([token])` |
| Loading spinner had no style context | Added `@keyframes spin` in component |
| Empty enquiries state was plain text | Added icon + descriptive empty state |
| Edit save success not confirmed to user | Added green success banner on overview tab |

---

## Test Scenarios

### Test Dashboard Access End-to-End
1. Sign in with a user who has a claimed business
2. Navigate to `/dashboard`
3. ✅ Dashboard loads with correct business name in header
4. ✅ 4 metric cards show (search appearances, enquiries, rating, reviews)
5. ✅ Overview tab active by default
6. ✅ 5 tabs visible: overview, enquiries, images, insights, edit listing

### Test Dashboard Authentication
1. Open `/dashboard` while signed out
2. ✅ Redirected to `/auth/signin` by AuthGuard
3. Sign in → ✅ Redirected back to dashboard
4. Sign out from dashboard
5. ✅ Redirected to `/auth/signin`
6. Try accessing `/dashboard` with expired token
7. ✅ 401 from API → sign out flow triggered

### Test Dashboard Business Loading
1. Sign in as User A (claimed Business X)
2. ✅ Dashboard shows Business X name, description, status
3. ✅ Business loaded via `/api/businesses/mine` (server enforces ownership)
4. Try modifying request to load a different businessId
5. ✅ Not possible — no businessId URL param; server uses `claimed_by = user.id`

### Test Dashboard Metrics
1. Approve 2 reviews (ratings 4 and 5) for Business X
2. ✅ Dashboard "Average rating" shows 4.5★
3. ✅ "Total reviews" shows 2
4. Search for Business X twice using AI search
5. ✅ "Search appearances" count increases
6. Receive 3 enquiries
7. ✅ "Enquiries received" shows 3

### Test Dashboard Enquiry View
1. Submit 2 enquiries to Business X (as buyer)
2. Sign in as owner → go to dashboard → Enquiries tab
3. ✅ Both enquiries shown with name, company, email, date
4. ✅ "Reply →" mailto link present on each enquiry
5. ✅ Clicking Reply opens email client with pre-filled subject
6. ✅ Enquiries for OTHER businesses not shown

### Test Dashboard Search Appearance Count
1. Run 3 AI searches that return Business X
2. ✅ Dashboard shows searchAppearances ≥ 3
3. ✅ Count is for last 30 days only

### Test Dashboard AI Insights
1. Go to dashboard → Insights tab
2. ✅ "Run an analysis to see..." placeholder shown
3. Click "Run analysis"
4. ✅ Loading spinner shown on button
5. ✅ Results shown (or error banner if AI unavailable)
6. Temporarily break API (wrong key)
7. ✅ Error banner shown: "Analysis failed — ..." with dismiss button

### Test Dashboard Empty State
1. Sign in as new owner with no enquiries, no reviews
2. ✅ Metrics all show 0 / 0.0★
3. ✅ Enquiries tab shows mail icon + "No enquiries yet" message
4. ✅ Insights tab shows placeholder text (not blank)

### Test Dashboard API Failure
1. Temporarily block `/api/businesses/mine` (return 500)
2. Load dashboard
3. ✅ Error state shown: "Something went wrong" with error message
4. ✅ "Try again" button visible
5. ✅ NOT shown as "No claimed business found" (wrong message)
6. Click "Try again"
7. ✅ Dashboard retries load

### Test Dashboard Refresh
1. Load dashboard
2. Receive a new enquiry from another browser
3. Click refresh button (↺)
4. ✅ Enquiry count updates
5. ✅ loadBusiness() re-runs with same token

### Test Dashboard Browser Back Navigation
1. Go to dashboard → navigate to /directory → press browser back
2. ✅ Dashboard reloads correctly
3. ✅ Session still valid — no unnecessary sign out

### Test Dashboard Business Data Isolation
1. User A owns Business X, User B owns Business Y
2. User A signs in → dashboard shows Business X only
3. User B signs in → dashboard shows Business Y only
4. ✅ No cross-contamination possible:
   - `/api/businesses/mine` returns only `claimed_by = user.id`
   - `/api/enquiries?businessId=...` verifies `claimed_by = user.id`
   - PATCH `/api/businesses/<id>` verifies `claimed_by = user.id`

### Test Dashboard Logout
1. Click "Sign out" button in dashboard header
2. ✅ `signOut()` called
3. ✅ `router.replace('/auth/signin')` — no history entry
4. ✅ Pressing browser back does not return to dashboard
5. ✅ All session data cleared

### Test Edit Listing
1. Go to dashboard → "Edit listing" tab
2. Update description → click "Save changes"
3. ✅ Loading state shown on button
4. ✅ Redirected to overview tab with green success banner
5. ✅ New description visible on overview tab
6. ✅ Check Supabase — `businesses.description` updated
7. ✅ Check `/business/<slug>` — public listing shows updated description

### Test Edit Listing Ownership
1. User A's token used to PATCH User B's business ID
2. ✅ 403: "You are not authorised to edit this listing"
3. ✅ PATCH uses `business.id` from server-loaded data, not URL param

---

## Exit Criteria Checklist

- [ ] Dashboard requires authentication — unauthenticated users redirected
- [ ] Correct business loaded for each user (ownership enforced server-side)
- [ ] Enquiries fetched with Bearer token — owners see only their enquiries
- [ ] Metrics show accurate values (rating, review count, search appearances, enquiries)
- [ ] Empty states shown correctly on all tabs
- [ ] API failure (non-404) shows error state with retry button
- [ ] AI insights error shown as dismissible banner (not silent)
- [ ] Edit listing saves successfully and updates public profile
- [ ] Refresh button reloads dashboard data
- [ ] Sign out redirects to /auth/signin
- [ ] No cross-business data accessible
- [ ] Milestone 8 approved by Product Owner
