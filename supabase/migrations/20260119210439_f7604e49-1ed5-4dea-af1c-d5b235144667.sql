-- Add external metadata columns to conversations for AbiVC integration
ALTER TABLE conversations 
  ADD COLUMN IF NOT EXISTS external_channel_id text,
  ADD COLUMN IF NOT EXISTS external_organization_id text;

-- Add external message ID to messages for deduplication
ALTER TABLE messages 
  ADD COLUMN IF NOT EXISTS external_message_id text;

-- Create index for faster lookups by external IDs
CREATE INDEX IF NOT EXISTS idx_conversations_external_channel ON conversations(external_channel_id) WHERE external_channel_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_messages_external_message_id ON messages(external_message_id) WHERE external_message_id IS NOT NULL;

-- Insert default AbiVC endpoint setting (can be updated later with actual URL)
INSERT INTO app_settings (key, value) 
VALUES ('abifound_api_endpoint', 'https://[abi-team-provides-this-url]')
ON CONFLICT (key) DO NOTHING;