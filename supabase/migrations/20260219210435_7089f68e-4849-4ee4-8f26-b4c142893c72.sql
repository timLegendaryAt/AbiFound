
-- Create company_oauth_tokens table for Google Calendar integration
CREATE TABLE public.company_oauth_tokens (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL,
  user_id UUID NOT NULL,
  provider TEXT NOT NULL,
  access_token TEXT NOT NULL,
  refresh_token TEXT,
  expires_at TIMESTAMP WITH TIME ZONE,
  scopes TEXT[] DEFAULT '{}',
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(company_id, provider, user_id)
);

-- Enable RLS
ALTER TABLE public.company_oauth_tokens ENABLE ROW LEVEL SECURITY;

-- Company members can view their own tokens
CREATE POLICY "Users can view own company oauth tokens"
ON public.company_oauth_tokens
FOR SELECT
USING (auth.uid() = user_id AND is_same_company(auth.uid(), company_id));

-- Company members can insert their own tokens
CREATE POLICY "Users can insert own company oauth tokens"
ON public.company_oauth_tokens
FOR INSERT
WITH CHECK (auth.uid() = user_id AND is_same_company(auth.uid(), company_id));

-- Company members can update their own tokens
CREATE POLICY "Users can update own company oauth tokens"
ON public.company_oauth_tokens
FOR UPDATE
USING (auth.uid() = user_id AND is_same_company(auth.uid(), company_id));

-- Company members can delete their own tokens
CREATE POLICY "Users can delete own company oauth tokens"
ON public.company_oauth_tokens
FOR DELETE
USING (auth.uid() = user_id AND is_same_company(auth.uid(), company_id));

-- Trigger for updated_at
CREATE TRIGGER update_company_oauth_tokens_updated_at
BEFORE UPDATE ON public.company_oauth_tokens
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
