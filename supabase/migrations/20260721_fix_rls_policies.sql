-- Migration: 20260721_fix_rls_policies
-- Purpose: Fix RLS policies on profiles and onboarding_progress
-- Issue 1: "Service role full access" policies missing FOR ALL
-- Issue 2: profiles missing INSERT policy for authenticated users
-- Issue 3: onboarding_progress missing explicit INSERT policy

-- ─── PROFILES ────────────────────────────────────────────────

-- Drop and recreate all profile policies cleanly
DROP POLICY IF EXISTS "Users can view own profile"   ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Service role full access"     ON profiles;

-- Users can only SELECT their own row
CREATE POLICY "profiles_select_own"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

-- Users can INSERT their own row (needed for API fallback upsert)
CREATE POLICY "profiles_insert_own"
  ON profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Users can UPDATE their own row
CREATE POLICY "profiles_update_own"
  ON profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Service role bypasses RLS entirely — this policy is belt-and-suspenders
-- The getAdminClient() uses service role key which bypasses RLS automatically
CREATE POLICY "profiles_service_role_all"
  ON profiles FOR ALL
  USING (true)
  WITH CHECK (true);

-- ─── ONBOARDING PROGRESS ──────────────────────────────────────

DROP POLICY IF EXISTS "Users can manage own onboarding" ON onboarding_progress;
DROP POLICY IF EXISTS "Service role full access"        ON onboarding_progress;

-- Users can SELECT their own row
CREATE POLICY "onboarding_select_own"
  ON onboarding_progress FOR SELECT
  USING (auth.uid() = user_id);

-- Users can INSERT their own row
CREATE POLICY "onboarding_insert_own"
  ON onboarding_progress FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can UPDATE their own row
CREATE POLICY "onboarding_update_own"
  ON onboarding_progress FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Service role full access
CREATE POLICY "onboarding_service_role_all"
  ON onboarding_progress FOR ALL
  USING (true)
  WITH CHECK (true);

-- Verify: no user can SELECT another user's profile
-- Test query (run as user A, should return 0 rows for user B's id):
-- SELECT * FROM profiles WHERE id = '<user-b-id>';
