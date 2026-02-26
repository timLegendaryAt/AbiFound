-- Create enum for datapoint types
CREATE TYPE public.datapoint_type AS ENUM ('text', 'number', 'currency', 'date', 'select', 'boolean');

-- Create the canvas_datapoints table with self-referencing hierarchy
CREATE TABLE public.canvas_datapoints (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  parent_id UUID REFERENCES public.canvas_datapoints(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  data_type datapoint_type NOT NULL DEFAULT 'text',
  default_value JSONB,
  select_options JSONB,
  level INTEGER NOT NULL DEFAULT 0 CHECK (level >= 0 AND level <= 3),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.canvas_datapoints ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Super admins only
CREATE POLICY "Admins can view all datapoints"
ON public.canvas_datapoints
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert datapoints"
ON public.canvas_datapoints
FOR INSERT
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update datapoints"
ON public.canvas_datapoints
FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete datapoints"
ON public.canvas_datapoints
FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role));

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_canvas_datapoints_updated_at
BEFORE UPDATE ON public.canvas_datapoints
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create index for efficient parent lookups
CREATE INDEX idx_canvas_datapoints_parent_id ON public.canvas_datapoints(parent_id);
CREATE INDEX idx_canvas_datapoints_level ON public.canvas_datapoints(level);
CREATE INDEX idx_canvas_datapoints_sort_order ON public.canvas_datapoints(sort_order);