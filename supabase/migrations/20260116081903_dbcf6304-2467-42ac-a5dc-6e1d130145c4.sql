-- Drop the overly permissive insert policy
DROP POLICY IF EXISTS "Service role can insert logs" ON public.platform_sync_log;

-- Create a more restrictive policy - only admins can insert
-- (Edge functions will use service role key which bypasses RLS)
CREATE POLICY "Admins can insert sync logs"
ON public.platform_sync_log
FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));