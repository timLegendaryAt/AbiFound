
CREATE TABLE public.page_visibility_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  page_key text UNIQUE NOT NULL,
  is_visible boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.page_visibility_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage page visibility"
  ON public.page_visibility_settings FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Authenticated users can view page visibility"
  ON public.page_visibility_settings FOR SELECT
  USING (auth.uid() IS NOT NULL);
