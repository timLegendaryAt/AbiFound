-- Backfill: create 'report' share tokens for companies that have abivc tokens for dashboard/deck but not report
INSERT INTO public.share_links (company_id, created_by, token, page_type, name, visit_limit, expires_at, is_active, source)
SELECT DISTINCT
  sl.company_id,
  sl.created_by,
  encode(gen_random_bytes(12), 'base64'),
  'report'::share_page_type,
  'AbiVC Access',
  NULL::integer,
  NULL::timestamptz,
  true,
  'abivc'
FROM public.share_links sl
WHERE sl.source = 'abivc'
  AND sl.page_type = 'dashboard'
  AND NOT EXISTS (
    SELECT 1 FROM public.share_links sl2
    WHERE sl2.company_id = sl.company_id
      AND sl2.source = 'abivc'
      AND sl2.page_type = 'report'
  );