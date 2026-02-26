
CREATE TABLE public.calendar_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  created_by UUID NOT NULL,
  title TEXT NOT NULL,
  event_type TEXT NOT NULL DEFAULT 'private',
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ NOT NULL,
  location TEXT,
  notes TEXT,
  attendees UUID[] DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own or company events"
  ON public.calendar_events FOR SELECT
  USING (
    created_by = auth.uid()
    OR (event_type = 'company' AND is_same_company(auth.uid(), company_id))
    OR auth.uid() = ANY(attendees)
  );

CREATE POLICY "Users can create events in own company"
  ON public.calendar_events FOR INSERT
  WITH CHECK (
    is_same_company(auth.uid(), company_id) AND created_by = auth.uid()
  );

CREATE POLICY "Users can update own events"
  ON public.calendar_events FOR UPDATE
  USING (created_by = auth.uid());

CREATE POLICY "Users can delete own events"
  ON public.calendar_events FOR DELETE
  USING (created_by = auth.uid());

CREATE TRIGGER update_calendar_events_updated_at
  BEFORE UPDATE ON public.calendar_events
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
