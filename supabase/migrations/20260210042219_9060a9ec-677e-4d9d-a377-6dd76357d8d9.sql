
-- Create enum for approval status
CREATE TYPE public.approval_status AS ENUM ('pending', 'approved', 'rejected', 'deferred');

-- Create approval_requests table
CREATE TABLE public.approval_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  assigned_to uuid NOT NULL,
  status public.approval_status NOT NULL DEFAULT 'pending',
  title text NOT NULL,
  description text,
  source text NOT NULL DEFAULT 'abi',
  source_reference_id uuid,
  original_payload jsonb,
  edited_payload jsonb,
  resolved_at timestamptz,
  resolved_by uuid,
  deferred_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.approval_requests ENABLE ROW LEVEL SECURITY;

-- SELECT: Company members can view their company's approvals
CREATE POLICY "Company members can view approvals"
  ON public.approval_requests FOR SELECT
  USING (is_same_company(auth.uid(), company_id) OR has_role(auth.uid(), 'admin'::app_role));

-- INSERT: Admins and service role can create approvals
CREATE POLICY "Admins can create approvals"
  ON public.approval_requests FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- UPDATE: Company members can update approvals in their company
CREATE POLICY "Company members can update approvals"
  ON public.approval_requests FOR UPDATE
  USING (is_same_company(auth.uid(), company_id) OR has_role(auth.uid(), 'admin'::app_role));

-- DELETE: Admins only
CREATE POLICY "Admins can delete approvals"
  ON public.approval_requests FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Updated_at trigger
CREATE TRIGGER update_approval_requests_updated_at
  BEFORE UPDATE ON public.approval_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.approval_requests;
