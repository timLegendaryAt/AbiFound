-- Add logo_url column to external_organizations table
ALTER TABLE public.external_organizations 
ADD COLUMN logo_url TEXT;