-- Create form_element_type enum
CREATE TYPE form_element_type AS ENUM (
  'screen', 'exit_screen',
  'short_text', 'long_text', 'number',
  'first_name', 'last_name', 'email',
  'business_name', 'website', 'linkedin_profile',
  'multiple_choice', 'checkbox', 'dropdown'
);

-- Create form_status enum
CREATE TYPE form_status AS ENUM ('draft', 'published', 'archived');

-- Create forms table
CREATE TABLE public.forms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  status form_status NOT NULL DEFAULT 'draft',
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create form_elements table
CREATE TABLE public.form_elements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id UUID NOT NULL REFERENCES public.forms(id) ON DELETE CASCADE,
  type form_element_type NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  required BOOLEAN NOT NULL DEFAULT false,
  settings JSONB,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create indexes
CREATE INDEX idx_form_elements_form_id ON public.form_elements(form_id);
CREATE INDEX idx_form_elements_sort_order ON public.form_elements(form_id, sort_order);
CREATE INDEX idx_forms_created_by ON public.forms(created_by);
CREATE INDEX idx_forms_status ON public.forms(status);

-- Enable RLS
ALTER TABLE public.forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.form_elements ENABLE ROW LEVEL SECURITY;

-- RLS policies for forms (admin only)
CREATE POLICY "Admins can view all forms"
  ON public.forms FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert forms"
  ON public.forms FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update forms"
  ON public.forms FOR UPDATE
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete forms"
  ON public.forms FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS policies for form_elements (admin only)
CREATE POLICY "Admins can view form elements"
  ON public.form_elements FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert form elements"
  ON public.form_elements FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update form elements"
  ON public.form_elements FOR UPDATE
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete form elements"
  ON public.form_elements FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Create updated_at triggers
CREATE TRIGGER update_forms_updated_at
  BEFORE UPDATE ON public.forms
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_form_elements_updated_at
  BEFORE UPDATE ON public.form_elements
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();