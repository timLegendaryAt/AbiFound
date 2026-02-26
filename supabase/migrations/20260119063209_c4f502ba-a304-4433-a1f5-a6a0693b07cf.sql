-- Create user_external_data table to store incoming data from AbiVC and AbiCore
CREATE TABLE public.user_external_data (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  source text NOT NULL,
  data_type text NOT NULL,
  field_label text,
  field_value jsonb,
  stage_name text,
  external_id text,
  synced_at timestamp with time zone DEFAULT now(),
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.user_external_data ENABLE ROW LEVEL SECURITY;

-- RLS policies - Admins can manage all user external data
CREATE POLICY "Admins can view all user external data"
  ON public.user_external_data FOR SELECT
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert user external data"
  ON public.user_external_data FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update user external data"
  ON public.user_external_data FOR UPDATE
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete user external data"
  ON public.user_external_data FOR DELETE
  USING (has_role(auth.uid(), 'admin'));

-- Indexes for fast lookups
CREATE INDEX idx_user_external_data_user_id ON public.user_external_data(user_id);
CREATE INDEX idx_user_external_data_source ON public.user_external_data(source);
CREATE INDEX idx_user_external_data_data_type ON public.user_external_data(data_type);

-- Trigger for updated_at
CREATE TRIGGER update_user_external_data_updated_at
  BEFORE UPDATE ON public.user_external_data
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();