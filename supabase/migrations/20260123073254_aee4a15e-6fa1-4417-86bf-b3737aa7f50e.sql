-- Add 'dashboard' to the share_page_type enum
ALTER TYPE share_page_type ADD VALUE IF NOT EXISTS 'dashboard';

-- Note: We keep 'canvas' for backwards compatibility with existing data
-- We'll need to update existing 'canvas' entries to 'dashboard' separately