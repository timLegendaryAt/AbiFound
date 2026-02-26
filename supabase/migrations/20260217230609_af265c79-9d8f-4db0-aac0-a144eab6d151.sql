-- Allow admins to delete conversations
CREATE POLICY "Admins can delete conversations"
ON public.conversations FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role));

-- Allow admins to delete messages
CREATE POLICY "Admins can delete messages"
ON public.messages FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role));

-- Allow admins to delete conversation participants
CREATE POLICY "Admins can delete conversation participants"
ON public.conversation_participants FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role));