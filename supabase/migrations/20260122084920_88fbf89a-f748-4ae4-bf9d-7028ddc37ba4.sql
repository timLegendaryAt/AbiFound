-- Fix search_path for the validation function
CREATE OR REPLACE FUNCTION public.validate_diligence_item_severity()
RETURNS TRIGGER 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.severity IS NOT NULL AND NEW.severity NOT IN ('low', 'medium', 'high') THEN
    RAISE EXCEPTION 'Invalid severity value: %. Must be low, medium, or high', NEW.severity;
  END IF;
  RETURN NEW;
END;
$$;