-- Add source column to share_links to distinguish AbiVC tokens from user-created tokens
ALTER TABLE share_links 
ADD COLUMN source text DEFAULT 'user';

-- Add comment for clarity
COMMENT ON COLUMN share_links.source IS 'Token source: user (created by user), abivc (system token for AbiVC integration)';