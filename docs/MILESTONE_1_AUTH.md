# Milestone 1 — Registration & Authentication
## Code Review Findings + Test Checklist

---

## Code Review Results

### ✅ Supabase Auth Configuration
- `lib/supabase.js` — browser client uses `NEXT_PUBLIC_SUPABASE_ANON_KEY` only
- `lib/supabase.js` — throws on missing env vars (fails fast, clear error)
- `lib/supabase.js` — `getAdminClient()` uses `SUPABASE_SERVICE_ROLE_KEY`, server-side only
- `lib/supabase.js` — `autoRefreshToken: true`, `persistSession: true`, `detectSessionInUrl: true`

### ✅ lib/auth.js
- `signInWithEmail()` — sends OTP magic link with correct `emailRedirectTo` (`/auth/callback`)
- `signOut()` — calls `supabase.auth.signOut()`, returns `{ error }` for caller to handle
- `getSession()` — one-shot session fetch
- `getUser()` — one-shot user fetch
- `onAuthChange()` — returns unsubscribe function; exposes both session and event type

### ✅ Magic Link Flow
1. User enters email on `/auth/signin`
2. `signInWithEmail()` calls `supabase.auth.signInWithOtp()`
3. Supabase sends email with link pointing to `/auth/callback`
4. User clicks link → Supabase JS detects token in URL hash via `detectSessionInUrl: true`
5. `onAuthStateChange` fires with `SIGNED_IN` event
6. `/auth/callback` catches event → redirects to `/dashboard` (or `?redirect=` param)

### ✅ Redirect After Authentication
- `/auth/signin` — checks `router.query.redirect`, falls back to `/dashboard`
- `/auth/callback` — checks `?redirect=` URL param, validates it starts with `/` and not `/auth`
- Both pages redirect authenticated users immediately on mount

### ✅ Session Persistence
- Supabase stores session in localStorage + cookie (both set automatically)
- `useSession` hook reads session on mount AND subscribes to `onAuthStateChange`
- Token auto-refresh handled by `autoRefreshToken: true` in client config
- Browser refresh: session reloaded from localStorage on next page load

### ✅ Logout Implementation
- `signOut()` in `lib/auth.js` calls `supabase.auth.signOut()`
- Supabase clears all auth cookies and localStorage entries
- Nav avatar onClick calls `signOut()` — no redirect needed (session change triggers `useSession` update)
- `useSession` reacts to `SIGNED_OUT` event → sets `session: null`

### ✅ Auth State Listener and Cleanup
- `useSession` subscribes via `supabase.auth.onAuthStateChange()`
- Cleanup function returned from `useEffect` calls `subscription.unsubscribe()`
- Prevents memory leaks on component unmount

### ✅ Route Protection
- `middleware.js` checks for Supabase auth cookie on `/dashboard`, `/profile`, `/shortlist`, `/admin/*`
- Unauthenticated requests are redirected to `/auth/signin?redirect=<original-path>`
- Cookie detection covers all Supabase v2 cookie name patterns

### ✅ Profile Creation Trigger
- `handle_new_user()` PL/pgSQL function fires `AFTER INSERT ON auth.users`
- Inserts into `profiles` with `ON CONFLICT DO NOTHING` (idempotent)
- Profile created automatically on every sign-up, including magic link first sign-in

### ✅ Onboarding Progress Trigger
- `handle_new_user_onboarding()` fires `AFTER INSERT ON auth.users`
- Creates `onboarding_progress` record with all steps defaulting to false
- `UNIQUE(user_id)` prevents duplicates

### ✅ No Secrets in Frontend
- `SUPABASE_SERVICE_ROLE_KEY` never referenced in any `pages/*.js` or `components/*.js`
- `ANTHROPIC_API_KEY` never referenced in frontend code
- `getAdminClient()` only called from `pages/api/*.js`
- All AI calls in `pages/api/search.js`, `pages/api/intelligence.js`, `pages/api/mapper.js`

---

## Test Scenarios

### Test Registration End-to-End
1. Go to `/auth/register`
2. Enter full name and valid email → click Continue
3. Enter business name, type, location → click Submit
4. ✅ Success screen shown with next steps
5. ✅ Check Supabase `businesses` table — row created with `status='pending_review'`
6. ✅ Check email inbox — magic link received
7. ✅ Check Supabase `profiles` table — row auto-created for this email
8. ✅ Check Supabase `onboarding_progress` table — row auto-created

### Test Magic Link Login End-to-End
1. Go to `/auth/signin`, enter email → Send login link
2. ✅ "Check your inbox" screen shown
3. Click magic link in email
4. ✅ Lands on `/auth/callback` — spinner shown
5. ✅ Redirects to `/dashboard`
6. ✅ Nav shows avatar initials instead of Sign in button

### Test Redirect After Login
1. While signed out, go to `/dashboard` directly
2. ✅ Redirected to `/auth/signin?redirect=/dashboard`
3. Sign in with magic link
4. ✅ After callback, lands on `/dashboard` (not homepage)

### Test Expired Login Link
1. Request a magic link
2. Wait 1 hour OR click the link a second time
3. ✅ `/auth/callback` shows "Link expired" error after 8 second timeout
4. ✅ "Request a new login link" button shown

### Test Login Link Reuse
1. Request a magic link
2. Click the link once → signed in successfully
3. Copy the link URL, paste into new tab
4. ✅ Supabase rejects the token (one-time use)
5. ✅ `/auth/callback` shows "Link expired" error

### Test Invalid Email Format
1. On `/auth/signin`, enter `notanemail`
2. ✅ Error: "Please enter a valid email address"
3. Enter `user@` → ✅ same error
4. Enter `` (empty) → ✅ "Please enter your email address"

### Test Empty Email
1. Click "Send login link" with empty field
2. ✅ Error shown, no network request made

### Test Duplicate Email Registration
1. Register with email A
2. Register again with email A (different business)
3. ✅ Second listing created (email on listing is just contact info, not unique)
4. ✅ Magic link sent again — sign in still works
5. ✅ Dashboard shows first claimed business (not duplicate)

### Test Session Persistence
1. Sign in via magic link
2. Refresh the browser
3. ✅ Still signed in — Nav shows avatar
4. ✅ `/dashboard` loads without redirect

### Test Session Timeout
- Supabase access tokens expire after 1 hour
- `autoRefreshToken: true` refreshes automatically using the refresh token
- Refresh token valid for 7 days (Supabase default)
- After 7 days of inactivity: next page load → `onAuthStateChange` fires `SIGNED_OUT` → redirect to signin

### Test Unauthenticated Dashboard Access
1. Clear all cookies and localStorage
2. Go to `/dashboard`
3. ✅ Redirected to `/auth/signin?redirect=/dashboard`

### Test Logout End-to-End
1. Sign in
2. Click avatar in Nav
3. ✅ `signOut()` called → Supabase clears session
4. ✅ Nav immediately shows "Sign in" button
5. ✅ Going to `/dashboard` redirects to signin

### Test Browser Refresh After Logout
1. Sign in, then sign out
2. Refresh the page
3. ✅ Still signed out — no session in localStorage
4. ✅ `/dashboard` still redirects to signin

### Test Multiple Login Requests
1. Go to `/auth/signin`
2. Click "Send login link" 3 times rapidly
3. ✅ After 3rd request, button shows "Too many login requests" error
4. ✅ Supabase-level rate limiting also applies

---

## Exit Criteria Checklist

- [ ] All test scenarios above pass in a live Supabase project
- [ ] No `SUPABASE_SERVICE_ROLE_KEY` or `ANTHROPIC_API_KEY` in browser bundle (check Network tab)
- [ ] `/dashboard` returns 302 redirect when not signed in
- [ ] `profiles` row exists after magic link sign-in
- [ ] `onboarding_progress` row exists after magic link sign-in
- [ ] Sign out fully clears session — confirmed in Application → Local Storage (empty `sb-*` keys)
- [ ] Code review sign-off from developer
- [ ] Milestone 1 approved by Product Owner

---

## Supabase Configuration Checklist (do these in the Supabase Dashboard)

1. **Authentication → URL Configuration**
   - Site URL: `https://plasticbridge.co.uk` (or your dev URL)
   - Redirect URLs: add `http://localhost:3000/auth/callback` and `https://plasticbridge.co.uk/auth/callback`

2. **Authentication → Email Templates**
   - Confirm the "Magic Link" template points users to click the link
   - Optionally customise subject line to "Sign in to PlasticBridge"

3. **Authentication → Settings**
   - Confirm session duration (default: 3600 seconds access token, 604800 refresh token)
   - Email OTP expiry: default 3600 seconds (1 hour) — adequate for Milestone 1

4. **Database → Triggers**
   - Confirm `on_auth_user_created` trigger exists on `auth.users`
   - Confirm `on_auth_user_created_onboarding` trigger exists on `auth.users`
   - Test by creating a user manually in Auth → Users → Add User

5. **Storage**
   - Create bucket named `listing-images` for Phase 2 image uploads (not required for Milestone 1)
