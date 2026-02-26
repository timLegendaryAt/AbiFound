-- Clear existing field-level settings and switch to domain-only
DELETE FROM canvas_datapoint_settings;

-- Drop the existing unique constraint on domain+field_key
ALTER TABLE canvas_datapoint_settings 
  DROP CONSTRAINT IF EXISTS canvas_datapoint_settings_domain_field_key_key;

-- Set default for field_key so it's not required
ALTER TABLE canvas_datapoint_settings 
  ALTER COLUMN field_key SET DEFAULT '*';

-- Add new unique constraint on domain only
ALTER TABLE canvas_datapoint_settings 
  ADD CONSTRAINT canvas_datapoint_settings_domain_key UNIQUE (domain);