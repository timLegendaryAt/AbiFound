-- Add tags array to tasks
ALTER TABLE workload_tasks 
ADD COLUMN tags text[] DEFAULT '{}';

-- Add common_tags to projects (for showing/managing frequently used tags)
ALTER TABLE workload_projects 
ADD COLUMN common_tags text[] DEFAULT '{}';

-- Add view_mode to projects
ALTER TABLE workload_projects 
ADD COLUMN view_mode text DEFAULT 'full';

-- Add validation trigger for view_mode
CREATE OR REPLACE FUNCTION public.validate_project_view_mode()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.view_mode IS NOT NULL AND NEW.view_mode NOT IN ('full', 'half', 'third') THEN
    RAISE EXCEPTION 'Invalid view_mode value: %. Must be full, half, or third', NEW.view_mode;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER validate_project_view_mode_trigger
BEFORE INSERT OR UPDATE ON public.workload_projects
FOR EACH ROW
EXECUTE FUNCTION public.validate_project_view_mode();