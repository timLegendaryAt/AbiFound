ALTER TABLE workload_projects 
ADD COLUMN priority_labels jsonb DEFAULT '{"none": "None", "low": "Low", "medium": "Medium", "high": "High", "urgent": "Urgent"}';