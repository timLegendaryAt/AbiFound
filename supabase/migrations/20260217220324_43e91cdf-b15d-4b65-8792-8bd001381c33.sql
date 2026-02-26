ALTER TABLE public.profiles ADD COLUMN user_email text UNIQUE;

-- Backfill existing tags
UPDATE public.profiles
SET user_email = lower(tag) || '@mail.abifound.com'
WHERE tag IS NOT NULL;

-- Trigger to auto-sync user_email when tag changes
CREATE OR REPLACE FUNCTION public.sync_user_email_from_tag()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.tag IS NOT NULL THEN
    NEW.user_email := lower(NEW.tag) || '@mail.abifound.com';
  ELSE
    NEW.user_email := NULL;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER set_user_email_from_tag
  BEFORE INSERT OR UPDATE OF tag ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_user_email_from_tag();