-- Create platform_sync_log table for logging all platform sync operations
CREATE TABLE public.platform_sync_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  direction TEXT NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  action TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('success', 'error', 'pending')),
  request_data JSONB,
  response_data JSONB,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.platform_sync_log ENABLE ROW LEVEL SECURITY;

-- Only admins can read sync logs
CREATE POLICY "Admins can read sync logs"
ON public.platform_sync_log
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Allow service role to insert logs (for edge functions)
CREATE POLICY "Service role can insert logs"
ON public.platform_sync_log
FOR INSERT
TO authenticated
WITH CHECK (true);

-- Create index for faster queries
CREATE INDEX idx_platform_sync_log_created_at ON public.platform_sync_log(created_at DESC);