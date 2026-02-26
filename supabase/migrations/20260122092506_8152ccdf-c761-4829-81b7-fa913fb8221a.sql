-- Add new columns to messages table for rich content from AbiVC
ALTER TABLE messages ADD COLUMN html_content TEXT;
ALTER TABLE messages ADD COLUMN subject TEXT;
ALTER TABLE messages ADD COLUMN message_type TEXT; -- 'accept', 'reject', or null