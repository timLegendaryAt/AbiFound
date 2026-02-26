-- Add sort_order column to canvas_datapoint_settings for domain ordering
ALTER TABLE canvas_datapoint_settings
ADD COLUMN sort_order integer NOT NULL DEFAULT 0;