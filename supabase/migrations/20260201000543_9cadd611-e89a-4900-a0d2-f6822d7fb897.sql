-- Create table to store datapoint visibility preferences
CREATE TABLE canvas_datapoint_settings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  domain TEXT NOT NULL,
  field_key TEXT NOT NULL,
  is_enabled BOOLEAN DEFAULT true NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE(domain, field_key)
);

-- Enable Row-Level Security
ALTER TABLE canvas_datapoint_settings ENABLE ROW LEVEL SECURITY;

-- RLS policy for admin access only
CREATE POLICY "Admins can manage datapoint settings"
  ON canvas_datapoint_settings FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Add trigger for updated_at
CREATE TRIGGER update_canvas_datapoint_settings_updated_at
  BEFORE UPDATE ON canvas_datapoint_settings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();