-- Migration: 20260721_fix_businesses_rls
-- Purpose: Fix businesses table RLS policies
-- Issues fixed:
-- 1. "Service role full access" missing FOR ALL
-- 2. INSERT policy missing (anon users need to submit listings)
-- 3. Public SELECT must enforce status='approved' at DB level

-- Drop existing policies
DROP POLICY IF EXISTS "Public can view approved businesses" ON businesses;
DROP POLICY IF EXISTS "Owners can update own listing"       ON businesses;
DROP POLICY IF EXISTS "Service role full access"            ON businesses;

-- Public can only SELECT approved listings
CREATE POLICY "businesses_select_approved"
  ON businesses FOR SELECT
  USING (status = 'approved');

-- Anyone can INSERT (listing creation is public — status hardcoded to pending_review in API)
CREATE POLICY "businesses_insert_public"
  ON businesses FOR INSERT
  WITH CHECK (
    status = 'pending_review' AND
    featured = false AND
    verified = false AND
    claimed = false
  );

-- Only claimed owner can UPDATE their own listing
CREATE POLICY "businesses_update_owner"
  ON businesses FOR UPDATE
  USING (auth.uid() = claimed_by)
  WITH CHECK (auth.uid() = claimed_by);

-- Service role bypasses RLS (used by getAdminClient())
CREATE POLICY "businesses_service_role_all"
  ON businesses FOR ALL
  USING (true)
  WITH CHECK (true);

-- Verify: run these queries as anon to confirm they return 0 rows
-- SELECT * FROM businesses WHERE status = 'pending_review';  -- should be empty
-- SELECT * FROM businesses WHERE status = 'rejected';        -- should be empty
-- SELECT * FROM businesses WHERE status = 'suspended';       -- should be empty
-- SELECT * FROM businesses WHERE status = 'archived';        -- should be empty
