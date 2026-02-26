-- Create enums for diligence
CREATE TYPE diligence_plan_status AS ENUM ('pending', 'in_progress', 'completed', 'expired');
CREATE TYPE diligence_item_status AS ENUM ('not_started', 'in_progress', 'submitted', 'approved', 'rejected');

-- Create diligence_plans table
CREATE TABLE public.diligence_plans (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  firm_id TEXT NOT NULL,
  firm_name TEXT NOT NULL,
  firm_logo_url TEXT,
  title TEXT NOT NULL,
  description TEXT,
  status diligence_plan_status NOT NULL DEFAULT 'pending',
  due_date TIMESTAMPTZ,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  external_plan_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create unique index on external_plan_id for upsert operations
CREATE UNIQUE INDEX idx_diligence_plans_external_id ON public.diligence_plans(external_plan_id) WHERE external_plan_id IS NOT NULL;

-- Create diligence_items table
CREATE TABLE public.diligence_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  plan_id UUID NOT NULL REFERENCES public.diligence_plans(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT,
  status diligence_item_status NOT NULL DEFAULT 'not_started',
  priority INTEGER NOT NULL DEFAULT 1,
  due_date TIMESTAMPTZ,
  notes TEXT,
  document_ids UUID[] DEFAULT '{}',
  external_item_id TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create index for faster plan lookups
CREATE INDEX idx_diligence_items_plan_id ON public.diligence_items(plan_id);

-- Create unique index for external_item_id within a plan
CREATE UNIQUE INDEX idx_diligence_items_external_id ON public.diligence_items(plan_id, external_item_id) WHERE external_item_id IS NOT NULL;

-- Create company_documents table
CREATE TABLE public.company_documents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  uploaded_by UUID NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'other',
  file_path TEXT NOT NULL,
  file_size BIGINT NOT NULL,
  file_type TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create index for company lookups
CREATE INDEX idx_company_documents_company_id ON public.company_documents(company_id);

-- Enable RLS on all tables
ALTER TABLE public.diligence_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diligence_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_documents ENABLE ROW LEVEL SECURITY;

-- RLS policies for diligence_plans
CREATE POLICY "Company members can view their diligence plans"
ON public.diligence_plans FOR SELECT
USING (is_same_company(auth.uid(), company_id) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Company members can update their diligence plans"
ON public.diligence_plans FOR UPDATE
USING (is_same_company(auth.uid(), company_id) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert diligence plans"
ON public.diligence_plans FOR INSERT
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete diligence plans"
ON public.diligence_plans FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS policies for diligence_items
CREATE POLICY "Users can view items of their company's plans"
ON public.diligence_items FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.diligence_plans dp
    WHERE dp.id = plan_id
    AND (is_same_company(auth.uid(), dp.company_id) OR has_role(auth.uid(), 'admin'::app_role))
  )
);

CREATE POLICY "Users can update items of their company's plans"
ON public.diligence_items FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.diligence_plans dp
    WHERE dp.id = plan_id
    AND (is_same_company(auth.uid(), dp.company_id) OR has_role(auth.uid(), 'admin'::app_role))
  )
);

CREATE POLICY "Admins can insert diligence items"
ON public.diligence_items FOR INSERT
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete diligence items"
ON public.diligence_items FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS policies for company_documents
CREATE POLICY "Company members can view their documents"
ON public.company_documents FOR SELECT
USING (is_same_company(auth.uid(), company_id) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Company members can upload documents"
ON public.company_documents FOR INSERT
WITH CHECK (is_same_company(auth.uid(), company_id) AND uploaded_by = auth.uid());

CREATE POLICY "Company members can update their documents"
ON public.company_documents FOR UPDATE
USING (is_same_company(auth.uid(), company_id) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Company members can delete their documents"
ON public.company_documents FOR DELETE
USING (is_same_company(auth.uid(), company_id) OR has_role(auth.uid(), 'admin'::app_role));

-- Create storage bucket for company documents
INSERT INTO storage.buckets (id, name, public) VALUES ('company-documents', 'company-documents', false);

-- Storage policies for company-documents bucket
CREATE POLICY "Company members can view their documents"
ON storage.objects FOR SELECT
USING (bucket_id = 'company-documents' AND auth.uid() IS NOT NULL);

CREATE POLICY "Company members can upload documents"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'company-documents' AND auth.uid() IS NOT NULL);

CREATE POLICY "Company members can update their documents"
ON storage.objects FOR UPDATE
USING (bucket_id = 'company-documents' AND auth.uid() IS NOT NULL);

CREATE POLICY "Company members can delete their documents"
ON storage.objects FOR DELETE
USING (bucket_id = 'company-documents' AND auth.uid() IS NOT NULL);

-- Add triggers for updated_at
CREATE TRIGGER update_diligence_plans_updated_at
BEFORE UPDATE ON public.diligence_plans
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_diligence_items_updated_at
BEFORE UPDATE ON public.diligence_items
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_company_documents_updated_at
BEFORE UPDATE ON public.company_documents
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();