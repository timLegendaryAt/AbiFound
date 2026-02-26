-- Add tag column to companies table (globally unique)
ALTER TABLE public.companies
ADD COLUMN tag text UNIQUE;

-- Add tag column to profiles table (globally unique)
ALTER TABLE public.profiles
ADD COLUMN tag text UNIQUE;

-- Add tag column to user_relationships table
ALTER TABLE public.user_relationships
ADD COLUMN tag text;

-- Create unique index for relationship tags (unique per user)
CREATE UNIQUE INDEX idx_user_relationships_user_tag 
ON public.user_relationships(user_id, tag) 
WHERE tag IS NOT NULL;