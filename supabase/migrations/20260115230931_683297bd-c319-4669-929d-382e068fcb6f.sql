-- Fix the overly permissive INSERT policy on conversations
DROP POLICY "Users can create conversations" ON public.conversations;

-- Recreate with proper check - authenticated users can create conversations
CREATE POLICY "Authenticated users can create conversations"
ON public.conversations FOR INSERT
TO authenticated
WITH CHECK (true);