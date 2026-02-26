
-- Backfill: Add sender to each participant's relationships
INSERT INTO user_relationships (user_id, name, type, email, avatar_url, notes)
SELECT DISTINCT ON (cp.user_id, COALESCE(sender_p.full_name, sender_p.email))
  cp.user_id,
  COALESCE(sender_p.full_name, sender_p.email),
  'other',
  sender_p.email,
  sender_p.avatar_url,
  'Added automatically from conversation'
FROM messages m
JOIN conversation_participants cp ON cp.conversation_id = m.conversation_id AND cp.user_id != m.sender_id
JOIN profiles sender_p ON sender_p.user_id = m.sender_id
WHERE m.sender_id IS NOT NULL
  AND m.is_external = false
  AND COALESCE(sender_p.full_name, sender_p.email) IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM user_relationships ur
    WHERE ur.user_id = cp.user_id
      AND ur.name = COALESCE(sender_p.full_name, sender_p.email)
  )
ON CONFLICT DO NOTHING;

-- Backfill reverse: Add each participant to sender's relationships
INSERT INTO user_relationships (user_id, name, type, email, avatar_url, notes)
SELECT DISTINCT ON (m.sender_id, COALESCE(part_p.full_name, part_p.email))
  m.sender_id,
  COALESCE(part_p.full_name, part_p.email),
  'other',
  part_p.email,
  part_p.avatar_url,
  'Added automatically from conversation'
FROM messages m
JOIN conversation_participants cp ON cp.conversation_id = m.conversation_id AND cp.user_id != m.sender_id
JOIN profiles part_p ON part_p.user_id = cp.user_id
WHERE m.sender_id IS NOT NULL
  AND m.is_external = false
  AND COALESCE(part_p.full_name, part_p.email) IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM user_relationships ur
    WHERE ur.user_id = m.sender_id
      AND ur.name = COALESCE(part_p.full_name, part_p.email)
  )
ON CONFLICT DO NOTHING;
