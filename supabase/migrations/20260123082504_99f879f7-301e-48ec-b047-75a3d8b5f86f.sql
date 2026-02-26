-- Backfill AbiVC share tokens for existing companies that don't have them
-- This creates dashboard and deck tokens for each company

INSERT INTO share_links (company_id, created_by, token, page_type, name, source, is_active)
SELECT 
  c.id as company_id,
  p.user_id as created_by,
  substr(md5(random()::text || c.id::text || pt.page_type), 1, 16) as token,
  pt.page_type::share_page_type,
  'AbiVC Access' as name,
  'abivc' as source,
  true as is_active
FROM companies c
CROSS JOIN (VALUES ('dashboard'), ('deck')) AS pt(page_type)
JOIN profiles p ON p.company_id = c.id AND p.company_role = 'owner'
WHERE NOT EXISTS (
  SELECT 1 FROM share_links sl 
  WHERE sl.company_id = c.id 
    AND sl.source = 'abivc' 
    AND sl.page_type = pt.page_type::share_page_type
);