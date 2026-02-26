-- Create table for committed AutoMagic designs
CREATE TABLE public.automagic_committed_designs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  field_key text NOT NULL,
  domain text NOT NULL,
  instruction jsonb NOT NULL,
  committed_by uuid NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(field_key, domain)
);

-- Enable RLS
ALTER TABLE public.automagic_committed_designs ENABLE ROW LEVEL SECURITY;

-- Super admins can manage committed designs
CREATE POLICY "Admins can manage committed designs"
  ON public.automagic_committed_designs FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

-- All authenticated users can view committed designs
CREATE POLICY "Authenticated users can view committed designs"
  ON public.automagic_committed_designs FOR SELECT
  USING (auth.uid() IS NOT NULL);

-- Add updated_at trigger
CREATE TRIGGER update_automagic_committed_designs_updated_at
  BEFORE UPDATE ON public.automagic_committed_designs
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();