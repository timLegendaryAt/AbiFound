UPDATE ssot_company_data
SET is_primary_description = true
WHERE field_key = 'founder_style_description' AND level = 'L3';

UPDATE ssot_company_data
SET is_primary_score = true
WHERE field_key = 'founder_style_name' AND level = 'L3';