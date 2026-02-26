
-- Create onboarding_stages table
CREATE TABLE public.onboarding_stages (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  sort_order integer NOT NULL DEFAULT 0,
  title text NOT NULL,
  description text,
  overlay_content text,
  stage_key text NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.onboarding_stages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage onboarding stages"
ON public.onboarding_stages FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Authenticated users can view onboarding stages"
ON public.onboarding_stages FOR SELECT
USING (auth.uid() IS NOT NULL);

CREATE TRIGGER update_onboarding_stages_updated_at
BEFORE UPDATE ON public.onboarding_stages
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Create user_onboarding_progress table
CREATE TABLE public.user_onboarding_progress (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  stage_id uuid NOT NULL REFERENCES public.onboarding_stages(id) ON DELETE CASCADE,
  completed_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (user_id, stage_id)
);

ALTER TABLE public.user_onboarding_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own onboarding progress"
ON public.user_onboarding_progress FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own onboarding progress"
ON public.user_onboarding_progress FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can manage all onboarding progress"
ON public.user_onboarding_progress FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Seed default Welcome stage
INSERT INTO public.onboarding_stages (stage_key, title, description, sort_order, overlay_content)
VALUES ('welcome', 'Welcome', 'Welcome to the platform!', 0, 'You''re all set up. Click continue to get started.');

-- Migrate existing users: mark welcome stage as completed for users who already completed welcome
INSERT INTO public.user_onboarding_progress (user_id, stage_id)
SELECT p.user_id, s.id
FROM public.profiles p
CROSS JOIN public.onboarding_stages s
WHERE s.stage_key = 'welcome'
  AND p.welcome_completed = true;
