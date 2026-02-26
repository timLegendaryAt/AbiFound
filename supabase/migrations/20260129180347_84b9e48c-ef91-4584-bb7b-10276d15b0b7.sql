-- Add priority_labels column to workload_task_groups for custom priority naming
ALTER TABLE workload_task_groups 
ADD COLUMN priority_labels jsonb DEFAULT '{"none": "None", "low": "Low", "medium": "Medium", "high": "High", "urgent": "Urgent"}';

-- Add assigned_to column to workload_tasks for user assignment
ALTER TABLE workload_tasks 
ADD COLUMN assigned_to uuid REFERENCES auth.users(id) ON DELETE SET NULL;