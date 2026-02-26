ALTER TABLE conversations 
ADD COLUMN thread_participants text[] DEFAULT '{}'::text[];