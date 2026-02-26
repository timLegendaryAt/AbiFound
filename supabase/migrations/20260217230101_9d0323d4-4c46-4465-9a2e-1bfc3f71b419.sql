
-- Update the trigger function to use +abi format
CREATE OR REPLACE FUNCTION public.sync_user_email_from_tag()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.tag IS NOT NULL THEN
    NEW.user_email := lower(NEW.tag) || '+abi@mail.abifound.com';
  ELSE
    NEW.user_email := NULL;
  END IF;
  RETURN NEW;
END;
$function$;

-- Backfill existing user_email values to the new format
UPDATE profiles SET user_email = lower(tag) || '+abi@mail.abifound.com' WHERE tag IS NOT NULL;
