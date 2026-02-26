
-- Create condition_gates table
CREATE TABLE public.condition_gates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  condition_prompt text,
  response_template text,
  streaming_response text,
  execution_target text NOT NULL DEFAULT 'agent',
  agent_name text,
  model text,
  priority integer NOT NULL DEFAULT 50,
  confidence_threshold integer NOT NULL DEFAULT 70,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (company_id, name)
);

-- Enable RLS
ALTER TABLE public.condition_gates ENABLE ROW LEVEL SECURITY;

-- Admins full access
CREATE POLICY "Admins can manage condition gates"
ON public.condition_gates FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Company owners CRUD
CREATE POLICY "Company owners can manage condition gates"
ON public.condition_gates FOR ALL
TO authenticated
USING (
  public.is_same_company(auth.uid(), company_id)
  AND public.has_company_role(auth.uid(), 'owner')
)
WITH CHECK (
  public.is_same_company(auth.uid(), company_id)
  AND public.has_company_role(auth.uid(), 'owner')
);

-- Company members read
CREATE POLICY "Company members can view condition gates"
ON public.condition_gates FOR SELECT
TO authenticated
USING (public.is_same_company(auth.uid(), company_id));

-- Auto-update updated_at
CREATE TRIGGER update_condition_gates_updated_at
BEFORE UPDATE ON public.condition_gates
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
