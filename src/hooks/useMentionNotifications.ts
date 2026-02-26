import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

/**
 * Extracts mentions from text (format: //tag or //tag-name)
 */
export function extractMentions(text: string): string[] {
  if (!text) return [];
  // Match //tag only when followed by whitespace, punctuation, or end of string
  // This prevents matching concatenated text like "//MattWe" as a tag
  const mentionPattern = /\/\/([a-z0-9_-]+)(?=[\s\.,!?;:\)\]\}]|$)/gi;
  const matches = text.match(mentionPattern) || [];
  return [...new Set(matches.map(m => m.slice(2).toLowerCase()))]; // Remove "//" and dedupe
}

/**
 * Resolves mention tags to user IDs
 */
export async function resolveMentionTags(tags: string[]): Promise<Map<string, string>> {
  if (tags.length === 0) return new Map();

  // Use ilike for case-insensitive matching
  const orConditions = tags.map(t => `tag.ilike.${t}`).join(',');
  const { data: profiles } = await supabase
    .from('profiles')
    .select('user_id, tag')
    .or(orConditions);

  const tagToUserId = new Map<string, string>();
  profiles?.forEach(p => {
    if (p.tag) {
      tagToUserId.set(p.tag.toLowerCase(), p.user_id);
    }
  });

  return tagToUserId;
}

/**
 * Hook to handle mention notifications when a task is updated.
 * Only creates unread mention records for red dot indicators - no messages sent.
 */
export function useMentionNotifications() {
  const { user } = useAuth();

  const processMentions = async (
    taskId: string,
    taskTitle: string,
    projectName: string,
    newDetails: string | null,
    previousDetails: string | null
  ) => {
    if (!user) return;

    const currentMentions = extractMentions(newDetails || '');
    const previousMentions = extractMentions(previousDetails || '');

    // Find new mentions (not in previous)
    const newMentions = currentMentions.filter(m => !previousMentions.includes(m));

    if (newMentions.length === 0) return;

    // Resolve tags to user IDs
    const tagToUserId = await resolveMentionTags(newMentions);

    // Create unread mention records for red dot indicators
    for (const tag of newMentions) {
      const mentionedUserId = tagToUserId.get(tag.toLowerCase());
      
      // Don't notify yourself
      if (mentionedUserId && mentionedUserId !== user.id) {
        // Create unread mention record for the red dot indicators
        await supabase
          .from('task_mention_reads')
          .upsert(
            { task_id: taskId, user_id: mentionedUserId },
            { onConflict: 'task_id,user_id' }
          );
      }
    }
  };

  return { processMentions, extractMentions };
}
