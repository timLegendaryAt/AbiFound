
-- Phase 5: Add examples and disambiguation columns to orchestrator_tools
ALTER TABLE public.orchestrator_tools
  ADD COLUMN IF NOT EXISTS examples text,
  ADD COLUMN IF NOT EXISTS disambiguation text;
