
CREATE OR REPLACE FUNCTION public.handle_auto_relationship_from_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  sender_profile RECORD;
  participant RECORD;
  existing_rel_id uuid;
BEGIN
  -- Only process internal messages (has a sender_id)
  IF NEW.sender_id IS NULL OR NEW.is_external = true THEN
    RETURN NEW;
  END IF;

  -- Get sender profile
  SELECT full_name, email, avatar_url
  INTO sender_profile
  FROM profiles
  WHERE user_id = NEW.sender_id;

  IF sender_profile IS NULL THEN
    RETURN NEW;
  END IF;

  -- For each OTHER participant in the conversation
  FOR participant IN
    SELECT cp.user_id, p.full_name, p.email, p.avatar_url
    FROM conversation_participants cp
    JOIN profiles p ON p.user_id = cp.user_id
    WHERE cp.conversation_id = NEW.conversation_id
      AND cp.user_id != NEW.sender_id
  LOOP
    -- Add sender to participant's relationships (if not exists)
    SELECT id INTO existing_rel_id
    FROM user_relationships
    WHERE user_id = participant.user_id
      AND name = COALESCE(sender_profile.full_name, sender_profile.email);

    IF existing_rel_id IS NULL AND
       COALESCE(sender_profile.full_name, sender_profile.email) IS NOT NULL THEN
      INSERT INTO user_relationships (user_id, name, type, email, avatar_url, notes)
      VALUES (
        participant.user_id,
        COALESCE(sender_profile.full_name, sender_profile.email),
        'other',
        sender_profile.email,
        sender_profile.avatar_url,
        'Added automatically from conversation'
      )
      ON CONFLICT DO NOTHING;
    END IF;

    -- Add participant to sender's relationships (if not exists)
    SELECT id INTO existing_rel_id
    FROM user_relationships
    WHERE user_id = NEW.sender_id
      AND name = COALESCE(participant.full_name, participant.email);

    IF existing_rel_id IS NULL AND
       COALESCE(participant.full_name, participant.email) IS NOT NULL THEN
      INSERT INTO user_relationships (user_id, name, type, email, avatar_url, notes)
      VALUES (
        NEW.sender_id,
        COALESCE(participant.full_name, participant.email),
        'other',
        participant.email,
        participant.avatar_url,
        'Added automatically from conversation'
      )
      ON CONFLICT DO NOTHING;
    END IF;
  END LOOP;

  RETURN NEW;
END;
$function$;

CREATE TRIGGER on_message_insert_auto_relationship
AFTER INSERT ON public.messages
FOR EACH ROW
EXECUTE FUNCTION public.handle_auto_relationship_from_message();
