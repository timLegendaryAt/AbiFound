-- Add description column to projects
ALTER TABLE workload_projects 
ADD COLUMN description text;

-- Add reminder columns to tasks
ALTER TABLE workload_tasks 
ADD COLUMN reminder_at timestamptz,
ADD COLUMN reminder_sent boolean NOT NULL DEFAULT false;

-- Create task groups table
CREATE TABLE workload_task_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES workload_projects(id) ON DELETE CASCADE,
  name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS on task groups
ALTER TABLE workload_task_groups ENABLE ROW LEVEL SECURITY;

-- RLS policies for task groups (same pattern as projects - check if user owns the project)
CREATE POLICY "Users can view groups in own projects" 
ON workload_task_groups FOR SELECT 
USING (is_project_owner(auth.uid(), project_id));

CREATE POLICY "Users can create groups in own projects" 
ON workload_task_groups FOR INSERT 
WITH CHECK (is_project_owner(auth.uid(), project_id));

CREATE POLICY "Users can update groups in own projects" 
ON workload_task_groups FOR UPDATE 
USING (is_project_owner(auth.uid(), project_id));

CREATE POLICY "Users can delete groups in own projects" 
ON workload_task_groups FOR DELETE 
USING (is_project_owner(auth.uid(), project_id));

-- Add group reference to tasks
ALTER TABLE workload_tasks 
ADD COLUMN group_id uuid REFERENCES workload_task_groups(id) ON DELETE SET NULL;

-- Add updated_at trigger for task groups
CREATE TRIGGER update_workload_task_groups_updated_at
BEFORE UPDATE ON workload_task_groups
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

-- Index for efficient group lookups
CREATE INDEX idx_workload_task_groups_project_id ON workload_task_groups(project_id);
CREATE INDEX idx_workload_tasks_group_id ON workload_tasks(group_id);