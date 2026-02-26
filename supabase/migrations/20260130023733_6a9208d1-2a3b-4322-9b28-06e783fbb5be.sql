-- Add column to track if due date notification has been sent
ALTER TABLE workload_tasks ADD COLUMN IF NOT EXISTS due_notification_sent boolean DEFAULT false;