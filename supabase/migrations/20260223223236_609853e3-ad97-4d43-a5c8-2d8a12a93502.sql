
-- Add timezone column to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS timezone text DEFAULT NULL;

-- Auto-create default availability slots for new users
CREATE OR REPLACE FUNCTION public.create_default_availability_slots()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Insert Mon-Fri 9:00-17:00 default slots
  INSERT INTO public.user_availability_slots (user_id, day_of_week, start_time, end_time, is_enabled)
  VALUES
    (NEW.id, 0, '09:00', '17:00', true),
    (NEW.id, 1, '09:00', '17:00', true),
    (NEW.id, 2, '09:00', '17:00', true),
    (NEW.id, 3, '09:00', '17:00', true),
    (NEW.id, 4, '09:00', '17:00', true),
    (NEW.id, 5, '09:00', '17:00', false),
    (NEW.id, 6, '09:00', '17:00', false);
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Non-critical, don't block user creation
  RAISE WARNING 'Failed to create default availability slots: %', SQLERRM;
  RETURN NEW;
END;
$function$;

-- Attach trigger to auth.users (fires after handle_new_user)
CREATE TRIGGER on_auth_user_created_availability
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.create_default_availability_slots();
