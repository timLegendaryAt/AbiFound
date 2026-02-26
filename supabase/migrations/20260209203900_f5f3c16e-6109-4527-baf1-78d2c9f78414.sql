
-- Create user_availability_slots table
CREATE TABLE public.user_availability_slots (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  day_of_week integer NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6),
  start_time time NOT NULL,
  end_time time NOT NULL,
  is_enabled boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (user_id, day_of_week, start_time)
);

-- Enable RLS
ALTER TABLE public.user_availability_slots ENABLE ROW LEVEL SECURITY;

-- Users can view their own slots
CREATE POLICY "Users can view own availability"
ON public.user_availability_slots FOR SELECT
USING (auth.uid() = user_id);

-- Users can insert their own slots
CREATE POLICY "Users can insert own availability"
ON public.user_availability_slots FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can update their own slots
CREATE POLICY "Users can update own availability"
ON public.user_availability_slots FOR UPDATE
USING (auth.uid() = user_id);

-- Users can delete their own slots
CREATE POLICY "Users can delete own availability"
ON public.user_availability_slots FOR DELETE
USING (auth.uid() = user_id);

-- Platform admins can view all slots (for scheduling agent)
CREATE POLICY "Admins can view all availability"
ON public.user_availability_slots FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

-- Trigger for updated_at
CREATE TRIGGER update_user_availability_slots_updated_at
BEFORE UPDATE ON public.user_availability_slots
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
