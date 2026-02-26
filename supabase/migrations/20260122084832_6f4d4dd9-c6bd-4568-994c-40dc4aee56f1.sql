-- Add new columns to diligence_plans
ALTER TABLE diligence_plans ADD COLUMN IF NOT EXISTS pipeline_company_uuid TEXT;
ALTER TABLE diligence_plans ADD COLUMN IF NOT EXISTS progress_percentage INTEGER DEFAULT 0;

-- Add new columns to diligence_items
ALTER TABLE diligence_items ADD COLUMN IF NOT EXISTS required BOOLEAN DEFAULT true;
ALTER TABLE diligence_items ADD COLUMN IF NOT EXISTS severity TEXT DEFAULT 'medium';
ALTER TABLE diligence_items ADD COLUMN IF NOT EXISTS founder_response TEXT;
ALTER TABLE diligence_items ADD COLUMN IF NOT EXISTS attachment_urls TEXT[] DEFAULT '{}';
ALTER TABLE diligence_items ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;

-- Add check constraint for severity values (using a trigger for flexibility)
CREATE OR REPLACE FUNCTION validate_diligence_item_severity()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.severity IS NOT NULL AND NEW.severity NOT IN ('low', 'medium', 'high') THEN
    RAISE EXCEPTION 'Invalid severity value: %. Must be low, medium, or high', NEW.severity;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS validate_severity_trigger ON diligence_items;
CREATE TRIGGER validate_severity_trigger
  BEFORE INSERT OR UPDATE ON diligence_items
  FOR EACH ROW
  EXECUTE FUNCTION validate_diligence_item_severity();