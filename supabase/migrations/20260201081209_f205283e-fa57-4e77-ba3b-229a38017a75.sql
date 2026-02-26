-- Add primary score and description flags for L3 fields
ALTER TABLE ssot_company_data
ADD COLUMN is_primary_score boolean DEFAULT false,
ADD COLUMN is_primary_description boolean DEFAULT false;

COMMENT ON COLUMN ssot_company_data.is_primary_score IS 'When true, this L3 field score is the canonical score for its parent L2';
COMMENT ON COLUMN ssot_company_data.is_primary_description IS 'When true, this L3 field value is the canonical description for its parent L2';