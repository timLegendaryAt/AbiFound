-- Create project status enum
CREATE TYPE project_status AS ENUM ('active', 'completed', 'on_hold');

-- Create workload_areas table
CREATE TABLE public.workload_areas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  color TEXT DEFAULT '#6366f1',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create workload_projects table
CREATE TABLE public.workload_projects (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  area_id UUID NOT NULL REFERENCES public.workload_areas(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  priority INTEGER NOT NULL DEFAULT 1,
  status project_status NOT NULL DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create workload_tasks table
CREATE TABLE public.workload_tasks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.workload_projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT false,
  priority INTEGER NOT NULL DEFAULT 1,
  due_date TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.workload_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workload_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workload_tasks ENABLE ROW LEVEL SECURITY;

-- Helper function to check area ownership
CREATE OR REPLACE FUNCTION public.is_area_owner(_user_id uuid, _area_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workload_areas
    WHERE id = _area_id AND user_id = _user_id
  )
$$;

-- RLS for workload_areas
CREATE POLICY "Users can view own areas"
ON public.workload_areas FOR SELECT
USING (user_id = auth.uid());

CREATE POLICY "Users can create own areas"
ON public.workload_areas FOR INSERT
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own areas"
ON public.workload_areas FOR UPDATE
USING (user_id = auth.uid());

CREATE POLICY "Users can delete own areas"
ON public.workload_areas FOR DELETE
USING (user_id = auth.uid());

-- RLS for workload_projects (inherits through area)
CREATE POLICY "Users can view projects in own areas"
ON public.workload_projects FOR SELECT
USING (is_area_owner(auth.uid(), area_id));

CREATE POLICY "Users can create projects in own areas"
ON public.workload_projects FOR INSERT
WITH CHECK (is_area_owner(auth.uid(), area_id));

CREATE POLICY "Users can update projects in own areas"
ON public.workload_projects FOR UPDATE
USING (is_area_owner(auth.uid(), area_id));

CREATE POLICY "Users can delete projects in own areas"
ON public.workload_projects FOR DELETE
USING (is_area_owner(auth.uid(), area_id));

-- Helper function to check project ownership via area
CREATE OR REPLACE FUNCTION public.is_project_owner(_user_id uuid, _project_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workload_projects p
    JOIN public.workload_areas a ON a.id = p.area_id
    WHERE p.id = _project_id AND a.user_id = _user_id
  )
$$;

-- RLS for workload_tasks (inherits through project -> area)
CREATE POLICY "Users can view tasks in own projects"
ON public.workload_tasks FOR SELECT
USING (is_project_owner(auth.uid(), project_id));

CREATE POLICY "Users can create tasks in own projects"
ON public.workload_tasks FOR INSERT
WITH CHECK (is_project_owner(auth.uid(), project_id));

CREATE POLICY "Users can update tasks in own projects"
ON public.workload_tasks FOR UPDATE
USING (is_project_owner(auth.uid(), project_id));

CREATE POLICY "Users can delete tasks in own projects"
ON public.workload_tasks FOR DELETE
USING (is_project_owner(auth.uid(), project_id));

-- Add updated_at triggers
CREATE TRIGGER update_workload_areas_updated_at
BEFORE UPDATE ON public.workload_areas
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_workload_projects_updated_at
BEFORE UPDATE ON public.workload_projects
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_workload_tasks_updated_at
BEFORE UPDATE ON public.workload_tasks
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();