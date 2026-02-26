
-- firm_channels: store AbiVC's channel UUID for threading
ALTER TABLE public.firm_channels ADD COLUMN IF NOT EXISTS external_channel_id text NULL;
CREATE UNIQUE INDEX IF NOT EXISTS firm_channels_external_channel_id_idx 
  ON public.firm_channels(external_channel_id) WHERE external_channel_id IS NOT NULL;

-- firm_messages: store AbiVC's message UUID for deduplication
ALTER TABLE public.firm_messages ADD COLUMN IF NOT EXISTS external_message_id text NULL;
CREATE UNIQUE INDEX IF NOT EXISTS firm_messages_external_message_id_idx
  ON public.firm_messages(external_message_id) WHERE external_message_id IS NOT NULL;

-- firm_messages: store AbiVC organization info for display
ALTER TABLE public.firm_messages ADD COLUMN IF NOT EXISTS sender_organization_name text NULL;
ALTER TABLE public.firm_messages ADD COLUMN IF NOT EXISTS message_type text NULL;
ALTER TABLE public.firm_messages ADD COLUMN IF NOT EXISTS html_content text NULL;
