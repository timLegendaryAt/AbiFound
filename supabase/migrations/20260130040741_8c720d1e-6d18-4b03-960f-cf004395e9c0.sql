-- Create function to safely get conversation participant profiles
-- This bypasses RLS to allow cross-company profile visibility for conversation participants
CREATE OR REPLACE FUNCTION public.get_conversation_participant_profiles(p_conversation_id uuid)
RETURNS TABLE (
  user_id uuid,
  full_name text,
  avatar_url text,
  email text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Verify the calling user is a participant in this conversation
  IF NOT EXISTS (
    SELECT 1 FROM conversation_participants
    WHERE conversation_id = p_conversation_id
      AND user_id = auth.uid()
  ) THEN
    RETURN; -- Return empty if not a participant
  END IF;

  -- Return limited profile info for all participants
  RETURN QUERY
  SELECT p.user_id, p.full_name, p.avatar_url, p.email
  FROM profiles p
  INNER JOIN conversation_participants cp ON cp.user_id = p.user_id
  WHERE cp.conversation_id = p_conversation_id;
END;
$$;