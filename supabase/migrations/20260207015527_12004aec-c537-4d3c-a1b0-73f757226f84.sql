ALTER TABLE public.form_submissions
  ADD COLUMN company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL;