
CREATE TABLE public.automagic_disabled_fields (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  field_key text NOT NULL,
  domain text NOT NULL,
  disabled_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (field_key, domain)
);

ALTER TABLE public.automagic_disabled_fields ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view disabled fields"
  ON public.automagic_disabled_fields
  FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can insert disabled fields"
  ON public.automagic_disabled_fields
  FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete disabled fields"
  ON public.automagic_disabled_fields
  FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role));
