-- Add composite index for efficient field-level lookups during sync operations
-- This speeds up the upsert logic when checking if a field already exists
CREATE INDEX IF NOT EXISTS idx_user_external_data_field_lookup 
ON user_external_data (company_id, source, data_type, field_label, stage_name);