-- Add details column to workload_tasks for optional task notes
ALTER TABLE workload_tasks 
ADD COLUMN details text;