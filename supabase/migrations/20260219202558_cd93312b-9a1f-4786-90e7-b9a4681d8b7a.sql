
-- Add missing columns to calendar_events
ALTER TABLE public.calendar_events
  ADD COLUMN IF NOT EXISTS all_day boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS description text NULL,
  ADD COLUMN IF NOT EXISTS timezone text NOT NULL DEFAULT 'UTC',
  ADD COLUMN IF NOT EXISTS color text NULL,
  ADD COLUMN IF NOT EXISTS duration_minutes integer NULL,
  ADD COLUMN IF NOT EXISTS conferencing jsonb NULL,
  ADD COLUMN IF NOT EXISTS source_type text NOT NULL DEFAULT 'internal';

-- Create calendar_event_participants table
CREATE TABLE IF NOT EXISTS public.calendar_event_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.calendar_events(id) ON DELETE CASCADE,
  company_id uuid NOT NULL,
  user_id uuid NULL,
  email text NOT NULL,
  name text NULL,
  status text NOT NULL DEFAULT 'pending',
  is_organizer boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.calendar_event_participants ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view participants"
  ON public.calendar_event_participants FOR SELECT
  USING (is_same_company(auth.uid(), company_id));

CREATE POLICY "Company members can insert participants"
  ON public.calendar_event_participants FOR INSERT
  WITH CHECK (is_same_company(auth.uid(), company_id));

CREATE POLICY "Company members can delete participants"
  ON public.calendar_event_participants FOR DELETE
  USING (is_same_company(auth.uid(), company_id));
