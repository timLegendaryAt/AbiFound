
-- Add company_email column to companies table
ALTER TABLE public.companies ADD COLUMN company_email text UNIQUE;

-- Create a function to auto-generate company_email from company name
CREATE OR REPLACE FUNCTION public.generate_company_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.company_email IS NULL THEN
    NEW.company_email := lower(regexp_replace(NEW.name, '[^a-zA-Z0-9]', '', 'g')) || '@mail.abifound.com';
  END IF;
  RETURN NEW;
END;
$$;

-- Create trigger for auto-generating company_email on insert
CREATE TRIGGER set_company_email
  BEFORE INSERT ON public.companies
  FOR EACH ROW
  EXECUTE FUNCTION public.generate_company_email();

-- Backfill existing companies with company_email
UPDATE public.companies
SET company_email = lower(regexp_replace(name, '[^a-zA-Z0-9]', '', 'g')) || '@mail.abifound.com'
WHERE company_email IS NULL;

-- Add external_sender_email to messages for email threading
ALTER TABLE public.messages ADD COLUMN external_sender_email text;

-- Add email threading columns to conversations
ALTER TABLE public.conversations ADD COLUMN email_thread_id text;
ALTER TABLE public.conversations ADD COLUMN email_subject text;
