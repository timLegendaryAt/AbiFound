
-- Abi conversations table
CREATE TABLE public.abi_conversations (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  title text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.abi_conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own abi conversations"
  ON public.abi_conversations FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own abi conversations"
  ON public.abi_conversations FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own abi conversations"
  ON public.abi_conversations FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own abi conversations"
  ON public.abi_conversations FOR DELETE
  USING (auth.uid() = user_id);

CREATE TRIGGER update_abi_conversations_updated_at
  BEFORE UPDATE ON public.abi_conversations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Abi messages table
CREATE TABLE public.abi_messages (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id uuid NOT NULL REFERENCES public.abi_conversations(id) ON DELETE CASCADE,
  role text NOT NULL,
  content text NOT NULL,
  metadata jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.abi_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own abi messages"
  ON public.abi_messages FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.abi_conversations c
    WHERE c.id = abi_messages.conversation_id AND c.user_id = auth.uid()
  ));

CREATE POLICY "Users can insert own abi messages"
  ON public.abi_messages FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.abi_conversations c
    WHERE c.id = abi_messages.conversation_id AND c.user_id = auth.uid()
  ));

CREATE POLICY "Users can delete own abi messages"
  ON public.abi_messages FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM public.abi_conversations c
    WHERE c.id = abi_messages.conversation_id AND c.user_id = auth.uid()
  ));
