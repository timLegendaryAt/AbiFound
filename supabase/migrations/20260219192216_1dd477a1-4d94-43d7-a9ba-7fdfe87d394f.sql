
-- Create firm_channels table
CREATE TABLE public.firm_channels (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id uuid NOT NULL,
  name text NOT NULL,
  type text NOT NULL DEFAULT 'channel',
  participants uuid[] NOT NULL DEFAULT '{}',
  company_id uuid NULL,
  founder_name text NULL,
  last_message_at timestamp with time zone NULL,
  last_message_preview text NULL,
  related_organization_id uuid NULL,
  related_user_id uuid NULL,
  created_by_user_id uuid NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Create firm_messages table
CREATE TABLE public.firm_messages (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  channel_id uuid NOT NULL REFERENCES public.firm_channels(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  sender_id uuid NULL,
  sender_name text NOT NULL DEFAULT '',
  sender_avatar_url text NULL,
  content text NOT NULL DEFAULT '',
  is_from_founder boolean NOT NULL DEFAULT false,
  metadata jsonb NOT NULL DEFAULT '{}',
  read_by uuid[] NOT NULL DEFAULT '{}',
  edited_at timestamp with time zone NULL,
  is_edited boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Create message_reactions table
CREATE TABLE public.message_reactions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  message_id uuid NOT NULL REFERENCES public.firm_messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  emoji text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(message_id, user_id, emoji)
);

-- Enable RLS
ALTER TABLE public.firm_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.firm_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_reactions ENABLE ROW LEVEL SECURITY;

-- RLS policies for firm_channels
CREATE POLICY "Users can view channels for their company or as participant"
  ON public.firm_channels FOR SELECT
  USING (
    organization_id = get_user_company_id(auth.uid())
    OR auth.uid() = ANY(participants)
  );

CREATE POLICY "Users can create channels for their company"
  ON public.firm_channels FOR INSERT
  WITH CHECK (organization_id = get_user_company_id(auth.uid()));

CREATE POLICY "Users can update channels for their company"
  ON public.firm_channels FOR UPDATE
  USING (organization_id = get_user_company_id(auth.uid()));

CREATE POLICY "Users can delete channels for their company"
  ON public.firm_channels FOR DELETE
  USING (organization_id = get_user_company_id(auth.uid()));

-- RLS policies for firm_messages
CREATE POLICY "Users can view messages in accessible channels"
  ON public.firm_messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.firm_channels fc
      WHERE fc.id = firm_messages.channel_id
        AND (
          fc.organization_id = get_user_company_id(auth.uid())
          OR auth.uid() = ANY(fc.participants)
        )
    )
  );

CREATE POLICY "Users can send messages"
  ON public.firm_messages FOR INSERT
  WITH CHECK (sender_id = auth.uid());

CREATE POLICY "Users can edit their own messages"
  ON public.firm_messages FOR UPDATE
  USING (sender_id = auth.uid());

CREATE POLICY "Users can delete their own messages"
  ON public.firm_messages FOR DELETE
  USING (sender_id = auth.uid());

-- RLS policies for message_reactions
CREATE POLICY "Users can view all reactions in accessible channels"
  ON public.message_reactions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.firm_messages fm
      JOIN public.firm_channels fc ON fc.id = fm.channel_id
      WHERE fm.id = message_reactions.message_id
        AND (
          fc.organization_id = get_user_company_id(auth.uid())
          OR auth.uid() = ANY(fc.participants)
        )
    )
  );

CREATE POLICY "Users can add their own reactions"
  ON public.message_reactions FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can remove their own reactions"
  ON public.message_reactions FOR DELETE
  USING (user_id = auth.uid());

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.firm_channels;
ALTER PUBLICATION supabase_realtime ADD TABLE public.firm_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.message_reactions;

-- Updated at trigger for firm_channels
CREATE TRIGGER update_firm_channels_updated_at
  BEFORE UPDATE ON public.firm_channels
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
