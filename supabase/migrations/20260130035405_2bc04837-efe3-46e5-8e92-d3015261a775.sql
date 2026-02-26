-- Add created_by column to track conversation creator
ALTER TABLE public.conversations 
ADD COLUMN created_by uuid REFERENCES auth.users(id);

-- Update the SELECT policy to allow creators to view their conversations
DROP POLICY IF EXISTS "Users can view conversations they participate in" ON public.conversations;

CREATE POLICY "Users can view conversations they participate in or created"
ON public.conversations FOR SELECT
USING (
  is_conversation_participant(auth.uid(), id) 
  OR created_by = auth.uid()
);