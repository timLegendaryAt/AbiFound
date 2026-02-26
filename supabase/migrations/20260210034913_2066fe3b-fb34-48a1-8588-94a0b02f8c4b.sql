
-- Backfill relationships from platform_sync_log inbound messages
INSERT INTO public.user_relationships (user_id, name, type, avatar_url, notes)
SELECT DISTINCT
  p.user_id,
  psl.request_data->>'organization_name' AS name,
  'firm'::relationship_type AS type,
  psl.request_data->>'organization_logo_url' AS avatar_url,
  'Added automatically from inbound message'
FROM public.platform_sync_log psl
JOIN public.profiles p
  ON p.company_id = (psl.request_data->>'company_uuid')::uuid
WHERE psl.direction = 'inbound'
  AND psl.action = 'receive_message'
  AND psl.request_data->>'organization_name' IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.user_relationships ur
    WHERE ur.user_id = p.user_id
      AND ur.name = psl.request_data->>'organization_name'
  );
