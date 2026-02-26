-- Remove the external_id column from companies table
-- The company UUID from AbiVC/AbiCore will now be used directly as companies.id
ALTER TABLE companies DROP COLUMN IF EXISTS external_id;