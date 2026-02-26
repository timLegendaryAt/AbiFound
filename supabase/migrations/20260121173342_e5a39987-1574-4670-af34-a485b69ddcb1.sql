-- Add AbiVC sync columns to updates table
ALTER TABLE public.updates
ADD COLUMN tag text NOT NULL DEFAULT 'milestone',
ADD COLUMN priority text DEFAULT 'medium',
ADD COLUMN external_update_id text,
ADD COLUMN synced_at timestamp with time zone,
ADD COLUMN sync_error text;

-- Add constraint for valid tags
ALTER TABLE public.updates
ADD CONSTRAINT updates_tag_check 
CHECK (tag IN ('funding', 'product', 'partnership', 'team', 'market', 'milestone'));

-- Add constraint for valid priorities  
ALTER TABLE public.updates
ADD CONSTRAINT updates_priority_check
CHECK (priority IN ('high', 'medium', 'low'));