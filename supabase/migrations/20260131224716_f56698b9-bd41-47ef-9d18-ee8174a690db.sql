-- Create ssot_schema table (Master Schema from AbiCore)
CREATE TABLE public.ssot_schema (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version text NOT NULL UNIQUE,
  domains jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.ssot_schema ENABLE ROW LEVEL SECURITY;

-- RLS: Admins can manage, authenticated users can view
CREATE POLICY "Admins can manage ssot_schema"
ON public.ssot_schema
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Authenticated users can view ssot_schema"
ON public.ssot_schema
FOR SELECT
USING (auth.uid() IS NOT NULL);

-- Create ssot_company_data table (Per-Company SSOT Data)
CREATE TABLE public.ssot_company_data (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  schema_version text NOT NULL,
  domain text NOT NULL,
  field_key text NOT NULL,
  display_name text,
  level text NOT NULL,
  field_type text NOT NULL,
  is_scored boolean DEFAULT false,
  value jsonb,
  score integer,
  score_reasoning text,
  confidence integer,
  field_version integer DEFAULT 1,
  synced_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(company_id, domain, field_key)
);

-- Enable RLS
ALTER TABLE public.ssot_company_data ENABLE ROW LEVEL SECURITY;

-- RLS: Admins can manage all
CREATE POLICY "Admins can manage ssot_company_data"
ON public.ssot_company_data
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS: Company members can view their data
CREATE POLICY "Company members can view their ssot_company_data"
ON public.ssot_company_data
FOR SELECT
USING (is_same_company(auth.uid(), company_id));

-- Create updated_at trigger for ssot_company_data
CREATE TRIGGER update_ssot_company_data_updated_at
BEFORE UPDATE ON public.ssot_company_data
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create ssot_context_facts table (L1C Cross-Domain Facts)
CREATE TABLE public.ssot_context_facts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  fact_key text NOT NULL,
  display_name text,
  value jsonb,
  category text,
  domains text[] DEFAULT '{}',
  synced_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(company_id, fact_key)
);

-- Enable RLS
ALTER TABLE public.ssot_context_facts ENABLE ROW LEVEL SECURITY;

-- RLS: Admins can manage all
CREATE POLICY "Admins can manage ssot_context_facts"
ON public.ssot_context_facts
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS: Company members can view their facts
CREATE POLICY "Company members can view their ssot_context_facts"
ON public.ssot_context_facts
FOR SELECT
USING (is_same_company(auth.uid(), company_id));

-- Create indexes for performance
CREATE INDEX idx_ssot_company_data_company_id ON public.ssot_company_data(company_id);
CREATE INDEX idx_ssot_company_data_domain ON public.ssot_company_data(domain);
CREATE INDEX idx_ssot_company_data_schema_version ON public.ssot_company_data(schema_version);
CREATE INDEX idx_ssot_context_facts_company_id ON public.ssot_context_facts(company_id);