
-- Create form_submissions table
CREATE TABLE public.form_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id uuid NOT NULL REFERENCES public.forms(id) ON DELETE CASCADE,
  responses jsonb NOT NULL DEFAULT '{}'::jsonb,
  respondent_email text,
  respondent_name text,
  metadata jsonb,
  submitted_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.form_submissions ENABLE ROW LEVEL SECURITY;

-- Anyone can submit a form (anonymous insert)
CREATE POLICY "Anyone can submit forms"
  ON public.form_submissions FOR INSERT
  WITH CHECK (true);

-- Admins can view all submissions
CREATE POLICY "Admins can view form submissions"
  ON public.form_submissions FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Admins can delete submissions
CREATE POLICY "Admins can delete form submissions"
  ON public.form_submissions FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Allow public/anonymous SELECT on forms (capability URL)
CREATE POLICY "Anyone can view forms by link"
  ON public.forms FOR SELECT
  USING (true);

-- Allow public/anonymous SELECT on form_elements
CREATE POLICY "Anyone can view form elements by link"
  ON public.form_elements FOR SELECT
  USING (true);
