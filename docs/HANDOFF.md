# PlasticBridge — Project Handoff Document

## What It Is
PlasticBridge is a Next.js 14 (Pages Router) + Supabase platform connecting the UK plastic circular economy. It covers 6 actor types: recyclers, mould makers, raw material suppliers, 3D printers, waste collectors, and manufacturers.

**Stack:** Next.js 14 (Pages Router) · Supabase (PostgreSQL + Auth) · Anthropic Claude API · Resend (optional email) · Vercel (hosting)

---

## Quick Start

```bash
npm install
cp .env.example .env.local
# Fill in .env.local with your Supabase and Anthropic keys
npm run dev
```

Then in Supabase SQL Editor, run in order:
1. `supabase/schema.sql`
2. `supabase/migrations/20260721_fix_rls_policies.sql`
3. `supabase/migrations/20260721_fix_businesses_rls.sql`
4. `supabase/migrations/20260728_production_readiness.sql`

---

## Auth Features
- **Magic link** — email sign-in via Supabase OTP (no password needed)
- **Social OAuth** — Google, GitHub, LinkedIn (enable in Supabase dashboard)
- **Password reset** — `/auth/forgot-password` → email → `/auth/reset-password`
- **Registration** — `/auth/register` — 2-step: personal details + business listing

### Social OAuth setup (Supabase dashboard → Authentication → Providers)
Each provider needs Client ID + Secret. Callback URL: `https://<project>.supabase.co/auth/v1/callback`
- **Google:** console.cloud.google.com
- **GitHub:** github.com/settings/developers
- **LinkedIn:** linkedin.com/developers → enable "Sign In with LinkedIn using OpenID Connect" → use `linkedin_oidc` as provider

### Password reset email setup
Supabase → Authentication → Email Templates → Password Reset → set redirect URL to `https://plasticbridge.co.uk/auth/reset-password`

---

## Database — 16 Tables

| Table | Purpose |
|---|---|
| `profiles` | User profiles — auto-created by trigger on sign-up |
| `onboarding_progress` | 5-step onboarding tracker — auto-created by trigger |
| `businesses` | Business directory listings |
| `listing_claims` | Ownership claim requests |
| `reviews` | Business reviews (moderation required) |
| `review_reports` | User reports of inappropriate reviews |
| `enquiries` | Buyer → business enquiries |
| `saved_listings` | Anonymous shortlist by session_id |
| `search_logs` | AI search query log (anonymous) |
| `opportunities` | Tenders, grants, events, industry news |
| `collection_points` | Plastic collection point map data |
| `listing_images` | Business photo uploads (Supabase Storage) |
| `notifications` | In-app notifications for users |
| `audit_logs` | All admin actions logged here |
| `featured_listings` | Featured business slots (future use) |
| `user_roles` | RBAC roles (future use — currently unused, admin uses shared key) |

---

## Environment Variables

```
NEXT_PUBLIC_SUPABASE_URL        # Supabase project URL
NEXT_PUBLIC_SUPABASE_ANON_KEY   # Supabase anon key (public)
SUPABASE_SERVICE_ROLE_KEY       # Supabase service role key (SECRET — server only)
ANTHROPIC_API_KEY               # Anthropic API key (SECRET — server only)
NEXT_PUBLIC_SITE_URL            # https://plasticbridge.co.uk
RESEND_API_KEY                  # Optional — enquiry email notifications
RESEND_FROM_EMAIL               # Optional — sender address
NEXT_PUBLIC_ADMIN_KEY           # Strong random string — admin gate (min 32 chars)
```

---

## Security Rules (never break these)

1. `ANTHROPIC_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` — **NEVER in browser code**
2. `getAdminClient()` — **ONLY in `pages/api/*`**
3. `status='pending_review'` hardcoded on listing creation — cannot be bypassed
4. Admin key from **header only** — body fallback removed everywhere
5. `force:true` on claim approval **requires admin key**
6. `GET /api/enquiries` **requires Bearer token + ownership**
7. `PATCH /api/reviews` **requires admin key**

---

## Admin Pages

All at `/admin/*` — gated by `NEXT_PUBLIC_ADMIN_KEY` entered at unlock screen.

| Page | Purpose |
|---|---|
| `/admin/claims` | Review + approve/reject ownership claims |
| `/admin/reviews` | Moderate reviews (approve/reject/flag) |
| `/admin/listings` | Approve/reject/suspend business listings |
| `/admin/audit-logs` | View all admin actions |

**Production note:** Replace shared-key admin gate with Supabase `user_roles` RBAC before scaling.

---

## Onboarding Steps

5-step tracker shown at `/profile` until all complete:

| Step | Triggered by |
|---|---|
| `step_profile` | PATCH `/api/profiles` with full_name set |
| `step_listing` | POST `/api/businesses` — email matched to profile |
| `step_claimed` | POST `/api/claim/approve` — claim approved |
| `step_images` | POST `/api/listing-images` — first upload |
| `step_enquiry` | POST `/api/enquiries` — sender has a profile |

---

## Known Limitations (accepted for v1)

| ID | Issue | Severity | Plan |
|---|---|---|---|
| M11-01 | In-memory rate limiting resets on restart | Medium | Upgrade to Redis/Upstash |
| M11-02 | AI context capped at 150-200 businesses | Medium | Vector search at scale |
| M11-03 | No pagination on directory (max 48) | Medium | Frozen scope |
| M11-04 | Collection map has no live map | Low | Future feature |
| M11-05 | Admin gated by shared secret | Medium | RBAC via user_roles |
| M11-06 | No enquiry deduplication | Low | By design |
| M11-07 | NEXT_PUBLIC_ADMIN_KEY visible in browser | Low | Also validated server-side |
| M11-08 | ImageUpload needs Supabase Storage bucket | Setup | Create `listing-images` bucket |

---

## Supabase Storage Setup (required for image uploads)

1. Supabase dashboard → Storage → New bucket
2. Name: `listing-images`
3. Public: **yes** (for public image URLs)
4. Add policy: authenticated users can INSERT, public can SELECT

---

## Deployment

1. Push to GitHub
2. Connect to Vercel — auto-detects Next.js
3. Set all environment variables in Vercel dashboard
4. Set region to `lhr1` (London) for UK latency
5. Set production domain + SSL
6. Add production URL to Supabase Auth → URL Configuration → Redirect URLs

---

## File Structure

```
pages/
  auth/     signin, register, callback, forgot-password, reset-password
  admin/    claims, reviews, listings, audit-logs
  api/      all API routes
  business/ [id].js — business profile
components/ Nav, Footer, BusinessCard, ListingModal, ClaimModal, ReviewModal, ImageUpload, AuthGuard, SEO
lib/        supabase.js, auth.js, validate.js
hooks/      useSession.js, useSessionId.js
supabase/   schema.sql, migrations/
docs/       MILESTONE_1 through MILESTONE_11
public/     favicon.svg, robots.txt, og-image.svg
```
