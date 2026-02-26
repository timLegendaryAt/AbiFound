-- Fix the is_project_owner function to correctly check company membership
CREATE OR REPLACE FUNCTION public.is_project_owner(_user_id uuid, _project_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workload_projects p
    JOIN public.workload_areas a ON a.id = p.area_id
    JOIN public.profiles pr ON pr.company_id = a.company_id
    WHERE p.id = _project_id AND pr.user_id = _user_id
  )
$$;

-- Create enum for task priority levels
CREATE TYPE task_priority AS ENUM ('none', 'low', 'medium', 'high', 'urgent');

-- Create enum for task repeat types
CREATE TYPE task_repeat AS ENUM ('none', 'daily', 'weekly', 'monthly');

-- Add new columns to workload_tasks
ALTER TABLE public.workload_tasks
ADD COLUMN priority_level task_priority NOT NULL DEFAULT 'none',
ADD COLUMN repeat_type task_repeat NOT NULL DEFAULT 'none',
ADD COLUMN related_project_id uuid REFERENCES public.workload_projects(id) ON DELETE SET NULL,
ADD COLUMN related_relationship_id uuid REFERENCES public.user_relationships(id) ON DELETE SET NULL;

-- Create indexes for the new foreign keys
CREATE INDEX idx_workload_tasks_related_project ON public.workload_tasks(related_project_id) WHERE related_project_id IS NOT NULL;
CREATE INDEX idx_workload_tasks_related_relationship ON public.workload_tasks(related_relationship_id) WHERE related_relationship_id IS NOT NULL;