
ALTER TABLE public.orchestrator_tools
  ADD COLUMN IF NOT EXISTS agent_model text,
  ADD COLUMN IF NOT EXISTS agent_system_prompt text,
  ADD COLUMN IF NOT EXISTS agent_temperature text;
