CREATE TABLE public.revision_pool_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  domain TEXT NOT NULL,
  l2_field_key TEXT NOT NULL,
  content TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'revision',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.revision_pool_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can insert pool items"
ON public.revision_pool_items FOR INSERT
TO authenticated
WITH CHECK (is_same_company(auth.uid(), company_id));

CREATE POLICY "Company members and admins can view pool items"
ON public.revision_pool_items FOR SELECT
TO authenticated
USING (is_same_company(auth.uid(), company_id) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete pool items"
ON public.revision_pool_items FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));