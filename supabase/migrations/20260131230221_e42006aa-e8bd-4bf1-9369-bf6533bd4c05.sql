-- Create ssot_context_fact_definitions table to store schema-level context fact type definitions
CREATE TABLE public.ssot_context_fact_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  schema_version text NOT NULL,
  fact_key text NOT NULL,
  display_name text,
  fact_type text NOT NULL,
  category text,
  default_domains text[] DEFAULT '{}',
  allowed_values jsonb,
  created_at timestamptz DEFAULT now(),
  UNIQUE(schema_version, fact_key)
);

-- Create index for faster lookups by schema version
CREATE INDEX idx_ssot_context_fact_definitions_schema_version ON public.ssot_context_fact_definitions(schema_version);

-- Enable RLS
ALTER TABLE public.ssot_context_fact_definitions ENABLE ROW LEVEL SECURITY;

-- Admins can manage context fact definitions
CREATE POLICY "Admins can manage ssot_context_fact_definitions" 
ON public.ssot_context_fact_definitions 
FOR ALL 
USING (has_role(auth.uid(), 'admin'::app_role));

-- All authenticated users can view context fact definitions
CREATE POLICY "Authenticated users can view ssot_context_fact_definitions" 
ON public.ssot_context_fact_definitions 
FOR SELECT 
USING (auth.uid() IS NOT NULL);