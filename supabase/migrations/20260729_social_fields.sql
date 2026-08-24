-- Migration: 20260729_social_fields
-- Purpose: Add social media URL fields to businesses and profiles
-- Safe to run multiple times (IF NOT EXISTS)

-- ─── businesses social fields ────────────────────────────────
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS youtube_url    text;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS linkedin_url   text;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS twitter_url    text;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS instagram_url  text;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS facebook_url   text;

-- ─── profiles social fields ───────────────────────────────────
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS website_url    text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS linkedin_url   text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS youtube_url    text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS twitter_url    text;

-- ─── Update handle_new_user trigger ──────────────────────────
-- Pull name and avatar from OAuth provider metadata (Google/GitHub/LinkedIn)
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url, created_at, updated_at)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      NEW.raw_user_meta_data->>'login'
    ),
    COALESCE(
      NEW.raw_user_meta_data->>'avatar_url',
      NEW.raw_user_meta_data->>'picture'
    ),
    now(),
    now()
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
