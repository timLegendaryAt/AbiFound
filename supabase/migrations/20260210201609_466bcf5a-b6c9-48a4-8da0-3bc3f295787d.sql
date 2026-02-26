
ALTER TABLE public.profiles ADD COLUMN welcome_completed BOOLEAN NOT NULL DEFAULT false;

-- Existing users should skip the welcome screen
UPDATE public.profiles SET welcome_completed = true;
