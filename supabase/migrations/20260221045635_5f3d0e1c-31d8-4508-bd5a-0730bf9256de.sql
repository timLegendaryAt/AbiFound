
-- Change 1: Add waiting/resume columns to workflow_runs
ALTER TABLE public.workflow_runs
  ADD COLUMN IF NOT EXISTS triggered_by uuid,
  ADD COLUMN IF NOT EXISTS waiting_for text,
  ADD COLUMN IF NOT EXISTS waiting_step_index integer,
  ADD COLUMN IF NOT EXISTS resume_after timestamptz,
  ADD COLUMN IF NOT EXISTS reminder_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS max_reminders integer NOT NULL DEFAULT 2;

-- Index for the cron job query
CREATE INDEX IF NOT EXISTS idx_workflow_runs_waiting
  ON public.workflow_runs (status, resume_after)
  WHERE status = 'waiting';

-- Change 2: Create workflow_planner_logs table
CREATE TABLE public.workflow_planner_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id uuid NOT NULL,
  user_id uuid,
  trigger_source text NOT NULL DEFAULT 'chat',
  input_messages jsonb,
  matched_gates jsonb,
  extra_context text,
  plan_output jsonb,
  plan_summary text,
  step_count integer NOT NULL DEFAULT 0,
  created_workflow_run_id uuid,
  duration_ms integer,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.workflow_planner_logs ENABLE ROW LEVEL SECURITY;

-- Admins can view all logs
CREATE POLICY "Admins can view all planner logs"
  ON public.workflow_planner_logs
  FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Company members can view their own company's logs
CREATE POLICY "Company members can view own planner logs"
  ON public.workflow_planner_logs
  FOR SELECT
  USING (is_same_company(auth.uid(), company_id));

-- Service role inserts (edge functions use service role key, bypasses RLS)
-- No INSERT policy needed since edge functions use service role

-- Enable realtime for workflow_planner_logs
ALTER PUBLICATION supabase_realtime ADD TABLE public.workflow_planner_logs;
