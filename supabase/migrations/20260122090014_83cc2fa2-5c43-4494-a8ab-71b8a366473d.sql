-- Add unique constraint for external_plan_id to support upsert operations from AbiVC
ALTER TABLE diligence_plans 
ADD CONSTRAINT diligence_plans_external_plan_id_key 
UNIQUE (external_plan_id);