
-- Create orchestrator_tools table
CREATE TABLE public.orchestrator_tools (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  input_schema jsonb NOT NULL DEFAULT '{}'::jsonb,
  output_schema jsonb NOT NULL DEFAULT '{}'::jsonb,
  approval_required boolean NOT NULL DEFAULT false,
  edge_function text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(company_id, name)
);

-- Enable RLS
ALTER TABLE public.orchestrator_tools ENABLE ROW LEVEL SECURITY;

-- Admin can manage
CREATE POLICY "Admins can manage orchestrator tools"
  ON public.orchestrator_tools FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Company members can view their tools
CREATE POLICY "Company members can view orchestrator tools"
  ON public.orchestrator_tools FOR SELECT
  TO authenticated
  USING (is_same_company(auth.uid(), company_id));

-- Add plan_steps column to workflow_runs for storing planned inputs separately from execution state
ALTER TABLE public.workflow_runs
  ADD COLUMN IF NOT EXISTS plan_steps jsonb;

-- Enable realtime for orchestrator_tools
ALTER PUBLICATION supabase_realtime ADD TABLE public.orchestrator_tools;
