-- Create external_organizations lookup table
CREATE TABLE public.external_organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id TEXT UNIQUE NOT NULL,
  source TEXT NOT NULL DEFAULT 'abivc',
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.external_organizations ENABLE ROW LEVEL SECURITY;

-- RLS policies - authenticated users can view, admins can manage
CREATE POLICY "Authenticated users can view external organizations"
ON public.external_organizations
FOR SELECT
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can manage external organizations"
ON public.external_organizations
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- Add trigger for updated_at
CREATE TRIGGER update_external_organizations_updated_at
BEFORE UPDATE ON public.external_organizations
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Fix existing conversation with Unknown User title
UPDATE public.conversations 
SET title = 'AbiVC Investor' 
WHERE title LIKE '%Unknown User%' AND type = 'external';