-- Add policy for all authenticated users to read datapoint settings
-- This ensures global settings apply to all users' Canvas and Temp pages
CREATE POLICY "Authenticated users can view datapoint settings"
  ON canvas_datapoint_settings FOR SELECT
  USING (auth.uid() IS NOT NULL);