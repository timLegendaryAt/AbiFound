-- Add new columns to profiles table for AbiVC integration
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS external_id text,
ADD COLUMN IF NOT EXISTS website text,
ADD COLUMN IF NOT EXISTS source text;

-- Create index on external_id for fast lookups when checking for existing users
CREATE INDEX IF NOT EXISTS idx_profiles_external_id ON public.profiles(external_id);

-- Create index on email for fast lookups (if not exists)
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);