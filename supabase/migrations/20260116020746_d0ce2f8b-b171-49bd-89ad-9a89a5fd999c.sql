-- Create update_status enum
CREATE TYPE public.update_status AS ENUM ('draft', 'sent', 'scheduled');

-- Create updates table
CREATE TABLE public.updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  status update_status NOT NULL DEFAULT 'draft',
  scheduled_for TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.updates ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Users can view all sent updates
CREATE POLICY "Users can view sent updates"
ON public.updates
FOR SELECT
USING (status = 'sent' OR author_id = auth.uid());

-- Users can create their own updates
CREATE POLICY "Users can create own updates"
ON public.updates
FOR INSERT
WITH CHECK (author_id = auth.uid());

-- Users can update their own updates
CREATE POLICY "Users can update own updates"
ON public.updates
FOR UPDATE
USING (author_id = auth.uid());

-- Users can delete their own updates
CREATE POLICY "Users can delete own updates"
ON public.updates
FOR DELETE
USING (author_id = auth.uid());

-- Admins can manage all updates
CREATE POLICY "Admins can manage all updates"
ON public.updates
FOR ALL
USING (has_role(auth.uid(), 'admin'));

-- Create trigger for updated_at
CREATE TRIGGER update_updates_updated_at
BEFORE UPDATE ON public.updates
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.updates;