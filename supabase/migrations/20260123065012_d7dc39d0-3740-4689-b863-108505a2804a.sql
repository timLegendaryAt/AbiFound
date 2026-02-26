-- Create enum for share page types
CREATE TYPE share_page_type AS ENUM ('canvas', 'report', 'deck');

-- Create share_links table
CREATE TABLE public.share_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  created_by uuid NOT NULL,
  token text NOT NULL UNIQUE,
  page_type share_page_type NOT NULL,
  name text,
  visit_limit integer,
  visit_count integer NOT NULL DEFAULT 0,
  expires_at timestamp with time zone,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Create index for fast token lookups
CREATE INDEX idx_share_links_token ON public.share_links(token);
CREATE INDEX idx_share_links_company_id ON public.share_links(company_id);

-- Enable RLS
ALTER TABLE public.share_links ENABLE ROW LEVEL SECURITY;

-- Company members can view their share links
CREATE POLICY "Company members can view share links"
  ON public.share_links
  FOR SELECT
  USING (is_same_company(auth.uid(), company_id) OR has_role(auth.uid(), 'admin'::app_role));

-- Company members can create share links
CREATE POLICY "Company members can create share links"
  ON public.share_links
  FOR INSERT
  WITH CHECK (is_same_company(auth.uid(), company_id) AND created_by = auth.uid());

-- Company members can update their share links
CREATE POLICY "Company members can update share links"
  ON public.share_links
  FOR UPDATE
  USING (is_same_company(auth.uid(), company_id) OR has_role(auth.uid(), 'admin'::app_role));

-- Company members can delete their share links
CREATE POLICY "Company members can delete share links"
  ON public.share_links
  FOR DELETE
  USING (is_same_company(auth.uid(), company_id) OR has_role(auth.uid(), 'admin'::app_role));

-- Add updated_at trigger
CREATE TRIGGER update_share_links_updated_at
  BEFORE UPDATE ON public.share_links
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();