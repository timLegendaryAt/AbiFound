
ALTER TABLE public.company_documents
  ADD COLUMN l2_field_key TEXT NULL,
  ADD COLUMN l2_domain TEXT NULL;

CREATE TABLE public.l2_revision_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL,
  submitted_by UUID NOT NULL,
  domain TEXT NOT NULL,
  l2_field_key TEXT NOT NULL,
  thoughts TEXT,
  revision_request TEXT,
  document_id UUID REFERENCES public.company_documents(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.l2_revision_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can insert revision requests"
ON public.l2_revision_requests FOR INSERT
WITH CHECK (is_same_company(auth.uid(), company_id) AND submitted_by = auth.uid());

CREATE POLICY "Company members can view their revision requests"
ON public.l2_revision_requests FOR SELECT
USING (is_same_company(auth.uid(), company_id) OR has_role(auth.uid(), 'admin'::app_role));
