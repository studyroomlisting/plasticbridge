-- PlasticBridge — Complete Supabase Schema
-- Run this once in Supabase SQL Editor: Dashboard → SQL Editor → New query → Paste → Run
-- Version: 1.0 | Milestone 1 — Authentication + Registration

-- ─────────────────────────────────────────────────────────────
-- EXTENSIONS
-- ─────────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm"; -- for full-text search

-- ─────────────────────────────────────────────────────────────
-- PROFILES
-- Auto-created for every new auth.users record via trigger.
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS profiles (
  id              uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email           text,
  full_name       text,
  phone           text,
  company_name    text,
  avatar_url      text,
  onboarding_done boolean DEFAULT false,
  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now()
);
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own profile"   ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Service role full access"     ON profiles USING (true) WITH CHECK (true);

-- ─────────────────────────────────────────────────────────────
-- TRIGGER: auto-create profile on new user sign up
-- Fires AFTER INSERT on auth.users
-- ─────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, created_at, updated_at)
  VALUES (NEW.id, NEW.email, now(), now())
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ─────────────────────────────────────────────────────────────
-- ONBOARDING PROGRESS
-- Auto-created alongside profile.
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS onboarding_progress (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  step_listing    boolean DEFAULT false,  -- has submitted a listing
  step_claimed    boolean DEFAULT false,  -- has claimed a listing
  step_profile    boolean DEFAULT false,  -- has completed profile
  step_images     boolean DEFAULT false,  -- has uploaded at least one image
  step_enquiry    boolean DEFAULT false,  -- has sent or received an enquiry
  completed_at    timestamptz,
  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now(),
  UNIQUE(user_id)
);
ALTER TABLE onboarding_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own onboarding" ON onboarding_progress USING (auth.uid() = user_id);
CREATE POLICY "Service role full access" ON onboarding_progress USING (true) WITH CHECK (true);

-- TRIGGER: auto-create onboarding_progress alongside profile
CREATE OR REPLACE FUNCTION handle_new_user_onboarding()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.onboarding_progress (user_id, created_at, updated_at)
  VALUES (NEW.id, now(), now())
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_onboarding ON auth.users;
CREATE TRIGGER on_auth_user_created_onboarding
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user_onboarding();

-- ─────────────────────────────────────────────────────────────
-- BUSINESSES (directory listings)
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS businesses (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL,
  slug            text UNIQUE,
  category        text NOT NULL CHECK (category IN ('recycler','mould','supplier','3dprint','waste','manufacturer')),
  location        text,
  region          text,
  email           text,
  phone           text,
  website         text,
  description     text,
  tags            text[] DEFAULT '{}',
  certifications  text[] DEFAULT '{}',
  founded         text,
  employees       text,
  capacity        text,
  rating          numeric(3,2) DEFAULT 0 CHECK (rating >= 0 AND rating <= 5),
  review_count    integer DEFAULT 0,
  featured        boolean DEFAULT false,
  verified        boolean DEFAULT false,
  claimed         boolean DEFAULT false,
  claimed_by      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  status          text DEFAULT 'pending_review' CHECK (status IN ('draft','pending_review','approved','rejected','suspended','archived')),
  rejection_reason text,
  fts             tsvector GENERATED ALWAYS AS (
    to_tsvector('english', coalesce(name,'') || ' ' || coalesce(location,'') || ' ' || coalesce(description,'') || ' ' || array_to_string(tags,' '))
  ) STORED,
  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS businesses_status_idx    ON businesses(status);
CREATE INDEX IF NOT EXISTS businesses_category_idx  ON businesses(category);
CREATE INDEX IF NOT EXISTS businesses_slug_idx      ON businesses(slug);
CREATE INDEX IF NOT EXISTS businesses_fts_idx       ON businesses USING GIN(fts);
CREATE INDEX IF NOT EXISTS businesses_rating_idx    ON businesses(rating DESC);
ALTER TABLE businesses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can view approved businesses" ON businesses FOR SELECT USING (status = 'approved');
CREATE POLICY "Owners can update own listing"       ON businesses FOR UPDATE USING (auth.uid() = claimed_by);
CREATE POLICY "Service role full access"            ON businesses USING (true) WITH CHECK (true);

-- TRIGGER: auto-generate slug from name on insert
CREATE OR REPLACE FUNCTION generate_business_slug()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  base_slug text;
  final_slug text;
  counter integer := 0;
BEGIN
  base_slug := lower(regexp_replace(regexp_replace(NEW.name, '[^a-zA-Z0-9\s-]', '', 'g'), '\s+', '-', 'g'));
  base_slug := trim(both '-' from base_slug);
  base_slug := substring(base_slug, 1, 60);
  final_slug := base_slug;
  WHILE EXISTS (SELECT 1 FROM businesses WHERE slug = final_slug AND id != NEW.id) LOOP
    counter := counter + 1;
    final_slug := base_slug || '-' || counter;
  END LOOP;
  NEW.slug := final_slug;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS before_business_insert ON businesses;
CREATE TRIGGER before_business_insert
  BEFORE INSERT ON businesses
  FOR EACH ROW EXECUTE FUNCTION generate_business_slug();

-- TRIGGER: recalculate rating when review is approved/rejected
CREATE OR REPLACE FUNCTION update_business_rating()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  UPDATE businesses SET
    rating = COALESCE((SELECT AVG(rating)::numeric(3,2) FROM reviews WHERE business_id = COALESCE(NEW.business_id, OLD.business_id) AND status = 'approved'), 0),
    review_count = (SELECT COUNT(*) FROM reviews WHERE business_id = COALESCE(NEW.business_id, OLD.business_id) AND status = 'approved'),
    updated_at = now()
  WHERE id = COALESCE(NEW.business_id, OLD.business_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_review_change ON reviews;

-- ─────────────────────────────────────────────────────────────
-- LISTING CLAIMS
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS listing_claims (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id      uuid REFERENCES businesses(id) ON DELETE CASCADE,
  requester_name   text NOT NULL,
  requester_email  text NOT NULL,
  requester_role   text,
  status           text DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  reviewed_at      timestamptz,
  created_at       timestamptz DEFAULT now(),
  UNIQUE(business_id, requester_email)
);
ALTER TABLE listing_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role full access" ON listing_claims USING (true) WITH CHECK (true);

-- ─────────────────────────────────────────────────────────────
-- REVIEWS
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS reviews (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id      uuid REFERENCES businesses(id) ON DELETE CASCADE,
  reviewer_name    text NOT NULL,
  reviewer_company text,
  rating           integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  body             text NOT NULL,
  tags             text[] DEFAULT '{}',
  status           text DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','flagged')),
  rejection_reason text,
  moderated_at     timestamptz,
  created_at       timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reviews_business_idx ON reviews(business_id, status);
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can view approved reviews" ON reviews FOR SELECT USING (status = 'approved');
CREATE POLICY "Anyone can insert"                ON reviews FOR INSERT WITH CHECK (true);
CREATE POLICY "Service role full access"         ON reviews USING (true) WITH CHECK (true);

CREATE TRIGGER on_review_change
  AFTER INSERT OR UPDATE OF status ON reviews
  FOR EACH ROW EXECUTE FUNCTION update_business_rating();

-- ─────────────────────────────────────────────────────────────
-- ENQUIRIES
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS enquiries (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id      uuid REFERENCES businesses(id) ON DELETE CASCADE,
  sender_name      text NOT NULL,
  sender_email     text NOT NULL,
  sender_company   text,
  message          text NOT NULL,
  service_type     text,
  status           text DEFAULT 'new' CHECK (status IN ('new','read','replied','closed')),
  created_at       timestamptz DEFAULT now()
);
ALTER TABLE enquiries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role full access" ON enquiries USING (true) WITH CHECK (true);

-- ─────────────────────────────────────────────────────────────
-- SAVED LISTINGS (shortlist)
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS saved_listings (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id  text NOT NULL,
  business_id uuid REFERENCES businesses(id) ON DELETE CASCADE,
  created_at  timestamptz DEFAULT now(),
  UNIQUE(session_id, business_id)
);
ALTER TABLE saved_listings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role full access" ON saved_listings USING (true) WITH CHECK (true);

-- ─────────────────────────────────────────────────────────────
-- SEARCH LOGS
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS search_logs (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  query        text NOT NULL,
  session_id   text,
  result_ids   uuid[] DEFAULT '{}',
  result_count integer DEFAULT 0,
  category_hit text,
  created_at   timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS search_logs_created_idx ON search_logs(created_at DESC);
ALTER TABLE search_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role full access" ON search_logs USING (true) WITH CHECK (true);

-- ─────────────────────────────────────────────────────────────
-- OPPORTUNITIES
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS opportunities (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title        text NOT NULL,
  type         text CHECK (type IN ('tender','grant','event','news')),
  body         text,
  source       text,
  url          text,
  region       text,
  value        text,
  deadline     date,
  published_at timestamptz DEFAULT now(),
  created_at   timestamptz DEFAULT now()
);
ALTER TABLE opportunities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read" ON opportunities FOR SELECT USING (true);
CREATE POLICY "Service role full access" ON opportunities USING (true) WITH CHECK (true);

-- ─────────────────────────────────────────────────────────────
-- COLLECTION POINTS
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS collection_points (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL,
  type          text CHECK (type IN ('recycling_centre','retail_dropoff','commercial','specialist')),
  operator      text,
  location      text,
  postcode      text,
  lat           numeric(10,7),
  lng           numeric(10,7),
  materials     text[] DEFAULT '{}',
  opening_hours text,
  status        text DEFAULT 'active' CHECK (status IN ('active','paused','closed')),
  created_at    timestamptz DEFAULT now()
);
ALTER TABLE collection_points ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read" ON collection_points FOR SELECT USING (true);
CREATE POLICY "Service role full access" ON collection_points USING (true) WITH CHECK (true);

-- ─────────────────────────────────────────────────────────────
-- LISTING IMAGES
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS listing_images (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id  uuid REFERENCES businesses(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  alt_text     text,
  is_primary   boolean DEFAULT false,
  file_size    integer,
  mime_type    text,
  created_at   timestamptz DEFAULT now()
);
ALTER TABLE listing_images ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read"              ON listing_images FOR SELECT USING (true);
CREATE POLICY "Service role full access" ON listing_images USING (true) WITH CHECK (true);

-- ─────────────────────────────────────────────────────────────
-- NOTIFICATIONS
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS notifications (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  type        text,
  title       text,
  body        text,
  link        text,
  read        boolean DEFAULT false,
  created_at  timestamptz DEFAULT now()
);
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users see own notifications" ON notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users update own notifications" ON notifications FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Service role full access" ON notifications USING (true) WITH CHECK (true);

-- ─────────────────────────────────────────────────────────────
-- AUDIT LOGS
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS audit_logs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action      text NOT NULL,
  target_type text,
  target_id   uuid,
  actor_id    uuid,
  actor_email text,
  details     jsonb,
  created_at  timestamptz DEFAULT now()
);
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role full access" ON audit_logs USING (true) WITH CHECK (true);

-- ─────────────────────────────────────────────────────────────
-- FEATURED LISTINGS
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS featured_listings (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid REFERENCES businesses(id) ON DELETE CASCADE UNIQUE,
  tier        text DEFAULT 'featured' CHECK (tier IN ('featured','pro')),
  starts_at   timestamptz DEFAULT now(),
  ends_at     timestamptz,
  created_at  timestamptz DEFAULT now()
);
ALTER TABLE featured_listings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role full access" ON featured_listings USING (true) WITH CHECK (true);

-- ─────────────────────────────────────────────────────────────
-- USER ROLES
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_roles (
  id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id  uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  role     text CHECK (role IN ('admin','moderator','owner','staff')),
  UNIQUE(user_id, role)
);
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role full access" ON user_roles USING (true) WITH CHECK (true);

-- ─── review_reports ────────────────────────────────────────────────────────
-- Users can report reviews as inappropriate. Admin reviews reports.
CREATE TABLE IF NOT EXISTS review_reports (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id    UUID NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  reporter_ip  TEXT,
  reason       TEXT NOT NULL,
  detail       TEXT,
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','actioned','dismissed')),
  created_at   TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS review_reports_review_idx ON review_reports(review_id);
CREATE INDEX IF NOT EXISTS review_reports_status_idx ON review_reports(status);
ALTER TABLE review_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "review_reports_insert_public" ON review_reports FOR INSERT WITH CHECK (true);
CREATE POLICY "review_reports_service_role_all" ON review_reports FOR ALL USING (true) WITH CHECK (true);

-- ─── ADD SOCIAL FIELDS TO BUSINESSES ─────────────────────────────────────────
-- Run this after initial schema if businesses table already exists
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS youtube_url    text;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS linkedin_url   text;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS twitter_url    text;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS instagram_url  text;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS facebook_url   text;

-- ─── ADD SOCIAL FIELDS TO PROFILES ───────────────────────────────────────────
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS website_url    text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS linkedin_url   text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS youtube_url    text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS twitter_url    text;

-- Social media URL fields
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS youtube_url text;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS linkedin_url text;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS twitter_url text;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS instagram_url text;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS facebook_url text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS website_url text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS linkedin_url text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS youtube_url text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS twitter_url text;
