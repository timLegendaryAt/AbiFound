
CREATE TABLE public.tier_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tier_key text UNIQUE NOT NULL,
  display_name text NOT NULL,
  description text,
  features jsonb NOT NULL DEFAULT '[]'::jsonb,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tier_definitions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage tier definitions"
  ON public.tier_definitions FOR ALL
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Authenticated users can view tier definitions"
  ON public.tier_definitions FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE TRIGGER update_tier_definitions_updated_at
  BEFORE UPDATE ON public.tier_definitions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.tier_definitions (tier_key, display_name, features, sort_order) VALUES
  ('free', 'Free', '["basic_dashboard","messages","notifications"]', 0),
  ('tier1', 'Tier 1', '["basic_dashboard","messages","notifications","advanced_reports","api_access","custom_branding","team_management"]', 1);
