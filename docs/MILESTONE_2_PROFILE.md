# Milestone 2 — User Onboarding & Profile Setup
## Code Review Findings + Test Checklist

---

## Code Review Results

### ✅ profiles table
- `id` is FK to `auth.users(id)` with `ON DELETE CASCADE` — profile deleted when user deleted
- `email` set from JWT on creation — cannot be spoofed or changed via API
- `onboarding_done` boolean tracks overall completion
- No sensitive fields exposed in GET response (returns explicit column list, not `*`)

### ✅ onboarding_progress table
- `UNIQUE(user_id)` prevents duplicate rows per user
- 5 step booleans: `step_listing`, `step_claimed`, `step_profile`, `step_images`, `step_enquiry`
- `completed_at` set automatically when all 5 steps are true
- `ON DELETE CASCADE` — removed when user deleted

### ✅ Supabase triggers (schema.sql)
- `handle_new_user()` — fires `AFTER INSERT ON auth.users` → inserts into `profiles`
- `handle_new_user_onboarding()` — fires `AFTER INSERT ON auth.users` → inserts into `onboarding_progress`
- Both use `ON CONFLICT DO NOTHING` — idempotent, safe to run multiple times
- Both use `SECURITY DEFINER` — run with elevated privileges, not caller's role

### ✅ RLS policies (fixed in migration 20260721_fix_rls_policies.sql)
- `profiles_select_own` — SELECT using `auth.uid() = id`
- `profiles_insert_own` — INSERT with CHECK `auth.uid() = id`
- `profiles_update_own` — UPDATE using `auth.uid() = id` WITH CHECK `auth.uid() = id`
- `profiles_service_role_all` — service role bypass for API routes
- Same pattern for `onboarding_progress` with `user_id` instead of `id`
- **User A cannot SELECT, INSERT, or UPDATE User B's profile**

### ✅ /api/profiles
- All methods require valid Bearer token — 401 on missing or invalid token
- `user.id` from JWT used for all DB queries — user cannot access other profiles
- Email field excluded from PATCH allowed list — read-only after creation
- Server-side validation: `full_name` (2-100 chars), `phone` (format), `company_name` (≤200), `avatar_url` (HTTPS)
- Fallback upsert on GET if trigger hasn't fired — idempotent
- PATCH returns `404` if profile not found (not 500)
- PATCH marks `step_profile = true` in onboarding when `full_name` is set

### ✅ /api/onboarding (new)
- GET returns progress + `{ completed, total, allDone }`
- PATCH only allows setting steps to `true` — cannot roll back steps
- Ownership enforced: `eq('user_id', user.id)`
- Auto-creates row if missing (trigger fallback)
- Sets `completed_at` and `profiles.onboarding_done = true` when all steps done

### ✅ Profile page (/profile)
- Wrapped in `AuthGuard` — redirects to `/auth/signin` if not authenticated
- Loads profile AND onboarding progress in parallel (`Promise.all`)
- Client-side validation matches server-side rules
- Email field shown as read-only (disabled input)
- Onboarding progress tracker with 5 steps shown until all complete
- `signOut()` followed by `router.replace('/auth/signin')`

---

## Fixes Applied vs Previous Version

| Issue | Fix |
|---|---|
| RLS "Service role full access" missing `FOR ALL` | Recreated with explicit `FOR ALL` in migration |
| `profiles` missing INSERT policy | Added `profiles_insert_own` |
| `onboarding_progress` missing INSERT policy | Added `onboarding_insert_own` |
| No `/api/onboarding` route | Created with GET + PATCH |
| No server validation on `full_name` length | Added 2-100 char validation |
| No server validation on `phone` format | Added regex validation |
| No `avatar_url` HTTPS validation | Added HTTPS prefix check |
| PATCH allowed empty-string updates | Converts empty string to null |
| Profile page missing | Rebuilt with onboarding tracker |

---

## Test Scenarios

### Test New User Onboarding End-to-End
1. Register a new account via `/auth/register`
2. Click magic link → land on `/dashboard`
3. Go to `/profile`
4. ✅ Onboarding tracker shown with 0/5 steps complete
5. Fill in full name + phone → Save
6. ✅ `step_profile` turns green in tracker
7. ✅ Check Supabase `profiles` table — `full_name` updated
8. ✅ Check `onboarding_progress` — `step_profile = true`

### Test First Login Profile Creation
1. New magic link sign-in (first time)
2. GET `/api/profiles` with Bearer token
3. ✅ Returns profile (created by trigger or fallback)
4. ✅ Check Supabase: exactly ONE row in `profiles` for this user
5. ✅ Check Supabase: exactly ONE row in `onboarding_progress` for this user

### Test Duplicate Profile Prevention
1. Sign in as same user twice (two browser tabs)
2. Both call POST `/api/profiles`
3. ✅ Only one row exists — upsert with `ON CONFLICT DO NOTHING`
4. ✅ No 409 or 500 error returned

### Test Profile Update End-to-End
1. Sign in, go to `/profile`
2. Change full name to "Jane Smith" → Save
3. ✅ Success toast shown
4. ✅ Refresh page — "Jane Smith" still shown (persisted)
5. ✅ Check Supabase `profiles` — `full_name = 'Jane Smith'`, `updated_at` changed

### Test Profile Data Persistence
1. Update profile → sign out → sign back in
2. Go to `/profile`
3. ✅ Full name and phone still populated from database

### Test Incomplete Onboarding Resume
1. Complete step 1 (profile) only
2. Sign out → sign back in
3. Go to `/profile`
4. ✅ Step 1 shows green tick, steps 2-5 show pending
5. ✅ `step_profile = true` in database retained

### Test Completed Onboarding State
1. Complete all 5 steps
2. ✅ Progress bar fills to 100%
3. ✅ "Setup complete!" banner replaces tracker
4. ✅ `onboarding_progress.completed_at` is set in database
5. ✅ `profiles.onboarding_done = true`

### Test Invalid Profile Data
1. Enter full name = "A" (1 char) → Save
2. ✅ Client error: "Name must be at least 2 characters"
3. ✅ No API request made
4. Bypass client, POST directly to `/api/profiles` PATCH with `full_name: "A"`
5. ✅ 400 returned: `full_name: must be at least 2 characters`

### Test Empty Required Profile Data
1. Clear full name field (empty string) → Save
2. ✅ No error — name is optional, empty string converted to null
3. ✅ Profile saved with `full_name = null`

### Test Invalid Email Update
1. PATCH `/api/profiles` with `{ "email": "hacker@evil.com" }`
2. ✅ Email field ignored — not in ALLOWED list
3. ✅ Profile email still set to original value from JWT

### Test Unauthenticated Profile Access
1. GET `/api/profiles` with no Authorization header
2. ✅ 401: "Not authenticated — Bearer token required"
3. PATCH `/api/profiles` with no token
4. ✅ 401 returned

### Test User Profile Data Isolation
1. Sign in as User A — get their Bearer token
2. GET `/api/profiles` with User A's token
3. ✅ Returns only User A's profile (enforced by `eq('id', user.id)`)
4. Attempt to PATCH with `{ id: "<user-b-id>" }` in body
5. ✅ User B's profile unchanged — `id` not in ALLOWED update list

### Test Multiple User Profile Isolation
1. Create User A and User B
2. Sign in as User A, update `full_name = "User A"`
3. Sign in as User B, update `full_name = "User B"`
4. ✅ Each user's GET returns only their own data
5. ✅ Supabase: two separate rows, each correct

---

## Exit Criteria Checklist

- [ ] Profile auto-created for every new user (verify in Supabase Auth → Users → trigger test)
- [ ] `onboarding_progress` auto-created for every new user
- [ ] Profile update persists on page refresh
- [ ] Onboarding steps retained after sign out / sign in
- [ ] User A cannot access User B's profile via API
- [ ] Empty/invalid data handled correctly (client + server)
- [ ] Email field cannot be changed
- [ ] No duplicate profiles created under any condition
- [ ] RLS migration applied: `20260721_fix_rls_policies.sql`
- [ ] Milestone 2 approved by Product Owner

---

## Migration to Run

After applying `supabase/schema.sql`, run this in Supabase SQL Editor:

```
supabase/migrations/20260721_fix_rls_policies.sql
```
