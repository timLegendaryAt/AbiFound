
-- Add channel_prompts JSONB column to orchestrator_tools
ALTER TABLE public.orchestrator_tools
ADD COLUMN channel_prompts jsonb DEFAULT '{}'::jsonb;

-- Seed default channel prompts for scheduling-agent tool across all companies
UPDATE public.orchestrator_tools
SET channel_prompts = jsonb_build_object(
  'email', jsonb_build_object(
    'system_prompt_prepend', 'This request arrived via email. CRITICAL RULES FOR EMAIL CHANNEL:
1. Resolve participants ONLY from email headers (To/CC/From fields). Do NOT use names from the relationship list.
2. When the sender says "all of us" or "everyone in this thread", use ALL email addresses from the headers.
3. External email addresses (not in the organization) are valid participants -- include them as attendees.
4. Your response will be formatted as a plain-text email reply. Do not use markdown, JSON blocks, or UI elements.
5. Strip quoted replies and signatures from the message before analyzing intent.',
    'context_filters', '["strip_relationships", "split_quoted_replies"]'::jsonb,
    'participant_source', 'email_headers'
  ),
  'chat', jsonb_build_object(
    'system_prompt_prepend', 'This request is from the in-app chat. Return structured slot data for the UI picker.',
    'participant_source', 'explicit_names'
  )
)
WHERE name = 'scheduling-agent';
