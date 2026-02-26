-- Step 1: Create the Super Admin's company
INSERT INTO companies (id, name, tier, source)
VALUES (
  gen_random_uuid(), 
  'Legendary Business Intelligence', 
  'tier1',
  'manual'
);

-- Step 2: Reassign Aaron Patterson to the new company as owner
UPDATE profiles 
SET 
  company_id = (SELECT id FROM companies WHERE name = 'Legendary Business Intelligence'),
  company_role = 'owner'
WHERE email = 'aaron@legendaryat.work';

-- Step 3: Remove Aaron Patterson from external conversation participants
DELETE FROM conversation_participants 
WHERE user_id = 'c8cd702d-0f19-4f53-b4a1-aca0162ac218'
AND conversation_id IN (
  SELECT id FROM conversations WHERE type = 'external'
);