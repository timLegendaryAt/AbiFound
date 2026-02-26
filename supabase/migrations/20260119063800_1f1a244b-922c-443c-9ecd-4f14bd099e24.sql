-- Add version column to user_external_data for tracking output versions
ALTER TABLE public.user_external_data 
ADD COLUMN IF NOT EXISTS version integer DEFAULT 1;