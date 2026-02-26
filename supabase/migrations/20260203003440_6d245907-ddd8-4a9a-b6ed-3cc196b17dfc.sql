-- Add display_name column to canvas_datapoint_settings for custom canvas labels
ALTER TABLE canvas_datapoint_settings 
ADD COLUMN display_name text;