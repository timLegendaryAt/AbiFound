-- Add company_industry column to profiles table
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS company_industry TEXT;