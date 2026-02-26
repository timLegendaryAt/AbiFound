-- Fix the overly permissive INSERT policy
DROP POLICY "Users can have mentions created for them" ON public.task_mention_reads;

-- New policy: Any authenticated user can create mention reads (for notifying others)
-- This is necessary because user A creates a mention for user B
CREATE POLICY "Authenticated users can create mention reads" 
ON public.task_mention_reads 
FOR INSERT 
WITH CHECK (auth.uid() IS NOT NULL);