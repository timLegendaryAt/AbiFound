-- Add light and dark mode logo columns to profiles table
ALTER TABLE public.profiles 
ADD COLUMN logo_light_url text,
ADD COLUMN logo_dark_url text;