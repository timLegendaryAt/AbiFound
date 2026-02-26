-- Add icon_name column to canvas_datapoint_settings
ALTER TABLE public.canvas_datapoint_settings
ADD COLUMN icon_name TEXT DEFAULT NULL;