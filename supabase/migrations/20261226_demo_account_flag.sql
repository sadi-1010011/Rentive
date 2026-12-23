-- =============================================================================
-- Rentive Ticket D (Phase D2) Migration: Read-Only Demo Account Flag
-- Adds is_demo and demo_last_reset_at on public.profiles with an immutability
-- trigger blocking anon/authenticated JWTs from setting or altering them.
-- Safe to re-run (idempotent).
-- Deploy order: migration first -> backend -> frontend.
-- =============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS demo_last_reset_at timestamptz NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_is_demo
  ON public.profiles (id)
  WHERE is_demo = true;

CREATE OR REPLACE FUNCTION public.protect_profile_demo_flags()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_role text := coalesce(auth.jwt() ->> 'role', current_setting('role', true), '');
BEGIN
  IF v_role IN ('anon', 'authenticated') THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.is_demo IS TRUE OR NEW.demo_last_reset_at IS NOT NULL THEN
        RAISE EXCEPTION 'Demo flags cannot be set by client roles.'
          USING ERRCODE = '42501';
      END IF;
    ELSIF TG_OP = 'UPDATE' THEN
      IF NEW.is_demo IS DISTINCT FROM OLD.is_demo
         OR NEW.demo_last_reset_at IS DISTINCT FROM OLD.demo_last_reset_at THEN
        RAISE EXCEPTION 'Demo flags cannot be modified by client roles.'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_protect_demo_flags ON public.profiles;
CREATE TRIGGER trg_profiles_protect_demo_flags
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_demo_flags();
