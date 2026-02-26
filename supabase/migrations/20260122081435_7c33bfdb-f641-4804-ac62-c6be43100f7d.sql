-- Add icon column to workload_areas table
ALTER TABLE public.workload_areas
ADD COLUMN icon TEXT DEFAULT 'folder';