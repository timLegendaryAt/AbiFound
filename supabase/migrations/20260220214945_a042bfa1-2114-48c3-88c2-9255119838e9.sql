
-- Create workflow_runs table
CREATE TABLE public.workflow_runs (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id uuid NOT NULL,
  trigger_source text NOT NULL DEFAULT 'email',
  trigger_summary text,
  trigger_ref_id text,
  status text NOT NULL DEFAULT 'planned',
  steps jsonb NOT NULL DEFAULT '[]'::jsonb,
  interim_message text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  completed_at timestamp with time zone,
  CONSTRAINT workflow_runs_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE
);

-- Enable RLS
ALTER TABLE public.workflow_runs ENABLE ROW LEVEL SECURITY;

-- Admins can read/write all rows
CREATE POLICY "Admins can manage workflow runs"
  ON public.workflow_runs
  FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.workflow_runs;
