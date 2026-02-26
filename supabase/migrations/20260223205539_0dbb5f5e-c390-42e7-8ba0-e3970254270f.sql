ALTER TABLE workflow_runs 
  ADD COLUMN IF NOT EXISTS raw_message text,
  ADD COLUMN IF NOT EXISTS user_context text;